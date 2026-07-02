from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Table, Text, Index
)
from sqlalchemy.orm import relationship
from app.core.database import Base

# Association table for Role-Permission many-to-many relationship
role_permissions = Table(
    "role_permissions",
    Base.metadata,
    Column("role_id", Integer, ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", Integer, ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True)
)

class Role(Base):
    __tablename__ = "roles"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False, index=True)  # owner, manager, cashier, waiter, kitchen
    description = Column(String(255), nullable=True)
    
    users = relationship("User", back_populates="role")
    permissions = relationship("Permission", secondary=role_permissions, back_populates="roles")

class Permission(Base):
    __tablename__ = "permissions"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    code = Column(String(50), unique=True, nullable=False, index=True)
    description = Column(String(255), nullable=True)
    
    roles = relationship("Role", secondary=role_permissions, back_populates="permissions")

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    phone = Column(String(20), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    role = relationship("Role", back_populates="users")
    orders_served = relationship("Order", foreign_keys="[Order.waiter_id]", back_populates="waiter")
    orders_billed = relationship("Order", foreign_keys="[Order.cashier_id]", back_populates="cashier")
    audit_logs = relationship("AuditLog", back_populates="user")

class Category(Base):
    __tablename__ = "categories"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    
    foods = relationship("Food", back_populates="category")

class Food(Base):
    __tablename__ = "foods"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    description = Column(Text, nullable=True)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False)
    price = Column(Float, nullable=False)
    gst = Column(Float, default=5.0)  # default GST percentage (e.g. 5%)
    discount = Column(Float, default=0.0)  # discount percentage or amount
    is_available = Column(Boolean, default=True)
    preparation_time = Column(Integer, default=15)  # in minutes
    is_veg = Column(Boolean, default=True)
    spicy_level = Column(Integer, default=1)  # 0: Sweet, 1: Mild, 2: Spicy, 3: Fire
    created_at = Column(DateTime, default=datetime.utcnow)
    
    category = relationship("Category", back_populates="foods")
    images = relationship("FoodImage", back_populates="food", cascade="all, delete-orphan")
    recipes = relationship("FoodRecipe", back_populates="food", cascade="all, delete-orphan")

class FoodImage(Base):
    __tablename__ = "food_images"
    
    id = Column(Integer, primary_key=True, index=True)
    food_id = Column(Integer, ForeignKey("foods.id", ondelete="CASCADE"), nullable=False)
    url = Column(String(500), nullable=False)
    
    food = relationship("Food", back_populates="images")

