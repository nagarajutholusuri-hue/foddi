from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.routers.auth import get_current_user
from app.repositories.repositories import settings_repo, audit_log_repo
from app.schemas.schemas import RestaurantSettingsResponse, RestaurantSettingsBase
from app.models.models import User, RestaurantSettings

router = APIRouter(prefix="/settings", tags=["Restaurant Settings"])

@router.get("", response_model=RestaurantSettingsResponse)
def get_restaurant_settings(db: Session = Depends(get_db)):
    """Retrieve active restaurant parameters, invoice labels, and taxes."""
    return settings_repo.get_settings(db)

@router.put("", response_model=RestaurantSettingsResponse)
def update_restaurant_settings(
    payload: RestaurantSettingsBase,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update restaurant parameters, details, and invoice footnotes (Owner / Manager only)."""
    if current_user.role.name not in ["owner", "manager"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Only owners or managers can modify system configurations."
        )
        
    settings_obj = settings_repo.get_settings(db)
    updated = settings_repo.update(db, db_obj=settings_obj, obj_in=payload)
    
    audit_log_repo.log_action(
        db, user_id=current_user.id, action="Update Restaurant Settings", target_table="restaurant_settings", target_id=updated.id
    )
    return updated
