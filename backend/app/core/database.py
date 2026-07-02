import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import QueuePool
from app.core.config import settings

logger = logging.getLogger("foodi_pos")

# Initialize base class for declarative models
Base = declarative_base()

# Attempt to create the engine. If MySQL is unavailable, fallback to SQLite for local development.
db_url = settings.get_database_url
try:
    if db_url.startswith("mysql"):
        # Production ready MySQL pool configurations
        engine = create_engine(
            db_url,
            poolclass=QueuePool,
            pool_size=10,
            max_overflow=20,
            pool_recycle=3600,
            pool_pre_ping=True
        )
        # Test connection
        with engine.connect() as conn:
            logger.info("Successfully connected to MySQL database.")
    else:
        # Fallback/Local SQLite configurations
        engine = create_engine(
            db_url,
            connect_args={"check_same_thread": False}
        )
        logger.info(f"Connected to local database via URL: {db_url}")
except Exception as e:
    logger.warning(f"Failed to connect to primary database: {e}. Falling back to SQLite file: sqlite:///./foodi_pos.db")
    fallback_url = "sqlite:///./foodi_pos.db"
    engine = create_engine(
        fallback_url,
        connect_args={"check_same_thread": False}
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    """Dependency generator for database sessions."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
