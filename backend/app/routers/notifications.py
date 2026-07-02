from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.routers.auth import get_current_user
from app.repositories.repositories import notification_repo
from app.schemas.schemas import NotificationResponse
from app.models.models import User, Notification

router = APIRouter(prefix="/notifications", tags=["Notifications"])

@router.get("", response_model=List[NotificationResponse])
def get_all_notifications(db: Session = Depends(get_db)):
    """Fetch all notifications sorted by date."""
    return notification_repo.get_multi(db, limit=100)

@router.get("/unread", response_model=List[NotificationResponse])
def get_unread_notifications(db: Session = Depends(get_db)):
    """Fetch all active unread alerts."""
    return notification_repo.get_unread(db)

@router.put("/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_as_read(
    notification_id: int,
    db: Session = Depends(get_db)
):
    """Mark a single alert as read."""
    notif = notification_repo.get(db, notification_id)
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
        
    notif.status = "Read"
    db.commit()
    db.refresh(notif)
    return notif

@router.put("/read-all", status_code=status.HTTP_200_OK)
def mark_all_notifications_as_read(db: Session = Depends(get_db)):
    """Clear all unread alerts by marking them as read."""
    unread = db.query(Notification).filter(Notification.status == "Unread").all()
    for notif in unread:
        notif.status = "Read"
    db.commit()
    return {"message": "All notifications marked as read."}
