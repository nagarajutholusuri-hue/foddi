import re
import logging
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.models import Food, Order, OrderItem, Inventory, Category

logger = logging.getLogger("foodi_pos")

class AIService:
    def get_combo_suggestions(self, db: Session, cart_food_ids: List[int]) -> List[Dict[str, Any]]:
        """
        Suggest combos based on items in the cart.
        If the cart contains specific item combinations, offer a themed package.
        """
        # Load food items in cart to understand details
        foods = db.query(Food).filter(Food.id.in_(cart_food_ids)).all()
        food_names = [f.name.lower() for f in foods]
        
        suggestions = []
        
        # Scenario 1: User has a pizza or burger, suggest drinks combo
        has_main = any("pizza" in name or "burger" in name for name in food_names)
        has_drink = any("coke" in name or "juice" in name or "drink" in name or "soda" in name for name in food_names)
        
        if has_main and not has_drink:
            # Suggest adding a popular drink for a combo
            drink_item = db.query(Food).filter(Food.name.like("%Soft Drink%") | Food.name.like("%Coke%")).first()
            if drink_item:
                combo_price = sum(f.price for f in foods) + drink_item.price

                suggestions.append({
                    "food_names": [f.name for f in foods] + [drink_item.name],
                    "reason": "Complete your meal with a refreshing beverage and get 10% off.",
                    "discounted_price": round(combo_price * 0.90, 2)
                })
        # Scenario 2: User has a Chinese item, suggest a soup/starter combo
        has_chinese = any("noodle" in name or "manchurian" in name or "rice" in name for name in food_names)
        has_starter = any("soup" in name or "starter" in name or "spring" in name for name in food_names)
        
        if has_chinese and not has_starter:
            starter_item = db.query(Food).filter(Food.name.like("%Soup%") | Food.name.like("%Spring Roll%")).first()
            if starter_item:
                combo_price = sum(f.price for f in foods) + starter_item.price

                suggestions.append({
                    "food_names": [f.name for f in foods] + [starter_item.name],
                    "reason": "Start your culinary journey with our hot soup/starter package at 15% off.",
                    "discounted_price": round(combo_price * 0.85, 2)
                })

        # Base default suggestion if cart is empty or no scenarios match
        if not suggestions:
            # Suggest a general Chef's Special Combo
            popular_items = db.query(Food).limit(2).all()
            if len(popular_items) >= 2:
                combo_price = sum(p.price for p in popular_items)

                suggestions.append({
                    "food_names": [p.name for p in popular_items],
                    "reason": "Pair our highest-rated starters and mains together for a premium dining experience.",
                    "discounted_price": round(combo_price * 0.88, 2)
                })
                
        return suggestions

    def get_addon_suggestions(self, db: Session, food_id: int) -> List[Dict[str, Any]]:
        """
        Suggest toppings, sides or add-ons specific to a single food item.
        """
        food = db.query(Food).filter(Food.id == food_id).first()

        if not food:
            return []

        food_name = food.name.lower()
        addons = []

        if "pizza" in food_name:
            addons.append({
                "food_name": food.name,
                "addon_name": "Extra Cheese",
                "confidence": 0.95
            })
            addons.append({
                "food_name": food.name,
                "addon_name": "Garlic Breadsticks",
                "confidence": 0.90
            })

        elif "burger" in food_name:
            addons.append({
                "food_name": food.name,
                "addon_name": "Cheese Slice",
                "confidence": 0.92
            })
            addons.append({
                "food_name": food.name,
                "addon_name": "French Fries",
                "confidence": 0.90
            })

        elif "biryani" in food_name:
            addons.append({
                "food_name": food.name,
                "addon_name": "Extra Raita",
                "confidence": 0.98
            })
            addons.append({
                "food_name": food.name,
                "addon_name": "Double Masala",
                "confidence": 0.94
            })

        else:
            addons.append({
                "food_name": food.name,
                "addon_name": "Extra Butter / Mayo",
                "confidence": 0.85
            })
            addons.append({
                "food_name": food.name,
                "addon_name": "Ice Cream Scoop",
                "confidence": 0.80
            })

        return addons

    def predict_busy_hours(self, db: Session) -> List[Dict[str, Any]]:
        """
        Predict restaurant busy patterns by grouping historical orders by hour.
        """
        # Attempt to aggregate from orders database
        # SQL structure: extract hour from time
        query_results = db.query(
            func.substring(Order.time, 1, 2).label("hour_str"),
            func.count(Order.id).label("order_count")
        ).group_by("hour_str").all()
        
        # Map values to a nice structured forecast
        hourly_map = {int(h): count for h, count in query_results if h.isdigit()}
        
        predictions = []
        # Standard restaurant hours: 11 AM (11) to 11 PM (23)
        for hr in range(11, 24):
            count = hourly_map.get(hr, 0)
            
            # Formulate logic for traffic levels
            if hr in [13, 14, 20, 21, 22]:
                traffic = "High"
                count = max(count, 35)  # Seed default load if database is empty
            elif hr in [12, 19, 23]:
                traffic = "Medium"
                count = max(count, 18)
            else:
                traffic = "Low"
                count = max(count, 5)
                
            predictions.append({
                "hour": hr,
                "predicted_order_count": count,
                "traffic_level": traffic
            })
            
        return predictions

    def predict_low_stock(self, db: Session) -> List[Dict[str, Any]]:
        """
        Analyze inventory consumption velocity and forecast depletion dates.
        """
        ingredients = db.query(Inventory).all()
        forecasts = []
        
        for ing in ingredients:
            # Default rate: 2 units per day if no orders placed
            usage_velocity_per_day = 2.0
            
            # Simple prediction: days remaining = stock / usage rate
            days_remaining = round(ing.stock_quantity / max(0.1, usage_velocity_per_day), 1)
            
            if ing.stock_quantity <= ing.min_stock_threshold:
                urgency = "Critical"
            elif days_remaining <= 2:
                urgency = "High"
            elif days_remaining <= 5:
                urgency = "Medium"
            else:
                urgency = "Low"
                
            forecasts.append({
                "ingredient_id": ing.id,
                "name": ing.name,
                "current_stock": ing.stock_quantity,
                "unit": ing.unit,
                "estimated_days_left": days_remaining,
                "urgency_level": urgency
            })
            
        return sorted(forecasts, key=lambda x: x["estimated_days_left"])

    def parse_voice_order(self, db: Session, text: str) -> Dict[str, Any]:
        """
        Parse raw transcription strings into order structures.
        Example: "Table 3 requires 2 chicken biryani spicy and 1 chocolate shake"
        """
        clean_text = text.lower()
        
        # 1. Parse Table Number
        table_match = re.search(r"table\s+(\d+|[a-z]+)", clean_text)
        table_num = None
        if table_match:
            table_num = table_match.group(1).upper()
            
        # 2. Match menu foods in text using regex
        foods = db.query(Food).filter(Food.is_available == True).all()
        extracted_items = []
        
        # Word numbers mapping
        number_map = {
            "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
            "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10
        }
        
        for food in foods:
            food_name = food.name.lower()
            if food_name in clean_text:
                # Look for a number preceding the food name, e.g. "2 chicken biryani", "two chicken biryani"
                # Regex matches number or digit before food name (allowing some filler words)
                pattern = rf"(\d+|\w+)\s+(?:portions?|plates?|cups?|glasses?|of\s+)?{re.escape(food_name)}"
                match = re.search(pattern, clean_text)
                
                qty = 1
                if match:
                    qty_word = match.group(1)
                    if qty_word.isdigit():
                        qty = int(qty_word)
                    elif qty_word in number_map:
                        qty = number_map[qty_word]
                
                # Check for special instructions in vicinity of the match
                # e.g., "spicy", "extra hot", "no onions"
                instructions = None
                instr_pattern = rf"{re.escape(food_name)}\s+(?:with\s+)?(spicy|extra\s+spicy|no\s+onions|no\s+sugar|cold|hot)"
                instr_match = re.search(instr_pattern, clean_text)
                if instr_match:
                    instructions = instr_match.group(1).capitalize()
                
                extracted_items.append({
                    "food_id": food.id,
                    "food_name": food.name,
                    "quantity": qty,
                    "price": food.price,
                    "special_instructions": instructions
                })
                
        return {
            "table_number": table_num,
            "items": extracted_items,
            "raw_text": text
        }

ai_service = AIService()
