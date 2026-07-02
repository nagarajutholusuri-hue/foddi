from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.routers.auth import get_current_user
from app.repositories.repositories import food_repo, category_repo, audit_log_repo
from app.schemas.schemas import (
    FoodCreate, FoodResponse, CategoryCreate, CategoryResponse
)
from app.models.models import User, Food, Category, FoodImage, FoodRecipe

router = APIRouter(prefix="/menu", tags=["Menu Management"])

# ==================================================
# CATEGORIES ENDPOINTS
# ==================================================

@router.get("/categories", response_model=List[CategoryResponse])
def get_categories(db: Session = Depends(get_db)):
    """Fetch all food categories in the system."""
    return category_repo.get_multi(db, limit=200)

@router.post("/categories", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new food category (Owner / Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Only owners or managers can modify categories."
        )
    category = category_repo.create(db, obj_in=payload)
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Create Category", target_table="categories", target_id=category.id, details=category.name
    )
    return category

@router.put("/categories/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: int,
    payload: CategoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a food category (Owner / Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied."
        )
    category = category_repo.get(db, category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Category not found.")
    
    updated_category = category_repo.update(db, db_obj=category, obj_in=payload)
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Update Category", target_table="categories", target_id=category_id
    )
    return updated_category

@router.delete("/categories/{category_id}", status_code=status.HTTP_200_OK)
def delete_category(
    category_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a food category (Owner / Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied."
        )
    category = category_repo.get(db, category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Category not found.")
    
    category_repo.remove(db, id=category_id)
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Delete Category", target_table="categories", target_id=category_id
    )
    return {"message": "Category deleted successfully"}

# ==================================================
# FOOD ITEMS ENDPOINTS
# ==================================================

@router.get("/foods", response_model=List[FoodResponse])
def get_foods(
    category_id: Optional[int] = None,
    available_only: Optional[bool] = False,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Fetch all food items with optional category filtering and search queries."""
    query = db.query(Food)
    if category_id is not None:
        query = query.filter(Food.category_id == category_id)
    if available_only:
        query = query.filter(Food.is_available == True)
    if search:
        query = query.filter(Food.name.like(f"%{search}%") | Food.description.like(f"%{search}%"))
        
    return query.all()

@router.post("/foods", response_model=FoodResponse, status_code=status.HTTP_201_CREATED)
def create_food(
    payload: FoodCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new menu item, with image paths and recipe mappings (Owner / Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Only owners or managers can modify the menu."
        )
        
    # Check if category exists
    category = category_repo.get(db, payload.category_id)
    if not category:
        raise HTTPException(status_code=400, detail="Invalid Category ID.")
        
    # Exclude images and recipes from base food construction
    food_obj = Food(
        name=payload.name,
        description=payload.description,
        category_id=payload.category_id,
        price=payload.price,
        gst=payload.gst,
        discount=payload.discount,
        is_available=payload.is_available,
        preparation_time=payload.preparation_time,
        is_veg=payload.is_veg,
        spicy_level=payload.spicy_level
    )
    db.add(food_obj)
    db.commit()
    db.refresh(food_obj)
    
    # Save Image URL lists
    for img_url in payload.images:
        img_db = FoodImage(food_id=food_obj.id, url=img_url)
        db.add(img_db)
        
    # Save Recipe Ingredient lists
    for rec in payload.recipes:
        rec_db = FoodRecipe(
            food_id=food_obj.id,
            inventory_id=rec.inventory_id,
            quantity=rec.quantity
        )
        db.add(rec_db)
        
    db.commit()
    db.refresh(food_obj)
    
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Create Food Item", target_table="foods", target_id=food_obj.id, details=food_obj.name
    )
    return food_obj

@router.put("/foods/{food_id}", response_model=FoodResponse)
def update_food(
    food_id: int,
    payload: FoodCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a food item, re-attaching photos and ingredient mappings (Owner / Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        
    food = food_repo.get(db, food_id)
    if not food:
        raise HTTPException(status_code=404, detail="Food item not found.")
        
    # Update core details
    food.name = payload.name
    food.description = payload.description
    food.category_id = payload.category_id
    food.price = payload.price
    food.gst = payload.gst
    food.discount = payload.discount
    food.is_available = payload.is_available
    food.preparation_time = payload.preparation_time
    food.is_veg = payload.is_veg
    food.spicy_level = payload.spicy_level
    
    # Replace images
    db.query(FoodImage).filter(FoodImage.food_id == food_id).delete()
    for img_url in payload.images:
        img_db = FoodImage(food_id=food_id, url=img_url)
        db.add(img_db)
        
    # Replace recipes
    db.query(FoodRecipe).filter(FoodRecipe.food_id == food_id).delete()
    for rec in payload.recipes:
        rec_db = FoodRecipe(
            food_id=food_id,
            inventory_id=rec.inventory_id,
            quantity=rec.quantity
        )
        db.add(rec_db)
        
    db.commit()
    db.refresh(food)
    
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Update Food Item", target_table="foods", target_id=food_id
    )
    return food

@router.delete("/foods/{food_id}", status_code=status.HTTP_200_OK)
def delete_food(
    food_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a food item (Owner / Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        
    food = food_repo.get(db, food_id)
    if not food:
        raise HTTPException(status_code=404, detail="Food item not found.")
        
    food_repo.remove(db, id=food_id)
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Delete Food Item", target_table="foods", target_id=food_id
    )
    return {"message": "Food item deleted successfully"}
