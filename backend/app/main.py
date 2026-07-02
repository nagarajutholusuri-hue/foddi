import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.core.logging import logger
from app.routers import auth, menu, orders, billing, inventory, reports, settings as settings_router, notifications

# Import models to ensure they are registered for database generation
from app.models.models import Role, User, Category, Food, FoodRecipe, Inventory, RestaurantSettings

# Configure logging
logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# Enable CORS for frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this to specific domains
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(menu.router, prefix=settings.API_V1_STR)
app.include_router(orders.router, prefix=settings.API_V1_STR)
app.include_router(billing.router, prefix=settings.API_V1_STR)
app.include_router(inventory.router, prefix=settings.API_V1_STR)
app.include_router(reports.router, prefix=settings.API_V1_STR)
app.include_router(settings_router.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "docs": "/docs"
    }

def seed_database(db: Session):
    """
    Seed initial roles, staff accounts, food menus, raw inventory materials,
    and recipe linkages to support immediate testing and automatic stock reductions.
    """
    logger.info("Checking database seeding requirements...")
    
    # 1. Seed Roles
    role_names = ["owner", "manager", "cashier", "waiter", "kitchen"]
    db_roles = {}
    for rname in role_names:
        role = db.query(Role).filter(Role.name == rname).first()
        if not role:
            role = Role(name=rname, description=f"{rname.capitalize()} staff role.")
            db.add(role)
            db.commit()
            db.refresh(role)
            logger.info(f"Seeded role: {rname}")
        db_roles[rname] = role

    # 2. Seed Default Settings
    settings_row = db.query(RestaurantSettings).first()
    if not settings_row:
        settings_row = RestaurantSettings(
            restaurant_name="Foodi Premium Cafe",
            address="123 Gastronomy Boulevard, Gourmet City",
            phone="+91 98765 43210",
            email="support@foodipascafe.com",
            gst_number="22AAAAA0000A1Z5",
            invoice_footer="Thank you for dining with us! Scan to pay.",
            service_charge_percentage=5.0,
            tax_percentage=5.0,
            theme="dark",
            language="en"
        )
        db.add(settings_row)
        db.commit()
        logger.info("Seeded default restaurant configurations.")

    # 3. Seed Default Staff User
    admin_phone = settings.DEFAULT_ADMIN_PHONE
    owner_user = db.query(User).filter(User.phone == admin_phone).first()
    if not owner_user:
        # Default Owner User
        from app.core.security import get_password_hash
        owner_user = User(
            name="Demo Owner",
            phone=admin_phone,
            password_hash=get_password_hash("default_password"),
            role_id=db_roles["owner"].id,
            is_active=True
        )
        db.add(owner_user)
        db.commit()
        logger.info(f"Seeded default administrator phone: {admin_phone}")

    # 4. Seed Inventory Ingredients
    ingredients_data = [
        {"name": "Chicken breast", "stock_quantity": 25.0, "unit": "kg", "min_stock_threshold": 5.0},
        {"name": "Basmati rice", "stock_quantity": 40.0, "unit": "kg", "min_stock_threshold": 10.0},
        {"name": "Cooking oil", "stock_quantity": 15.0, "unit": "ltr", "min_stock_threshold": 3.0},
        {"name": "Fresh vegetables", "stock_quantity": 30.0, "unit": "kg", "min_stock_threshold": 8.0},
        {"name": "Pizza base", "stock_quantity": 50.0, "unit": "pcs", "min_stock_threshold": 10.0},
        {"name": "Mozzarella cheese", "stock_quantity": 10.0, "unit": "kg", "min_stock_threshold": 2.0},
        {"name": "Coke can", "stock_quantity": 100.0, "unit": "pcs", "min_stock_threshold": 15.0},
        {"name": "Coffee beans", "stock_quantity": 5.0, "unit": "kg", "min_stock_threshold": 1.0}
    ]
    db_ingredients = {}
    for ing in ingredients_data:
        item = db.query(Inventory).filter(Inventory.name == ing["name"]).first()
        if not item:
            item = Inventory(**ing)
            db.add(item)
            db.commit()
            db.refresh(item)
            logger.info(f"Seeded stock item: {ing['name']}")
        db_ingredients[ing["name"]] = item

    # 5. Seed Menu Categories
    categories_data = ["Starter", "Chinese", "Biryani", "Pizza", "Juices", "Coffee", "Dessert"]
    db_categories = {}
    for cat_name in categories_data:
        cat = db.query(Category).filter(Category.name == cat_name).first()
        if not cat:
            cat = Category(name=cat_name, description=f"Premium {cat_name} dishes.", is_active=True)
            db.add(cat)
            db.commit()
            db.refresh(cat)
            logger.info(f"Seeded food category: {cat_name}")
        db_categories[cat_name] = cat

    # 6. Seed Foods with Recipes
    foods_data = [
        {
            "name": "Chicken Biryani",
            "description": "Fragrant basmati rice layered with juicy chicken, spices, and ghee.",
            "category": "Biryani",
            "price": 280.0,
            "gst": 5.0,
            "discount": 10.0,
            "is_veg": False,
            "spicy_level": 2,
            "recipes": [
                {"ing": "Chicken breast", "qty": 0.2}, # 200g
                {"ing": "Basmati rice", "qty": 0.15}, # 150g
                {"ing": "Cooking oil", "qty": 0.03}  # 30ml
            ]
        },
        {
            "name": "Paneer Butter Masala",
            "description": "Succulent paneer cubes simmered in a rich tomato, butter, and cashew gravy.",
            "category": "Starter",
            "price": 220.0,
            "gst": 5.0,
            "discount": 0.0,
            "is_veg": True,
            "spicy_level": 1,
            "recipes": [
                {"ing": "Fresh vegetables", "qty": 0.15},
                {"ing": "Cooking oil", "qty": 0.02}
            ]
        },
        {
            "name": "Veg Supreme Pizza",
            "description": "Cheese loaded pizza with onions, capsicum, olives, and mushrooms.",
            "category": "Pizza",
            "price": 350.0,
            "gst": 5.0,
            "discount": 5.0,
            "is_veg": True,
            "spicy_level": 1,
            "recipes": [
                {"ing": "Pizza base", "qty": 1.0},
                {"ing": "Mozzarella cheese", "qty": 0.15},
                {"ing": "Fresh vegetables", "qty": 0.1}
            ]
        },
        {
            "name": "Chilli Chicken",
            "description": "Indo-Chinese sweet, spicy, and sour chicken dish.",
            "category": "Chinese",
            "price": 240.0,
            "gst": 5.0,
            "discount": 0.0,
            "is_veg": False,
            "spicy_level": 3,
            "recipes": [
                {"ing": "Chicken breast", "qty": 0.18},
                {"ing": "Cooking oil", "qty": 0.04},
                {"ing": "Fresh vegetables", "qty": 0.05}
            ]
        },
        {
            "name": "Canned Coke",
            "description": "Chilled carbonated soft drink.",
            "category": "Juices",
            "price": 40.0,
            "gst": 18.0,
            "discount": 0.0,
            "is_veg": True,
            "spicy_level": 0,
            "recipes": [
                {"ing": "Coke can", "qty": 1.0}
            ]
        },
        {
            "name": "Cappuccino",
            "description": "Double espresso topped with warm foam.",
            "category": "Coffee",
            "price": 120.0,
            "gst": 5.0,
            "discount": 0.0,
            "is_veg": True,
            "spicy_level": 0,
            "recipes": [
                {"ing": "Coffee beans", "qty": 0.015} # 15g
            ]
        }
    ]

    for fd in foods_data:
        food = db.query(Food).filter(Food.name == fd["name"]).first()
        if not food:
            food = Food(
                name=fd["name"],
                description=fd["description"],
                category_id=db_categories[fd["category"]].id,
                price=fd["price"],
                gst=fd["gst"],
                discount=fd["discount"],
                is_available=True,
                preparation_time=15,
                is_veg=fd["is_veg"],
                spicy_level=fd["spicy_level"]
            )
            db.add(food)
            db.commit()
            db.refresh(food)
            
            # Map recipes
            for rec in fd["recipes"]:
                recipe_row = FoodRecipe(
                    food_id=food.id,
                    inventory_id=db_ingredients[rec["ing"]].id,
                    quantity=rec["qty"]
                )
                db.add(recipe_row)
            db.commit()
            logger.info(f"Seeded menu food: {fd['name']} with ingredient recipe mappings.")

@app.on_event("startup")
def startup_populate():
    """Build database tables and run seeding logs automatically."""
    logger.info("Initializing system database...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    logger.info("Foodi POS application started and ready for traffic.")
