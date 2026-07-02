from datetime import datetime
from typing import List, Optional, Any
from pydantic import BaseModel, Field

# ==================================================
# ROLE & PERMISSION SCHEMAS
# ==================================================
class PermissionBase(BaseModel):
    name: str
    code: str
    description: Optional[str] = None

class PermissionResponse(PermissionBase):
    id: int
    class Config:
        from_attributes = True

class RoleBase(BaseModel):
    name: str
    description: Optional[str] = None

class RoleResponse(RoleBase):
    id: int
    permissions: List[PermissionResponse] = []
    class Config:
        from_attributes = True

# ==================================================
# USER & AUTH SCHEMAS
# ==================================================
class UserBase(BaseModel):
    name: str
    phone: str
    role_id: int
    is_active: Optional[bool] = True

class UserCreate(UserBase):
    password: str

class UserResponse(BaseModel):
    id: int
    name: str
    phone: str
    role: RoleResponse
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True

class PhoneLoginRequest(BaseModel):
    phone: str

class OTPVerifyRequest(BaseModel):
    phone: str
    otp: str

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse

class TokenRefreshRequest(BaseModel):
    refresh_token: str

# ==================================================
# INVENTORY & SUPPLIER SCHEMAS
# ==================================================
class InventoryBase(BaseModel):
    name: str
    stock_quantity: float
    unit: str
    min_stock_threshold: float

class InventoryCreate(InventoryBase):
    pass

class InventoryUpdate(BaseModel):
    name: Optional[str] = None
    stock_quantity: Optional[float] = None
    unit: Optional[str] = None
    min_stock_threshold: Optional[float] = None

class InventoryResponse(InventoryBase):
    id: int
    last_updated: datetime
    class Config:
        from_attributes = True

