from typing import Optional
from sqlalchemy.orm import Session
from app.models.models import Order, Invoice, Customer
from app.repositories.repositories import invoice_repo, settings_repo, customer_repo

class BillingService:
    def calculate_bill(self, db: Session, order: Order) -> Invoice:
        """
        Calculate and generate/update an invoice for an active order automatically.
        """
        settings = settings_repo.get_settings(db)
        
        subtotal = 0.0
        total_discount = 0.0
        total_gst = 0.0
        
        # Calculate subtotal, gst, and discount from order items
        for item in order.items:
            item_price = item.price * item.quantity
            
            # Discount calculation
            discount_amount = item_price * (item.discount / 100.0)
            total_discount += discount_amount
            
            # Subtotal is sum of prices before taxes and after item discounts
            discounted_item_price = item_price - discount_amount
            subtotal += discounted_item_price
            
            # GST calculation (on discounted price)
            gst_amount = discounted_item_price * (item.gst / 100.0)
            total_gst += gst_amount

        # Calculate service charges based on settings
        service_charge_pct = settings.service_charge_percentage or 0.0
        service_charge = subtotal * (service_charge_pct / 100.0)
        
        # Optional packing/delivery charges (can be parameterized or defaulted)
        packing_charges = 0.0
        delivery_charges = 0.0
        
        # Calculate unrounded grand total
        raw_grand_total = subtotal + total_gst + service_charge + packing_charges + delivery_charges
        
        # Round off to nearest integer
        grand_total = round(raw_grand_total)
        round_off = grand_total - raw_grand_total
        
        # Check if invoice already exists
        existing_invoice = invoice_repo.get_by_order_id(db, order.id)
        
        # Formulate QR code payload (UPI payment format link)
        # UPI schema: upi://pay?pa=restaurant@upi&pn=RestaurantName&am=Amount&tn=OrderId
        clean_restaurant_name = settings.restaurant_name.replace(" ", "%20")
        qr_code_str = f"upi://pay?pa=merchant@upi&pn={clean_restaurant_name}&am={grand_total:.2f}&tn={order.order_id_str}"
        
        if existing_invoice:
            # Update existing invoice
            existing_invoice.subtotal = round(subtotal, 2)
            existing_invoice.gst = round(total_gst, 2)
            existing_invoice.discount = round(total_discount, 2)
            existing_invoice.service_charge = round(service_charge, 2)
            existing_invoice.packing_charges = packing_charges
            existing_invoice.delivery_charges = delivery_charges
            existing_invoice.round_off = round(round_off, 2)
            existing_invoice.grand_total = float(grand_total)
            existing_invoice.qr_code = qr_code_str
            db.commit()
            db.refresh(existing_invoice)
            return existing_invoice
        else:
            # Create a new invoice
            invoice_num = invoice_repo.generate_invoice_number(db)
            invoice_obj = Invoice(
                invoice_number=invoice_num,
                order_id=order.id,
                subtotal=round(subtotal, 2),
                gst=round(total_gst, 2),
                discount=round(total_discount, 2),
                service_charge=round(service_charge, 2),
                packing_charges=packing_charges,
                delivery_charges=delivery_charges,
                round_off=round(round_off, 2),
                grand_total=float(grand_total),
                qr_code=qr_code_str
            )
            db.add(invoice_obj)
            db.commit()
            db.refresh(invoice_obj)
            return invoice_obj

    def finalize_billing_and_loyalty(self, db: Session, order: Order, amount_paid: float) -> Optional[Customer]:
        """
        Finalize order billing, updates loyalty points (1 point per 100 spent) and customer spends.
        """
        if not order.customer_phone:
            return None
            
        # Try to find customer by phone
        customer = customer_repo.get_by_phone(db, order.customer_phone)
        points_gained = int(amount_paid / 100.0)
        
        if customer:
            return customer_repo.track_visit(db, customer.id, amount_paid, points_gained)
        else:
            # Register new customer
            new_customer = Customer(
                name=order.customer_name or "Guest Customer",
                phone=order.customer_phone,
                visit_count=1,
                total_spending=amount_paid,
                loyalty_points=points_gained
            )
            db.add(new_customer)
            db.commit()
            db.refresh(new_customer)
            
            # Associate customer with order
            order.customer_id = new_customer.id
            db.commit()
            return new_customer

billing_service = BillingService()
