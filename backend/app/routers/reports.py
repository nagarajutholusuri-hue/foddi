from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.database import get_db
from app.repositories.repositories import (
    order_repo, inventory_repo, food_repo, category_repo, invoice_repo
)
from app.services.ai_service import ai_service
from app.schemas.schemas import (
    DashboardStats, TopSellingFood, AIBusyHourPrediction, AIComboSuggestion, AIAddonSuggestion, CustomerResponse
)
from app.models.models import Order, OrderItem, Food, Invoice, Customer, Inventory

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])

@router.get("/customers", response_model=List[CustomerResponse])
def get_customers_registry(db: Session = Depends(get_db)):
    """Fetch list of all customer profiles and loyalty tallies."""
    return db.query(Customer).order_by(Customer.total_spending.desc()).all()


@router.get("/dashboard-stats", response_model=DashboardStats)
def get_dashboard_statistics(db: Session = Depends(get_db)):
    """Fetch aggregated KPI card statistics for the main dashboard screen."""
    today_str = datetime.now().strftime("%Y-%m-%d")
    
    # 1. Today's orders
    today_orders = db.query(Order).filter(Order.date == today_str).all()
    today_orders_count = len(today_orders)
    
    # 2. Running Orders
    running_count = db.query(func.count(Order.id)).filter(
        Order.status.in_(["New", "Accepted", "Preparing", "Ready", "Served"])
    ).scalar() or 0
    
    # 3. Completed & Cancelled orders today
    completed_count = sum(1 for o in today_orders if o.status == "Completed")
    cancelled_count = sum(1 for o in today_orders if o.status == "Cancelled")
    
    # 4. Today's Sales Revenue (Sum of Completed Invoice grand totals today)
    today_sales_sum = db.query(func.sum(Invoice.grand_total)).join(Order).filter(
        Order.date == today_str,
        Order.status == "Completed"
    ).scalar() or 0.0
    
    # 5. Customers Today (Unique phone numbers logged today)
    unique_cust_today = db.query(func.count(func.distinct(Order.customer_phone))).filter(
        Order.date == today_str,
        Order.customer_phone != None,
        Order.customer_phone != ""
    ).scalar() or 0
    
    # 6. Low stock warnings count
    low_stock_count = db.query(func.count(Inventory.id)).filter(
        Inventory.stock_quantity <= Inventory.min_stock_threshold
    ).scalar() or 0
    
    # 7. Total Overall Revenue (Lifetime sales)
    lifetime_revenue = db.query(func.sum(Invoice.grand_total)).scalar() or 0.0
    
    return {
        "today_sales": float(today_sales_sum),
        "today_orders": today_orders_count,
        "running_orders": running_count,
        "completed_orders": completed_count,
        "cancelled_orders": cancelled_count,
        "customers_today": unique_cust_today,
        "inventory_alerts": low_stock_count,
        "revenue": float(lifetime_revenue)
    }

@router.get("/sales-chart")
def get_sales_chart_data(days: int = 7, db: Session = Depends(get_db)):
    """Fetch daily sales revenue data points for rendering line charts (Recharts)."""
    chart_data = []
    
    for i in range(days - 1, -1, -1):
        target_date = (datetime.now() - timedelta(days=i)).strftime("%Y-%m-%d")
        
        # Calculate sales sum
        sales_sum = db.query(func.sum(Invoice.grand_total)).join(Order).filter(
            Order.date == target_date,
            Order.status == "Completed"
        ).scalar() or 0.0
        
        # Calculate order counts
        order_count = db.query(func.count(Order.id)).filter(
            Order.date == target_date
        ).scalar() or 0
        
        # Nice formatted label, e.g. "Jun 29"
        lbl = (datetime.now() - timedelta(days=i)).strftime("%b %d")
        
        chart_data.append({
            "name": lbl,
            "date": target_date,
            "sales": float(sales_sum),
            "orders": order_count
        })
        
    return chart_data

@router.get("/top-selling", response_model=List[TopSellingFood])
def get_top_selling_foods(limit: int = 5, db: Session = Depends(get_db)):
    """Retrieve list of food items sorted by quantity sold."""
    results = db.query(
        Food.name.label("food_name"),
        func.sum(OrderItem.quantity).label("qty_sum"),
        func.sum(OrderItem.quantity * OrderItem.price).label("sales_sum")
    ).join(OrderItem).join(Order).filter(
        Order.status == "Completed"
    ).group_by(Food.name).order_by(func.sum(OrderItem.quantity).desc()).limit(limit).all()
    
    return [
        {
            "food_name": r.food_name,
            "quantity": int(r.qty_sum),
            "total_sales": float(r.sales_sum)
        }
        for r in results
    ]

@router.get("/least-selling", response_model=List[TopSellingFood])
def get_least_selling_foods(limit: int = 5, db: Session = Depends(get_db)):
    """Retrieve list of food items sorted by lowest quantity sold."""
    results = db.query(
        Food.name.label("food_name"),
        func.sum(OrderItem.quantity).label("qty_sum"),
        func.sum(OrderItem.quantity * OrderItem.price).label("sales_sum")
    ).join(OrderItem).join(Order).filter(
        Order.status == "Completed"
    ).group_by(Food.name).order_by(func.sum(OrderItem.quantity).asc()).limit(limit).all()
    
    return [
        {
            "food_name": r.food_name,
            "quantity": int(r.qty_sum),
            "total_sales": float(r.sales_sum)
        }
        for r in results
    ]

# ==================================================
# AI INTEGRATION ENDPOINTS
# ==================================================

@router.get("/ai/depletion-prediction")
def get_ai_depletion_prediction(db: Session = Depends(get_db)):
    """Get stock depletion forecasts for raw materials."""
    return ai_service.predict_low_stock(db)

@router.get("/ai/busy-hours", response_model=List[AIBusyHourPrediction])
def get_ai_busy_hours_forecast(db: Session = Depends(get_db)):
    """Forecast customer traffic peaks and order density loads."""
    return ai_service.predict_busy_hours(db)

@router.get("/ai/combos", response_model=List[AIComboSuggestion])
def get_ai_combos_recommendations(
    food_id: List[int] = Query(default=[], alias="food_ids"),
    db: Session = Depends(get_db)
):
    """Generate combo discount suggestions based on items in active selection."""
    return ai_service.get_combo_suggestions(db, food_id)

@router.get("/ai/addons/{food_id}", response_model=List[AIAddonSuggestion])
def get_ai_addons_for_item(food_id: int, db: Session = Depends(get_db)):
    """Fetch contextually relevant cross-sell items or extra side suggestions."""
    return ai_service.get_addon_suggestions(db, food_id)
