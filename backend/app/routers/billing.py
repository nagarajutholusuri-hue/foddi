import io
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

from app.core.database import get_db
from app.routers.auth import get_current_user
from app.repositories.repositories import order_repo, invoice_repo, payment_repo, audit_log_repo, settings_repo
from app.services.billing_service import billing_service
from app.schemas.schemas import (
    PaymentCreate, PaymentResponse, InvoiceResponse, SplitPaymentRequest
)
from app.models.models import User, Payment, Invoice, Notification

router = APIRouter(prefix="/billing", tags=["Billing & Payments"])

@router.get("/invoices/{order_id}", response_model=InvoiceResponse)
def get_invoice_by_order(order_id: int, db: Session = Depends(get_db)):
    """Fetch or calculate the active invoice for an order."""
    order = order_repo.get(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
        
    invoice = invoice_repo.get_by_order_id(db, order_id)
    if not invoice:
        # Generate on the fly
        invoice = billing_service.calculate_bill(db, order)
    return invoice

@router.post("/payments/{order_id}", response_model=List[PaymentResponse])
def process_payments(
    order_id: int,
    payload: SplitPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Process payment for an order.
    Supports splitting bills by accepting multiple payment entries.
    Updates loyalty points and closes the order when fully paid.
    """
    order = order_repo.get(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
        
    invoice = invoice_repo.get_by_order_id(db, order_id)
    if not invoice:
        invoice = billing_service.calculate_bill(db, order)
        
    total_paid_so_far = sum(p.amount for p in order.payments if p.payment_status == "Completed")
    new_payments_sum = sum(p.amount for p in payload.payments)
    
    grand_total = invoice.grand_total
    remaining_balance = grand_total - total_paid_so_far
    
    if new_payments_sum <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be greater than zero.")
        
    # Register the payments
    created_payments = []
    for p_pay in payload.payments:
        payment_obj = Payment(
            order_id=order_id,
            amount=p_pay.amount,
            payment_type=p_pay.payment_type,
            payment_status="Completed",
            transaction_id=p_pay.transaction_id
        )
        db.add(payment_obj)
        created_payments.append(payment_obj)
        
    db.commit()
    
    # Check if order is fully paid now
    updated_total_paid = total_paid_so_far + new_payments_sum
    
    if updated_total_paid >= (grand_total - 0.5): # allow small rounding tolerances
        order.status = "Completed"
        order.cashier_id = current_user.id
        db.commit()
        
        # Credit loyalty points to customer
        billing_service.finalize_billing_and_loyalty(db, order, grand_total)
        
        # Trigger system notification
        payment_modes = ", ".join(set(p.payment_type for p in payload.payments))
        notif = Notification(
            title="Bill Paid Successfully!",
            message=f"Invoice {invoice.invoice_number} of amount Rs. {grand_total:.2f} was settled via {payment_modes}.",
            notification_type="BillPaid",
            status="Unread"
        )
        db.add(notif)
        db.commit()
        
        audit_log_repo.log_action(
            db, user_id=current_user.id, action="Complete Order Payment", target_table="orders", target_id=order_id, details=invoice.invoice_number
        )
    else:
        audit_log_repo.log_action(
            db, user_id=current_user.id, action="Partial Order Payment", target_table="orders", target_id=order_id, details=f"Paid {new_payments_sum:.2f}"
        )
        
    return created_payments

@router.get("/invoices/{invoice_id}/download-pdf")
def download_invoice_pdf(invoice_id: int, db: Session = Depends(get_db)):
    """
    Generate and return a professional, print-ready PDF invoice receipt.
    Includes item tables, subtotal lists, GST breakdowns, and restaurant settings.
    """
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice record not found.")
        
    order = invoice.order
    settings = settings_repo.get_settings(db)
    
    # Set up memory buffer for PDF bytes stream
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40
    )
    
    styles = getSampleStyleSheet()
    
    # Custom Styles
    title_style = ParagraphStyle(
        'InvoiceTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=20,
        textColor=colors.HexColor('#0F172A'), # Charcoal primary
        spaceAfter=5
    )
    
    meta_style = ParagraphStyle(
        'InvoiceMeta',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=colors.HexColor('#64748B'), # Slate
        spaceAfter=15
    )
    
    th_style = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        textColor=colors.white
    )
    
    tb_style = ParagraphStyle(
        'TableBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=colors.HexColor('#334155')
    )
    
    story = []
    
    # 1. Header Information
    story.append(Paragraph(settings.restaurant_name, title_style))
    story.append(Paragraph(f"{settings.address}<br/>Phone: {settings.phone} | Email: {settings.email}", meta_style))
    story.append(Paragraph(f"<b>GSTIN:</b> {settings.gst_number}", tb_style))
    story.append(Spacer(1, 15))
    
    # 2. Bill Meta
    bill_meta_text = (
        f"<b>Invoice Number:</b> {invoice.invoice_number}<br/>"
        f"<b>Order ID:</b> {order.order_id_str}<br/>"
        f"<b>Table:</b> {order.table_number or 'Takeaway'}<br/>"
        f"<b>Date:</b> {order.date} {order.time}<br/>"
        f"<b>Customer Name:</b> {order.customer_name or 'N/A'} ({order.customer_phone or 'N/A'})"
    )
    story.append(Paragraph(bill_meta_text, tb_style))
    story.append(Spacer(1, 20))
    
    # 3. Items Table
    table_data = [
        [
            Paragraph("Item", th_style),
            Paragraph("Qty", th_style),
            Paragraph("Rate (Rs.)", th_style),
            Paragraph("Discount (%)", th_style),
            Paragraph("GST (%)", th_style),
            Paragraph("Total (Rs.)", th_style)
        ]
    ]
    
    for item in order.items:
        raw_price = item.price * item.quantity
        discounted = raw_price * (1 - (item.discount / 100.0))
        total_with_tax = discounted * (1 + (item.gst / 100.0))
        
        table_data.append([
            Paragraph(item.food.name, tb_style),
            Paragraph(str(item.quantity), tb_style),
            Paragraph(f"{item.price:.2f}", tb_style),
            Paragraph(f"{item.discount}%", tb_style),
            Paragraph(f"{item.gst}%", tb_style),
            Paragraph(f"{total_with_tax:.2f}", tb_style)
        ])
        
    item_table = Table(table_data, colWidths=[200, 40, 70, 75, 50, 75])
    item_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0F172A')),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('BOTTOMPADDING', (0,0), (-1,0), 8),
        ('TOPPADDING', (0,0), (-1,0), 8),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
        ('TOPPADDING', (0,1), (-1,-1), 6),
        ('BOTTOMPADDING', (0,1), (-1,-1), 6),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.HexColor('#F8FAFC'), colors.white])
    ]))
    
    story.append(item_table)
    story.append(Spacer(1, 15))
    
    # 4. Summary Breakdown
    summary_data = [
        [Paragraph("Subtotal:", tb_style), Paragraph(f"Rs. {invoice.subtotal:.2f}", tb_style)],
        [Paragraph("Discount Deductions:", tb_style), Paragraph(f"- Rs. {invoice.discount:.2f}", tb_style)],
        [Paragraph("GST Taxes:", tb_style), Paragraph(f"Rs. {invoice.gst:.2f}", tb_style)],
        [Paragraph("Service Charge:", tb_style), Paragraph(f"Rs. {invoice.service_charge:.2f}", tb_style)],
        [Paragraph("Round Off:", tb_style), Paragraph(f"Rs. {invoice.round_off:.2f}", tb_style)],
        [Paragraph("<b>Grand Total:</b>", tb_style), Paragraph(f"<b>Rs. {invoice.grand_total:.2f}</b>", tb_style)]
    ]
    
    summary_table = Table(summary_data, colWidths=[380, 130])
    summary_table.setStyle(TableStyle([
        ('ALIGN', (0,0), (-1,-1), 'RIGHT'),
        ('RIGHTPADDING', (0,0), (-1,-1), 10),
        ('LINEABOVE', (0,-1), (-1,-1), 1, colors.HexColor('#0F172A')),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    
    story.append(summary_table)
    story.append(Spacer(1, 25))
    
    # 5. Footer / QR instructions
    story.append(Paragraph(f"<center><i>{settings.invoice_footer}</i></center>", meta_style))
    
    # Build Document
    doc.build(story)
    buffer.seek(0)
    
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"inline; filename=Invoice-{invoice.invoice_number}.pdf"}
    )