class FoodRecipe(Base):
    __tablename__ = "food_recipes"
    
    id = Column(Integer, primary_key=True, index=True)
    food_id = Column(Integer, ForeignKey("foods.id", ondelete="CASCADE"), nullable=False)
    inventory_id = Column(Integer, ForeignKey("inventory.id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Float, nullable=False)  # Quantity of inventory item needed to prepare 1 portion of this food
    
    food = relationship("Food", back_populates="recipes")
    inventory = relationship("Inventory", back_populates="recipes")

class Customer(Base):
    __tablename__ = "customers"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    phone = Column(String(20), unique=True, nullable=False, index=True)
    visit_count = Column(Integer, default=1)
    total_spending = Column(Float, default=0.0)
    loyalty_points = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    orders = relationship("Order", back_populates="customer")

class Order(Base):
    __tablename__ = "orders"
    
    id = Column(Integer, primary_key=True, index=True)
    order_id_str = Column(String(50), unique=True, nullable=False, index=True)  # Auto Order ID like FPOS-2026-0001
    table_number = Column(String(20), nullable=True)
    customer_name = Column(String(100), nullable=True)
    customer_phone = Column(String(20), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    number_of_members = Column(Integer, default=1)
    status = Column(String(50), default="New")  # New, Accepted, Preparing, Ready, Served, Completed, Cancelled
    date = Column(String(10), nullable=False, index=True)  # YYYY-MM-DD
    time = Column(String(8), nullable=False)  # HH:MM:SS
    special_notes = Column(Text, nullable=True)
    waiter_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    cashier_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    customer = relationship("Customer", back_populates="orders")
    waiter = relationship("User", foreign_keys=[waiter_id], back_populates="orders_served")
    cashier = relationship("User", foreign_keys=[cashier_id], back_populates="orders_billed")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="order")
    invoice = relationship("Invoice", uselist=False, back_populates="order")

class OrderItem(Base):
    __tablename__ = "order_items"
    
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    food_id = Column(Integer, ForeignKey("foods.id"), nullable=False)
    quantity = Column(Integer, default=1)
    price = Column(Float, nullable=False)  # price at order time
    discount = Column(Float, default=0.0)  # discount percentage at order time
    gst = Column(Float, default=5.0)  # gst percentage at order time
    special_instructions = Column(String(255), nullable=True)
    status = Column(String(50), default="New")  # New, Preparing, Ready, Served
    
    order = relationship("Order", back_populates="items")
    food = relationship("Food")

class Payment(Base):
    __tablename__ = "payments"
    
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    amount = Column(Float, nullable=False)
    payment_type = Column(String(50), nullable=False)  # Cash, UPI, Credit Card, Debit Card
    payment_status = Column(String(50), default="Completed")  # Completed, Pending, Failed
    transaction_id = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    order = relationship("Order", back_populates="payments")

class Invoice(Base):
    __tablename__ = "invoices"
    
    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String(100), unique=True, nullable=False, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False, unique=True)
    subtotal = Column(Float, nullable=False)
    gst = Column(Float, nullable=False)
    discount = Column(Float, default=0.0)
    service_charge = Column(Float, default=0.0)
    packing_charges = Column(Float, default=0.0)
    delivery_charges = Column(Float, default=0.0)
    round_off = Column(Float, default=0.0)
    grand_total = Column(Float, nullable=False)
    qr_code = Column(Text, nullable=True)  # string payload for UPI QR
    created_at = Column(DateTime, default=datetime.utcnow)
    
    order = relationship("Order", back_populates="invoice")

class Inventory(Base):
    __tablename__ = "inventory"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), unique=True, nullable=False, index=True)  # Rice, Chicken, Veg, Oil, etc.
    stock_quantity = Column(Float, default=0.0)  # current quantity in stock
    unit = Column(String(20), nullable=False)  # kg, ltr, pcs, pack
    min_stock_threshold = Column(Float, default=10.0)  # low stock alarm limit
    last_updated = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    recipes = relationship("FoodRecipe", back_populates="inventory")
    purchases = relationship("Purchase", back_populates="inventory")

class Supplier(Base):
    __tablename__ = "suppliers"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    phone = Column(String(20), nullable=True)
    email = Column(String(100), nullable=True)
    address = Column(Text, nullable=True)
    
    purchases = relationship("Purchase", back_populates="supplier")

class Purchase(Base):
    __tablename__ = "purchases"
    
    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=True)
    inventory_id = Column(Integer, ForeignKey("inventory.id"), nullable=False)
    quantity = Column(Float, nullable=False)
    cost_price = Column(Float, nullable=False)
    purchase_date = Column(DateTime, default=datetime.utcnow)
    
    supplier = relationship("Supplier", back_populates="purchases")
    inventory = relationship("Inventory", back_populates="purchases")

class Notification(Base):
    __tablename__ = "notifications"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String(50), default="Unread")  # Unread, Read
    notification_type = Column(String(50), default="Info")  # NewOrder, BillPaid, InventoryLow, Report
    created_at = Column(DateTime, default=datetime.utcnow)

class RestaurantSettings(Base):
    __tablename__ = "restaurant_settings"
    
    id = Column(Integer, primary_key=True, index=True)
    restaurant_name = Column(String(150), default="Foodi Premium Cafe")
    logo_url = Column(String(500), nullable=True)
    address = Column(Text, default="123 Gastronomy Boulevard, Gourmet City")
    phone = Column(String(20), default="+1 (234) 567-890")
    email = Column(String(100), default="contact@foodipos.com")
    gst_number = Column(String(50), default="22AAAAA0000A1Z5")
    invoice_footer = Column(String(255), default="Thank you for dining with us! Please scan the QR code to leave feedback.")
    service_charge_percentage = Column(Float, default=5.0)
    tax_percentage = Column(Float, default=5.0)
    theme = Column(String(50), default="dark")
    language = Column(String(10), default="en")

class AuditLog(Base):
    __tablename__ = "audit_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String(150), nullable=False)
    target_table = Column(String(100), nullable=True)
    target_id = Column(Integer, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    details = Column(Text, nullable=True)
    
    user = relationship("User", back_populates="audit_logs")
