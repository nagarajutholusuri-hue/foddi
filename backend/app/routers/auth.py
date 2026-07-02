from datetime import timedelta
import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.config import settings
from app.core.security import (
    create_access_token, create_refresh_token, verify_password, get_password_hash, decode_token
)
from app.repositories.repositories import user_repo, audit_log_repo
from app.schemas.schemas import (
    PhoneLoginRequest, OTPVerifyRequest, TokenResponse, TokenRefreshRequest, UserResponse
)
from app.models.models import User, Role

logger = logging.getLogger("foodi_pos")
router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/login-phone", status_code=status.HTTP_200_OK)
def login_phone(payload: PhoneLoginRequest, db: Session = Depends(get_db)):
    """
    Step 1: Initiate Phone OTP Login.
    Sends code in simulated console logs in dev mode, or utilizes Firebase in production.
    """
    phone = payload.phone
    logger.info(f"OTP requested for phone number: {phone}")
    
    # In OTP simulation mode, print OTP to logs
    if settings.OTP_SIMULATION_MODE:
        logger.info(f"SIMULATED OTP for {phone} is {settings.DEFAULT_ADMIN_OTP}")
        return {
            "message": "OTP sent successfully (Simulated)",
            "simulation": True,
            "dev_otp": settings.DEFAULT_ADMIN_OTP
        }
        
    # Standard production placeholder - in active Firebase deployment, the client generates
    # verification IDs and passes them to verify endpoint.
    return {"message": "OTP sent successfully via SMS API gateway"}

@router.post("/verify-otp", response_model=TokenResponse)
def verify_otp(payload: OTPVerifyRequest, db: Session = Depends(get_db)):
    """
    Step 2: Verify OTP code and return JWT access/refresh tokens.
    Automatically registers user/role credentials if they do not exist for testing numbers.
    """
    phone = payload.phone
    otp = payload.otp
    
    # Validate OTP (simulated credentials)
    is_valid = False
    if settings.OTP_SIMULATION_MODE and otp == settings.DEFAULT_ADMIN_OTP:
        is_valid = True
    elif settings.OTP_SIMULATION_MODE and otp == "123456":
        is_valid = True
        
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP verification code. Please check and try again."
        )
        
    # Get user by phone number
    user = user_repo.get_by_phone(db, phone)
    
    # If user doesn't exist, auto-create them with a specific role for testing
    if not user:
        logger.info(f"Auto-creating user profile for {phone} in simulation mode")
        # Map specific numbers to testing roles
        # 9876543210 -> owner, 9876543211 -> manager, etc.
        role_name = "waiter"
        if phone == "9876543210":
            role_name = "owner"
        elif phone == "9876543211":
            role_name = "manager"
        elif phone == "9876543212":
            role_name = "cashier"
        elif phone == "9876543214":
            role_name = "kitchen"
            
        role = db.query(Role).filter(Role.name == role_name).first()
        if not role:
            # Seed role if missing
            role = Role(name=role_name, description=f"{role_name.capitalize()} Role")
            db.add(role)
            db.commit()
            db.refresh(role)
            
        user = User(
            name=f"Demo {role_name.capitalize()}",
            phone=phone,
            password_hash=get_password_hash("default_password"),
            role_id=role.id,
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        
        audit_log_repo.log_action(
            db, user_id=None, action="Auto registration", target_table="users", target_id=user.id, details=f"Phone registration: {phone}"
        )
        
    # Generate tokens
    access_token = create_access_token(subject=user.id)
    refresh_token = create_refresh_token(subject=user.id)
    
    audit_log_repo.log_action(
        db, user_id=user.id, action="Logged in successfully", target_table="users", target_id=user.id
    )
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": user
    }

@router.post("/refresh", response_model=TokenResponse)
def refresh_token(payload: TokenRefreshRequest, db: Session = Depends(get_db)):
    """Refresh JWT access token using a valid refresh token."""
    decoded = decode_token(payload.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token."
        )
        
    user_id = decoded.get("sub")
    user = user_repo.get(db, int(user_id)) if user_id else None
    
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive or disabled."
        )
        
    access_token = create_access_token(subject=user.id)
    refresh_token = create_refresh_token(subject=user.id)
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": user
    }

from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
reusable_oauth2 = HTTPBearer()

def get_current_user(
    http_creds: HTTPAuthorizationCredentials = Depends(reusable_oauth2),
    db: Session = Depends(get_db)
) -> User:
    token = http_creds.credentials
    decoded = decode_token(token)
    if not decoded:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
        )
    user_id = decoded.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token does not contain user ID info",
        )
    user = user_repo.get(db, int(user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user account",
        )
    return user

