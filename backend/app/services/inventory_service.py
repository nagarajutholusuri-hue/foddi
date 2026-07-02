import logging
from sqlalchemy.orm import Session
from app.models.models import Food, FoodRecipe, Inventory, Notification

logger = logging.getLogger("foodi_pos")

class InventoryService:
    def reduce_stock_for_item(self, db: Session, food_id: int, quantity: int) -> None:
        """
        Look up recipes matching food_id and decrease inventory quantities automatically.
        Triggers low-stock alerts if stock drops below threshold.
        """
        recipes = db.query(FoodRecipe).filter(FoodRecipe.food_id == food_id).all()
        if not recipes:
            logger.info(f"No ingredients recipe defined for food_id: {food_id}. Skipping stock reduction.")
            return

        for recipe in recipes:
            inventory_item = db.query(Inventory).filter(Inventory.id == recipe.inventory_id).first()
            if not inventory_item:
                continue

            reduction_amt = recipe.quantity * quantity
            old_qty = inventory_item.stock_quantity
            inventory_item.stock_quantity = max(0.0, old_qty - reduction_amt)
            
            logger.info(f"Reduced inventory item {inventory_item.name} by {reduction_amt} {inventory_item.unit}. (Before: {old_qty}, After: {inventory_item.stock_quantity})")
            
            # Check for low stock warnings
            if inventory_item.stock_quantity <= inventory_item.min_stock_threshold:
                # Avoid duplicate unread alerts for the same item
                duplicate_alert = db.query(Notification).filter(
                    Notification.notification_type == "InventoryLow",
                    Notification.status == "Unread",
                    Notification.message.like(f"%{inventory_item.name}%")
                ).first()
                
                if not duplicate_alert:
                    alert = Notification(
                        title="Low Stock Warning!",
                        message=f"Ingredient '{inventory_item.name}' has dropped below threshold. Current stock: {inventory_item.stock_quantity} {inventory_item.unit}.",
                        notification_type="InventoryLow",
                        status="Unread"
                    )
                    db.add(alert)
                    logger.warning(f"Low Stock Alert generated for ingredient: {inventory_item.name}")

        db.commit()

    def check_and_alert_all_low_stock(self, db: Session) -> None:
        """Runs a manual review check on all inventory thresholds."""
        low_items = db.query(Inventory).filter(Inventory.stock_quantity <= Inventory.min_stock_threshold).all()
        for item in low_items:
            duplicate = db.query(Notification).filter(
                Notification.notification_type == "InventoryLow",
                Notification.status == "Unread",
                Notification.message.like(f"%{item.name}%")
            ).first()
            if not duplicate:
                alert = Notification(
                    title="Low Stock Warning!",
                    message=f"Ingredient '{item.name}' is low: {item.stock_quantity} {item.unit} left.",
                    notification_type="InventoryLow",
                    status="Unread"
                )
                db.add(alert)
        db.commit()

inventory_service = InventoryService()
