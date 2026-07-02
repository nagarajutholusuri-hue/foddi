from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.routers.auth import get_current_user
from app.repositories.repositories import (
    inventory_repo, supplier_repo, purchase_repo, audit_log_repo
)
from app.schemas.schemas import (
    InventoryResponse, InventoryCreate, InventoryUpdate,
    SupplierResponse, SupplierCreate, PurchaseResponse, PurchaseCreate
)
from app.models.models import User, Inventory, Supplier, Purchase

router = APIRouter(prefix="/inventory", tags=["Inventory Management"])

# ==================================================
# INGREDIENTS / ITEMS
# ==================================================

@router.get("", response_model=List[InventoryResponse])
def get_inventory(db: Session = Depends(get_db)):
    """Fetch all stock ingredients in the inventory catalog."""
    return inventory_repo.get_multi(db, limit=500)

@router.get("/low-stock", response_model=List[InventoryResponse])
def get_low_stock_inventory(db: Session = Depends(get_db)):
    """List all raw items whose stock levels are below threshold."""
    return inventory_repo.get_low_stock(db)

@router.post("", response_model=InventoryResponse, status_code=status.HTTP_201_CREATED)
def create_inventory_item(
    payload: InventoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new ingredient in the inventory (Owner/Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    
    item = inventory_repo.create(db, obj_in=payload)
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Create Inventory Item", target_table="inventory", target_id=item.id, details=item.name
    )
    return item

@router.put("/{item_id}", response_model=InventoryResponse)
def update_inventory_item(
    item_id: int,
    payload: InventoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update stock thresholds or ingredient parameters (Owner/Manager/Cashier)."""
    item = inventory_repo.get(db, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found.")
        
    updated = inventory_repo.update(db, db_obj=item, obj_in=payload)
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Update Inventory Item", target_table="inventory", target_id=item_id
    )
    return updated

# ==================================================
# SUPPLIERS
# ==================================================

@router.get("/suppliers", response_model=List[SupplierResponse])
def get_suppliers(db: Session = Depends(get_db)):
    """Fetch list of active ingredient suppliers."""
    return supplier_repo.get_multi(db, limit=200)

@router.post("/suppliers", response_model=SupplierResponse, status_code=status.HTTP_201_CREATED)
def create_supplier(
    payload: SupplierCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Register a new vendor/supplier (Owner/Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        
    supplier = supplier_repo.create(db, obj_in=payload)
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Create Supplier", target_table="suppliers", target_id=supplier.id, details=supplier.name
    )
    return supplier

# ==================================================
# PURCHASES & RESTOCKING
# ==================================================

@router.get("/purchases", response_model=List[PurchaseResponse])
def get_purchases(db: Session = Depends(get_db)):
    """Fetch historical restocking purchase entries."""
    return purchase_repo.get_multi(db, limit=500)

@router.post("/purchase", response_model=PurchaseResponse, status_code=status.HTTP_201_CREATED)
def restock_purchase(
    payload: PurchaseCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Record an ingredient intake restock purchase.
    Automatically increments the stock level in the inventory catalog table.
    """
    # Verify inventory item exists
    item = inventory_repo.get(db, payload.inventory_id)
    if not item:
        raise HTTPException(status_code=400, detail="Invalid Inventory ID.")
        
    # Increment inventory quantities
    item.stock_quantity += payload.quantity
    
    # Save purchase receipt record
    purchase = Purchase(
        supplier_id=payload.supplier_id,
        inventory_id=payload.inventory_id,
        quantity=payload.quantity,
        cost_price=payload.cost_price
    )
    db.add(purchase)
    db.commit()
    db.refresh(purchase)
    
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Restock Purchase Entry", target_table="purchases", target_id=purchase.id, details=f"Added {payload.quantity} {item.unit} to {item.name}"
    )
    return purchase
