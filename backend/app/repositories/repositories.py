from datetime import datetime
from typing import List, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository
from app.models.models import (
    User, Order, OrderItem, Customer, Inventory, Food, Category, Invoice,
    Payment, Supplier, Purchase, Notification, RestaurantSettings, AuditLog
)

class UserRepository(BaseRepository[User]):
    def get_by_phone(self, db: Session, phone: str) -> Optional[User]:
        return db.query(User).filter(User.phone == phone).first()

class OrderRepository(BaseRepository[Order]):
    def generate_order_id(self, db: Session) -> str:
        """
        Generate a unique POS Order ID, e.g. FPOS-20260629-0001
        """
        today_str = datetime.now().strftime("%Y%m%d")
        prefix = f"FPOS-{today_str}-"
        
        # Count orders created today
        count = db.query(func.count(Order.id)).filter(
            Order.order_id_str.like(f"{prefix}%")
        ).scalar()
        
        next_sequence = (count or 0) + 1
        return f"{prefix}{next_sequence:04d}"

    def get_active_orders(self, db: Session) -> List[Order]:
        """Fetch running/active orders that are not Completed or Cancelled."""
        return db.query(Order).filter(
            Order.status.in_(["New", "Accepted", "Preparing", "Ready", "Served"])
        ).order_by(Order.created_at.desc()).all()

    def get_orders_by_date_range(self, db: Session, start_date: str, end_date: str) -> List[Order]:
        return db.query(Order).filter(
            Order.date >= start_date,
            Order.date <= end_date
        ).all()

class CustomerRepository(BaseRepository[Customer]):
    def get_by_phone(self, db: Session, phone: str) -> Optional[Customer]:
        return db.query(Customer).filter(Customer.phone == phone).first()

    def track_visit(self, db: Session, customer_id: int, bill_amount: float, points_gained: int) -> Customer:
        customer = self.get(db, customer_id)
        if customer:
            customer.visit_count += 1
            customer.total_spending += bill_amount
            customer.loyalty_points += points_gained
            db.add(customer)
            db.commit()
            db.refresh(customer)
        return customer

class InventoryRepository(BaseRepository[Inventory]):
    def get_low_stock(self, db: Session) -> List[Inventory]:
        """Get inventory items below their min_stock_threshold."""
        return db.query(Inventory).filter(
            Inventory.stock_quantity <= Inventory.min_stock_threshold
        ).all()

class FoodRepository(BaseRepository[Food]):
    def get_available(self, db: Session) -> List[Food]:
        return db.query(Food).filter(Food.is_available == True).all()

    def get_by_category(self, db: Session, category_id: int) -> List[Food]:
        return db.query(Food).filter(Food.category_id == category_id).all()

class CategoryRepository(BaseRepository[Category]):
    def get_active(self, db: Session) -> List[Category]:
        return db.query(Category).filter(Category.is_active == True).all()

class InvoiceRepository(BaseRepository[Invoice]):
    def get_by_order_id(self, db: Session, order_id: int) -> Optional[Invoice]:
        return db.query(Invoice).filter(Invoice.order_id == order_id).first()

    def generate_invoice_number(self, db: Session) -> str:
        today_str = datetime.now().strftime("%Y%m%d")
        prefix = f"INV-{today_str}-"
        count = db.query(func.count(Invoice.id)).filter(
            Invoice.invoice_number.like(f"{prefix}%")
        ).scalar()
        next_seq = (count or 0) + 1
        return f"{prefix}{next_seq:04d}"

class PaymentRepository(BaseRepository[Payment]):
    def get_payments_by_order(self, db: Session, order_id: int) -> List[Payment]:
        return db.query(Payment).filter(Payment.order_id == order_id).all()

class SupplierRepository(BaseRepository[Supplier]):
    pass

class PurchaseRepository(BaseRepository[Purchase]):
    pass

class NotificationRepository(BaseRepository[Notification]):
    def get_unread(self, db: Session) -> List[Notification]:
        return db.query(Notification).filter(Notification.status == "Unread").order_by(Notification.created_at.desc()).all()

class SettingsRepository(BaseRepository[RestaurantSettings]):
    def get_settings(self, db: Session) -> RestaurantSettings:
        # Guarantee at least one settings row exists
        settings = db.query(RestaurantSettings).first()
        if not settings:
            settings = RestaurantSettings()
            db.add(settings)
            db.commit()
            db.refresh(settings)
        return settings

class AuditLogRepository(BaseRepository[AuditLog]):
    def log_action(
        self, db: Session, user_id: Optional[int], action: str, target_table: Optional[str] = None, target_id: Optional[int] = None, details: Optional[str] = None
    ) -> AuditLog:
        log = AuditLog(
            user_id=user_id,
            action=action,
            target_table=target_table,
            target_id=target_id,
            details=details
        )
        db.add(log)
        db.commit()
        db.refresh(log)
        return log

# Instantiate singleton repository instances
user_repo = UserRepository(User)
order_repo = OrderRepository(Order)
customer_repo = CustomerRepository(Customer)
inventory_repo = InventoryRepository(Inventory)
food_repo = FoodRepository(Food)
category_repo = CategoryRepository(Category)
invoice_repo = InvoiceRepository(Invoice)
payment_repo = PaymentRepository(Payment)
supplier_repo = SupplierRepository(Supplier)
purchase_repo = PurchaseRepository(Purchase)
notification_repo = NotificationRepository(Notification)
settings_repo = SettingsRepository(RestaurantSettings)
audit_log_repo = AuditLogRepository(AuditLog)
