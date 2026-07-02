import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Card, CardHeader, CardDescription, CardContent, Button, Dialog, Input, Select, Badge } from '../../components/ui';
import {
  RefreshCw, Users, Clock, FileText, ArrowRight, X, Plus
} from 'lucide-react';
import toast from 'react-hot-toast';

interface OrderItem {
  id: number;
  food: { name: string };
  quantity: number;
  price: number;
  status: string;
}

interface Order {
  id: number;
  order_id_str: string;
  table_number: string;
  customer_name: string;
  customer_phone: string;
  number_of_members: number;
  status: string;
  time: string;
  items: OrderItem[];
}

export default function RunningOrders() {
  const [selectedOrderForPay, setSelectedOrderForPay] = useState<Order | null>(null);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [paymentType, setPaymentType] = useState('UPI');
  const [txnId, setTxnId] = useState('');
  
  // Split bill states
  const [isSplit, setIsSplit] = useState(false);
  const [splitPayments, setSplitPayments] = useState<{ payment_type: string; amount: number; transaction_id: string }[]>([
    { payment_type: 'UPI', amount: 0, transaction_id: '' }
  ]);

  // 1. Fetch running orders
  const { data: orders, isLoading, refetch } = useQuery<Order[]>({
    queryKey: ['running-orders-board'],
    queryFn: async () => {
      const res = await api.get('/orders/active');
      return res.data;
    }
  });

  // 2. Fetch invoice details dynamically for checkout
  const [invoiceDetails, setInvoiceDetails] = useState<any>(null);
  const handleOpenCheckout = async (order: Order) => {
    try {
      const res = await api.get(`/billing/invoices/${order.id}`);
      setInvoiceDetails(res.data);
      setSelectedOrderForPay(order);
      setSplitPayments([{ payment_type: 'UPI', amount: res.data.grand_total, transaction_id: '' }]);
      setIsPayOpen(true);
    } catch (err) {
      toast.error('Failed to load invoice details');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, nextStatus: string) => {
    try {
      await api.put(`/orders/${orderId}`, { status: nextStatus });
      toast.success(`Order updated to ${nextStatus}`);
      refetch();
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  // Submit payment
  const handleVerifyAndPay = async () => {
    if (!selectedOrderForPay || !invoiceDetails) return;
    
    let paymentsPayload = [];
    if (isSplit) {
      const totalEntered = splitPayments.reduce((sum, p) => sum + p.amount, 0);
      if (Math.abs(totalEntered - invoiceDetails.grand_total) > 1) {
        toast.error(`Total split amount (Rs. ${totalEntered}) must match Grand Total (Rs. ${invoiceDetails.grand_total})`);
        return;
      }
      paymentsPayload = splitPayments.map(p => ({
        payment_type: p.payment_type,
        amount: p.amount,
        transaction_id: p.transaction_id || null
      }));
    } else {
      paymentsPayload = [{
        payment_type: paymentType,
        amount: invoiceDetails.grand_total,
        transaction_id: txnId || null
      }];
    }

    try {
      await api.post(`/billing/payments/${selectedOrderForPay.id}`, {
        payments: paymentsPayload
      });
      toast.success('Payment recorded successfully! Order Completed.');
      setIsPayOpen(false);
      setSelectedOrderForPay(null);
      setInvoiceDetails(null);
      setTxnId('');
      setIsSplit(false);
      refetch();
    } catch (err) {
      toast.error('Failed to settle payment.');
    }
  };

  const handleDownloadPdf = (invoiceId: number) => {
    if (!invoiceId) return;
    window.open(`http://localhost:8000/api/v1/billing/invoices/${invoiceId}/download-pdf`, '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">Running Orders Board</h1>
          <p className="text-slate-400 text-xs mt-1">Manage active tables and settle checkouts.</p>
        </div>
        <Button variant="secondary" onClick={() => refetch()} className="h-10">
          <RefreshCw size={14} className="mr-2" />
          Sync Board
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-slate-900/40 rounded-2xl animate-pulse border border-white/5" />
          ))}
        </div>
      ) : orders && orders.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {orders.map((order) => (
            <Card key={order.id} className="flex flex-col justify-between hover:border-white/10 transition-all">
              <CardHeader className="bg-slate-950/20 flex flex-row justify-between items-start pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-slate-200 text-base">{order.order_id_str}</span>
                    <Badge variant={
                      order.status === 'New' ? 'danger' :
                      order.status === 'Preparing' ? 'warning' :
                      order.status === 'Ready' ? 'success' :
                      'info'
                    }>
                      {order.status}
                    </Badge>
                  </div>
                  <CardDescription className="flex items-center gap-2 mt-1">
                    <Users size={12} /> Table {order.table_number || 'Takeaway'} | {order.number_of_members} Members
                  </CardDescription>
                </div>
                <span className="text-[10px] text-slate-500 font-semibold flex items-center">
                  <Clock size={10} className="mr-1" /> {order.time}
                </span>
              </CardHeader>
              
              <CardContent className="p-5 flex-1 space-y-3">
                {/* List of items inside order */}
                <div className="space-y-1">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Kitchen Ticket items</div>
                  <div className="space-y-1 max-h-[120px] overflow-y-auto pr-1">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between items-center text-xs text-slate-300">
                        <span className="truncate">{item.quantity}x {item.food.name}</span>
                        <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-medium">{item.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>

              {/* Action Footer */}
              <div className="p-4 border-t border-white/5 bg-slate-950/40 flex justify-end gap-2">
                {order.status === 'New' && (
                  <Button size="sm" variant="primary" onClick={() => handleUpdateOrderStatus(order.id, 'Accepted')}>
                    Accept Order
                  </Button>
                )}
                {order.status === 'Accepted' && (
                  <Button size="sm" variant="primary" onClick={() => handleUpdateOrderStatus(order.id, 'Preparing')}>
                    Prepare Order
                  </Button>
                )}
                {order.status === 'Preparing' && (
                  <div className="text-xs text-slate-400 italic flex items-center pr-2">
                    Preparing in Kitchen...
                  </div>
                )}
                {order.status === 'Ready' && (
                  <Button size="sm" variant="primary" onClick={() => handleUpdateOrderStatus(order.id, 'Served')}>
                    Mark Served
                  </Button>
                )}
                {(order.status === 'Served' || order.status === 'Preparing') && (
                  <Button size="sm" variant="outline" className="border-pink-500/30 text-pink-400" onClick={() => handleOpenCheckout(order)}>
                    Checkout Billing
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-slate-500 text-xs border border-white/5 rounded-2xl bg-slate-900/10">
          No running orders found. Create a new ticket to track kitchen workflow.
        </div>
      )}

      {/* Settle Checkout Modal Dialog */}
      <Dialog isOpen={isPayOpen} onClose={() => setIsPayOpen(false)} title={`Settle Bill: ${selectedOrderForPay?.order_id_str}`}>
        {invoiceDetails && selectedOrderForPay && (
          <div className="space-y-5">
            {/* Bill Details Summary */}
            <div className="p-4 bg-slate-950/40 border border-white/5 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Invoice Reference:</span>
                <span className="font-bold text-slate-200">{invoiceDetails.invoice_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Subtotal:</span>
                <span className="font-semibold text-slate-200">Rs. {invoiceDetails.subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">GST Taxes (5%):</span>
                <span className="font-semibold text-slate-200">Rs. {invoiceDetails.gst}</span>
              </div>
              <div className="flex justify-between border-t border-white/5 pt-2 text-sm font-black text-slate-100">
                <span>Grand Total:</span>
                <span className="text-pink-400 text-base">Rs. {invoiceDetails.grand_total}</span>
              </div>
            </div>

            {/* Split Bill Checkbox toggle */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="split-bill-chk"
                className="w-4 h-4 text-pink-600 border-white/10 rounded focus:ring-pink-500 bg-slate-900"
                checked={isSplit}
                onChange={(e) => setIsSplit(e.target.checked)}
              />
              <label htmlFor="split-bill-chk" className="text-xs text-slate-300 font-bold cursor-pointer">
                Split payment across multiple modes
              </label>
            </div>

            {/* Payment Fields */}
            {!isSplit ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Payment Mode</label>
                  <Select value={paymentType} onChange={(e) => setPaymentType(e.target.value)}>
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="Debit Card">Debit Card</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Transaction ID (Optional)</label>
                  <Input placeholder="e.g. TXN98765" value={txnId} onChange={(e) => setTxnId(e.target.value)} />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Payments Splits</div>
                {splitPayments.map((p, index) => (
                  <div key={index} className="grid grid-cols-3 gap-2 items-center">
                    <Select
                      value={p.payment_type}
                      onChange={(e) => {
                        const next = [...splitPayments];
                        next[index].payment_type = e.target.value;
                        setSplitPayments(next);
                      }}
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Credit Card">Credit Card</option>
                      <option value="Debit Card">Debit Card</option>
                    </Select>
                    <Input
                      type="number"
                      placeholder="Amount (Rs.)"
                      value={p.amount || ''}
                      onChange={(e) => {
                        const next = [...splitPayments];
                        next[index].amount = Number(e.target.value);
                        setSplitPayments(next);
                      }}
                    />
                    <div className="flex gap-1">
                      <Input
                        placeholder="Txn ID"
                        value={p.transaction_id}
                        onChange={(e) => {
                          const next = [...splitPayments];
                          next[index].transaction_id = e.target.value;
                          setSplitPayments(next);
                        }}
                      />
                      {splitPayments.length > 1 && (
                        <button
                          onClick={() => setSplitPayments(splitPayments.filter((_, idx) => idx !== index))}
                          className="p-2 text-slate-500 hover:text-red-400 hover:bg-slate-900 rounded-lg"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setSplitPayments([...splitPayments, { payment_type: 'Cash', amount: 0, transaction_id: '' }])}
                  className="text-xs h-8 py-0 px-2"
                >
                  <Plus size={11} className="mr-1" /> Add split mode
                </Button>
              </div>
            )}

            {/* Dialog Action Buttons */}
            <div className="flex gap-2 justify-end border-t border-white/5 pt-4">
              <Button variant="secondary" onClick={() => handleDownloadPdf(invoiceDetails.id)}>
                <FileText size={14} className="mr-2 text-pink-400" />
                View PDF Receipt
              </Button>
              <Button variant="primary" onClick={handleVerifyAndPay}>
                Settle Payment
                <ArrowRight size={14} className="ml-2" />
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
