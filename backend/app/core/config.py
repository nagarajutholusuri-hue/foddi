import os
from pydantic_settings import BaseSettings
from pydantic import ConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "Foodi POS"
    API_V1_STR: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = "39fca8b9ad43be293129e92b23a9d3e8e19b5b54b0351db8f8045fbcae3df2f2" # Development key
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours for convenience
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # Database
    # Use MySQL as primary, fallback to SQLite for local ease if MySQL is not set up
    DATABASE_URL: str = "mysql+pymysql://root:password@localhost:3306/foodi_pos"
    
    # Firebase (Optional, fallback to OTP simulation if not configured)
    FIREBASE_PROJECT_ID: str = ""
    FIREBASE_PRIVATE_KEY_PATH: str = ""
    
    # Dev settings
    OTP_SIMULATION_MODE: bool = True
    DEFAULT_ADMIN_PHONE: str = "9876543210"
    DEFAULT_ADMIN_OTP: str = "123456"

    model_config = ConfigDict(case_sensitive=True, env_file=".env")

    @property
    def get_database_url(self) -> str:
        # If SQLite file is requested or MySQL fails to connect in database helper, we use sqlite fallback
        return self.DATABASE_URL

settings = Settings()
