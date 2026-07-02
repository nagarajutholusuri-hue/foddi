from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.routers.auth import get_current_user
from app.repositories.repositories import order_repo, food_repo, audit_log_repo, notification_repo
from app.services.billing_service import billing_service
from app.services.inventory_service import inventory_service
from app.services.ai_service import ai_service
from app.schemas.schemas import (
    OrderCreate, OrderResponse, OrderUpdate, OrderItemUpdate
)
from app.models.models import User, Order, OrderItem, Food, Notification

router = APIRouter(prefix="/orders", tags=["Order Management"])

@router.get("/active", response_model=List[OrderResponse])
def get_active_orders(db: Session = Depends(get_db)):
    """Fetch all running orders currently active in the POS/Kitchen."""
    return order_repo.get_active_orders(db)

@router.get("/{order_id}", response_model=OrderResponse)
def get_order_by_id(order_id: int, db: Session = Depends(get_db)):
    """Retrieve detailed order record by its database primary ID."""
    order = order_repo.get(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    return order

@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create a new order in draft state.
    Calculates snapshotted item rates and instantly initiates a draft invoice.
    """
    now = datetime.now()
    order_id_str = order_repo.generate_order_id(db)
    
    order = Order(
        order_id_str=order_id_str,
        table_number=payload.table_number,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        number_of_members=payload.number_of_members,
        special_notes=payload.special_notes,
        status="New",
        date=now.strftime("%Y-%m-%d"),
        time=now.strftime("%H:%M:%S"),
        waiter_id=current_user.id
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    
    # Process line items
    for item in payload.items:
        food = food_repo.get(db, item.food_id)
        if not food:
            # Rollback clean up
            order_repo.remove(db, id=order.id)
            raise HTTPException(status_code=400, detail=f"Food item {item.food_id} not found in database.")
            
        order_item = OrderItem(
            order_id=order.id,
            food_id=item.food_id,
            quantity=item.quantity,
            price=food.price,
            discount=food.discount,
            gst=food.gst,
            special_instructions=item.special_instructions,
            status="New"
        )
        db.add(order_item)
        
    db.commit()
    db.refresh(order)
    
    # Calculate invoice draft automatically
    billing_service.calculate_bill(db, order)
    
    # Fire live notification for the Waiter / Cashier panel
    notif = Notification(
        title="New Order Received!",
        message=f"Order {order.order_id_str} created for Table {order.table_number or 'Takeaway'}.",
        notification_type="NewOrder",
        status="Unread"
    )
    db.add(notif)
    db.commit()
    
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Create Order", target_table="orders", target_id=order.id, details=order.order_id_str
    )
    return order

@router.put("/{order_id}", response_model=OrderResponse)
def update_order(
    order_id: int,
    payload: OrderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Modify order parameters.
    Handles stage escalations (New -> Accepted -> Preparing).
    """
    order = order_repo.get(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
        
    old_status = order.status
    updated = order_repo.update(db, db_obj=order, obj_in=payload)
    
    # If status transitioned to Completed/Cancelled, audit and update invoice
    if payload.status and payload.status != old_status:
        # If order was cancelled, log it
        if payload.status == "Cancelled":
            audit_log_repo.log_action(
                db, user_id=current_user.id, action="Cancel Order", target_table="orders", target_id=order_id
            )
        elif payload.status == "Preparing":
            # Automatically start preparing all items that are currently "New"
            for item in order.items:
                if item.status == "New":
                    item.status = "Preparing"
                    # Deduct ingredients stock automatically
                    inventory_service.reduce_stock_for_item(db, item.food_id, item.quantity)
            db.commit()
            
        # Recompute invoice values to sync
        billing_service.calculate_bill(db, order)
        
    return updated

@router.put("/{order_id}/items/{item_id}/status", response_model=OrderResponse)
def update_order_item_status(
    order_id: int,
    item_id: int,
    payload: OrderItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update cooking progress of a single order item (Kitchen Dashboard utility).
    Reduces stock when transitioning from New to Preparing.
    """
    order = order_repo.get(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
        
    item = db.query(OrderItem).filter(OrderItem.id == item_id, OrderItem.order_id == order_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Order line item not found.")
        
    old_item_status = item.status
    item.status = payload.status
    
    # Deduct stock when item begins preparing
    if payload.status == "Preparing" and old_item_status == "New":
        inventory_service.reduce_stock_for_item(db, item.food_id, item.quantity)
        
    db.commit()
    db.refresh(order)
    
    # Check if all items in order are now in a completed state
    all_ready = all(i.status == "Ready" for i in order.items)
    all_served = all(i.status == "Served" for i in order.items)
    
    if all_served:
        order.status = "Served"
    elif all_ready:
        order.status = "Ready"
    else:
        order.status = "Preparing"
        
    db.commit()
    db.refresh(order)
    return order

@router.post("/voice-parse")
def voice_parse_order(payload: dict, db: Session = Depends(get_db)):
    """
    NLP Speech analysis API.
    Parses a raw speech-to-text string and outputs candidate food matches, quantities and tables.
    """
    transcript = payload.get("text", "")
    if not transcript:
        raise HTTPException(status_code=400, detail="Text field is required for parsing.")
    return ai_service.parse_voice_order(db, transcript)