class SupplierBase(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None

class SupplierCreate(SupplierBase):
    pass

class SupplierResponse(SupplierBase):
    id: int
    class Config:
        from_attributes = True

class PurchaseCreate(BaseModel):
    supplier_id: Optional[int] = None
    inventory_id: int
    quantity: float
    cost_price: float

class PurchaseResponse(BaseModel):
    id: int
    supplier_id: Optional[int]
    inventory_id: int
    quantity: float
    cost_price: float
    purchase_date: datetime
    inventory: Optional[InventoryResponse] = None
    supplier: Optional[SupplierResponse] = None
    class Config:
        from_attributes = True

# ==================================================
# RECIPE SCHEMAS
# ==================================================
class RecipeBase(BaseModel):
    inventory_id: int
    quantity: float

class RecipeCreate(RecipeBase):
    pass

class RecipeResponse(RecipeBase):
    id: int
    inventory: Optional[InventoryResponse] = None
    class Config:
        from_attributes = True

# ==================================================
# FOOD & CATEGORY SCHEMAS
# ==================================================
class FoodImageBase(BaseModel):
    url: str

class FoodImageResponse(FoodImageBase):
    id: int
    class Config:
        from_attributes = True

class FoodBase(BaseModel):
    name: str
    description: Optional[str] = None
    category_id: int
    price: float
    gst: float = 5.0
    discount: float = 0.0
    is_available: bool = True
    preparation_time: int = 15
    is_veg: bool = True
    spicy_level: int = 1

class FoodCreate(FoodBase):
    images: List[str] = []
    recipes: List[RecipeCreate] = []

class FoodResponse(FoodBase):
    id: int
    images: List[FoodImageResponse] = []
    recipes: List[RecipeResponse] = []
    class Config:
        from_attributes = True

class CategoryBase(BaseModel):
    name: str
    description: Optional[str] = None
    is_active: bool = True

class CategoryCreate(CategoryBase):
    pass

class CategoryResponse(CategoryBase):
    id: int
    foods: List[FoodResponse] = []
    class Config:
        from_attributes = True

# ==================================================
# CUSTOMER SCHEMAS
# ==================================================
class CustomerBase(BaseModel):
    name: str
    phone: str

class CustomerCreate(CustomerBase):
    pass

class CustomerResponse(CustomerBase):
    id: int
    visit_count: int
    total_spending: float
    loyalty_points: int
    created_at: datetime
    class Config:
        from_attributes = True

# ==================================================
# ORDER & BILLING SCHEMAS
# ==================================================
class OrderItemBase(BaseModel):
    food_id: int
    quantity: int
    special_instructions: Optional[str] = None

class OrderItemCreate(OrderItemBase):
    pass

class OrderItemUpdate(BaseModel):
    status: str  # New, Preparing, Ready, Served

class OrderItemResponse(OrderItemBase):
    id: int
    price: float
    discount: float
    gst: float
    status: str
    food: Optional[FoodResponse] = None
    class Config:
        from_attributes = True

class OrderCreate(BaseModel):
    table_number: Optional[str] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    number_of_members: int = 1
    special_notes: Optional[str] = None
    items: List[OrderItemCreate]

class OrderUpdate(BaseModel):
    table_number: Optional[str] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    number_of_members: Optional[int] = None
    special_notes: Optional[str] = None
    status: Optional[str] = None  # New, Accepted, Preparing, Ready, Served, Completed, Cancelled

class OrderResponse(BaseModel):
    id: int
    order_id_str: str
    table_number: Optional[str]
    customer_name: Optional[str]
    customer_phone: Optional[str]
    customer_id: Optional[int]
    number_of_members: int
    status: str
    date: str
    time: str
    special_notes: Optional[str]
    waiter_id: Optional[int]
    cashier_id: Optional[int]
    created_at: datetime
    items: List[OrderItemResponse] = []
    class Config:
        from_attributes = True

# ==================================================
# PAYMENT & BILLING SCHEMAS
# ==================================================
class PaymentCreate(BaseModel):
    payment_type: str  # Cash, UPI, Credit Card, Debit Card
    amount: float
    transaction_id: Optional[str] = None

class SplitPaymentRequest(BaseModel):
    payments: List[PaymentCreate]

class PaymentResponse(BaseModel):
    id: int
    order_id: int
    amount: float
    payment_type: str
    payment_status: str
    transaction_id: Optional[str]
    created_at: datetime
    class Config:
        from_attributes = True

class InvoiceResponse(BaseModel):
    id: int
    invoice_number: str
    order_id: int
    subtotal: float
    gst: float
    discount: float
    service_charge: float
    packing_charges: float
    delivery_charges: float
    round_off: float
    grand_total: float
    qr_code: Optional[str]
    created_at: datetime
    order: Optional[OrderResponse] = None
    class Config:
        from_attributes = True

# ==================================================
# REPORT & SETTINGS SCHEMAS
# ==================================================
class NotificationResponse(BaseModel):
    id: int
    title: str
    message: str
    status: str
    notification_type: str
    created_at: datetime
    class Config:
        from_attributes = True

class RestaurantSettingsBase(BaseModel):
    restaurant_name: str
    address: str
    phone: str
    email: str
    gst_number: str
    invoice_footer: str
    service_charge_percentage: float
    tax_percentage: float
    theme: str
    language: str

class RestaurantSettingsResponse(RestaurantSettingsBase):
    id: int
    logo_url: Optional[str] = None
    class Config:
        from_attributes = True

class DashboardStats(BaseModel):
    today_sales: float
    today_orders: int
    running_orders: int
    completed_orders: int
    cancelled_orders: int
    customers_today: int
    inventory_alerts: int
    revenue: float

class TopSellingFood(BaseModel):
    food_name: str
    quantity: int
    total_sales: float

class AIComboSuggestion(BaseModel):
    food_names: List[str]
    reason: str
    discounted_price: float

class AIAddonSuggestion(BaseModel):
    food_name: str
    addon_name: str
    confidence: float

class AIBusyHourPrediction(BaseModel):
    hour: int
    predicted_order_count: int
    traffic_level: str  # High, Medium, Low
