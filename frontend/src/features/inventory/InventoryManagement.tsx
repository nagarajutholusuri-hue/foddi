import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Button, Dialog, Input, Select, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui';
import {
  RefreshCw, AlertTriangle, Truck, ShoppingCart, Calendar, Mail, Phone
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function InventoryManagement() {
  const [isPurchaseOpen, setIsPurchaseOpen] = useState(false);
  const [isSupplierOpen, setIsSupplierOpen] = useState(false);
  const [isIngredientOpen, setIsIngredientOpen] = useState(false);

  // Form states - restock purchase
  const [purchaseIngId, setPurchaseIngId] = useState('');
  const [purchaseSupId, setPurchaseSupId] = useState('');
  const [purchaseQty, setPurchaseQty] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');

  // Form states - supplier
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supAddress, setSupAddress] = useState('');

  // Form states - ingredient
  const [ingName, setIngName] = useState('');
  const [ingQty, setIngQty] = useState('0');
  const [ingUnit, setIngUnit] = useState('kg');
  const [ingMinLimit, setIngMinLimit] = useState('10');

  // 1. Fetch inventory list
  const { data: inventory, refetch: refetchInventory, isLoading: ingLoading } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: async () => {
      const res = await api.get('/inventory');
      return res.data;
    }
  });

  // 2. Fetch suppliers
  const { data: suppliers, refetch: refetchSuppliers } = useQuery({
    queryKey: ['suppliers-list'],
    queryFn: async () => {
      const res = await api.get('/inventory/suppliers');
      return res.data;
    }
  });

  // 3. Fetch purchase logs
  const { data: purchases, refetch: refetchPurchases, isLoading: logsLoading } = useQuery({
    queryKey: ['purchases-logs'],
    queryFn: async () => {
      const res = await api.get('/inventory/purchases');
      return res.data;
    }
  });

  const handleCreateIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingName || !ingUnit) return;
    try {
      await api.post('/inventory', {
        name: ingName,
        stock_quantity: Number(ingQty),
        unit: ingUnit,
        min_stock_threshold: Number(ingMinLimit)
      });
      toast.success('Raw ingredient created successfully');
      setIsIngredientOpen(false);
      setIngName('');
      refetchInventory();
    } catch (err) {
      toast.error('Failed to create ingredient');
    }
  };

  const handleRegisterSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName) return;
    try {
      await api.post('/inventory/suppliers', {
        name: supName,
        phone: supPhone,
        email: supEmail,
        address: supAddress
      });
      toast.success('Supplier profile registered successfully');
      setIsSupplierOpen(false);
      setSupName('');
      setSupPhone('');
      setSupEmail('');
      setSupAddress('');
      refetchSuppliers();
    } catch (err) {
      toast.error('Failed to create supplier profile');
    }
  };

  const handleRestockPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseIngId || !purchaseQty || !purchaseCost) {
      toast.error('Please enter ingredient name, quantity, and cost price');
      return;
    }
    try {
      await api.post('/inventory/purchase', {
        inventory_id: Number(purchaseIngId),
        supplier_id: purchaseSupId ? Number(purchaseSupId) : null,
        quantity: Number(purchaseQty),
        cost_price: Number(purchaseCost)
      });
      toast.success('Purchase logged! Stock levels updated.');
      setIsPurchaseOpen(false);
      setPurchaseIngId('');
      setPurchaseSupId('');
      setPurchaseQty('');
      setPurchaseCost('');
      refetchInventory();
      refetchPurchases();
    } catch (err) {
      toast.error('Failed to register restocking log.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">Inventory Stock Control</h1>
          <p className="text-slate-400 text-xs mt-1">Manage ingredient levels, vendor catalogs, and purchase transactions.</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Button variant="secondary" onClick={() => { refetchInventory(); refetchSuppliers(); refetchPurchases(); }} className="h-10">
            <RefreshCw size={14} className="mr-2" />
            Reload Data
          </Button>
          <Button variant="outline" className="border-pink-500/30 text-pink-400" onClick={() => setIsIngredientOpen(true)}>
            Add Ingredient
          </Button>
          <Button variant="primary" onClick={() => setIsPurchaseOpen(true)}>
            <ShoppingCart size={14} className="mr-2" />
            Restock Entry
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Ingredients List */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Ingredients Catalog</CardTitle>
            <CardDescription>Real-time list of raw material weights and metrics.</CardDescription>
          </CardHeader>
          <CardContent>
            {ingLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-slate-900/40 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : inventory && inventory.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ingredient</TableHead>
                    <TableHead>Current Stock</TableHead>
                    <TableHead>Safety Limit</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventory.map((item: any) => {
                    const isLow = item.stock_quantity <= item.min_stock_threshold;
                    return (
                      <TableRow key={item.id} className={isLow ? 'bg-amber-500/5 hover:bg-amber-500/10' : ''}>
                        <TableCell>
                          <div className="font-bold text-slate-200">{item.name}</div>
                          <div className="text-[10px] text-slate-500">Updated: {new Date(item.last_updated).toLocaleTimeString()}</div>
                        </TableCell>
                        <TableCell className="font-black text-slate-100">
                          {item.stock_quantity.toFixed(2)} {item.unit}
                        </TableCell>
                        <TableCell className="text-slate-400">
                          {item.min_stock_threshold} {item.unit}
                        </TableCell>
                        <TableCell>
                          {isLow ? (
                            <Badge variant="warning" className="flex items-center gap-1 w-fit animate-pulse border-amber-500/30">
                              <AlertTriangle size={10} />
                              Low stock alarm
                            </Badge>
                          ) : (
                            <Badge variant="success" className="w-fit">Normal</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12 text-slate-500 text-xs">
                No items found in stock records.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right column: Suppliers & Purchases Logs */}
        <div className="space-y-6">
          {/* Supplier quick catalog */}
          <Card>
            <CardHeader className="flex flex-row justify-between items-center pb-4">
              <div>
                <CardTitle>Suppliers & Vendors</CardTitle>
                <CardDescription>Authorized vendor contact details.</CardDescription>
              </div>
              <Button size="sm" variant="outline" className="h-7 text-[10px] px-2 py-0 border-pink-500/20 text-pink-400" onClick={() => setIsSupplierOpen(true)}>
                Add Vendor
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
              {suppliers && suppliers.length > 0 ? (
                suppliers.map((s: any) => (
                  <div key={s.id} className="p-3 bg-slate-950/30 rounded-xl border border-white/5 space-y-1">
                    <div className="font-bold text-xs text-slate-200 flex items-center gap-1">
                      <Truck size={12} className="text-pink-400" />
                      {s.name}
                    </div>
                    {s.phone && <div className="text-[10px] text-slate-400 flex items-center gap-1"><Phone size={10} /> {s.phone}</div>}
                    {s.email && <div className="text-[10px] text-slate-400 flex items-center gap-1"><Mail size={10} /> {s.email}</div>}
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-slate-500 text-[10px]">
                  No vendor records found.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Restocking Purchases logs */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Restock Logs</CardTitle>
              <CardDescription>Ingredient purchase logs.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
              {logsLoading ? (
                <div className="h-20 bg-slate-900/40 rounded-xl animate-pulse" />
              ) : purchases && purchases.length > 0 ? (
                purchases.map((p: any) => (
                  <div key={p.id} className="p-3 bg-slate-950/30 rounded-xl border border-white/5 space-y-1 text-xs">
                    <div className="flex justify-between items-center font-bold text-slate-200">
                      <span>{p.inventory?.name}</span>
                      <span className="text-pink-400">+{p.quantity} {p.inventory?.unit}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Vendor: {p.supplier?.name || 'Cash Purchases'}</span>
                      <span>Rs. {p.cost_price}</span>
                    </div>
                    <div className="text-[9px] text-slate-500 flex items-center pt-1 border-t border-white/5">
                      <Calendar size={8} className="mr-1" />
                      {new Date(p.purchase_date).toLocaleDateString()} {new Date(p.purchase_date).toLocaleTimeString()}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-slate-500 text-[10px]">
                  No restock records found.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Ingredient Create Dialog */}
      <Dialog isOpen={isIngredientOpen} onClose={() => setIsIngredientOpen(false)} title="Register New Raw Material">
        <form onSubmit={handleCreateIngredient} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Ingredient Name *</label>
            <Input placeholder="e.g. Basmati Rice" value={ingName} onChange={(e) => setIngName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Opening Stock Qty</label>
              <Input type="number" step="0.1" value={ingQty} onChange={(e) => setIngQty(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Unit *</label>
              <Select value={ingUnit} onChange={(e) => setIngUnit(e.target.value)}>
                <option value="kg">kg</option>
                <option value="ltr">ltr</option>
                <option value="pcs">pcs</option>
                <option value="pack">pack</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Min Alert Limit</label>
              <Input type="number" step="0.1" value={ingMinLimit} onChange={(e) => setIngMinLimit(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2 justify-end border-t border-white/5 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsIngredientOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Ingredient</Button>
          </div>
        </form>
      </Dialog>

      {/* Supplier Register Dialog */}
      <Dialog isOpen={isSupplierOpen} onClose={() => setIsSupplierOpen(false)} title="Register Vendor/Supplier profile">
        <form onSubmit={handleRegisterSupplier} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Supplier / Company Name *</label>
            <Input placeholder="e.g. Fresh Veggies Farm Co." value={supName} onChange={(e) => setSupName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Phone Contact</label>
              <Input placeholder="e.g. +91 987654" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Email Address</label>
              <Input placeholder="e.g. vendor@gmail.com" type="email" value={supEmail} onChange={(e) => setSupEmail(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase">Warehouse Address</label>
            <Input placeholder="e.g. Sector-3, Wholesale Market" value={supAddress} onChange={(e) => setSupAddress(e.target.value)} />
          </div>
          <div className="flex gap-2 justify-end border-t border-white/5 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsSupplierOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Register Supplier</Button>
          </div>
        </form>
      </Dialog>

      {/* Restock Purchase Dialog */}
      <Dialog isOpen={isPurchaseOpen} onClose={() => setIsPurchaseOpen(false)} title="Log Restock Purchase Intake">
        <form onSubmit={handleRestockPurchase} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Select Material *</label>
              <Select value={purchaseIngId} onChange={(e) => setPurchaseIngId(e.target.value)} required>
                <option value="">Choose item...</option>
                {inventory?.map((i: any) => (
                  <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Supplier Vendor (Optional)</label>
              <Select value={purchaseSupId} onChange={(e) => setPurchaseSupId(e.target.value)}>
                <option value="">Cash Purchase (No Vendor)</option>
                {suppliers?.map((s: any) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Delivered Quantity *</label>
              <Input type="number" step="0.01" placeholder="e.g. 10" value={purchaseQty} onChange={(e) => setPurchaseQty(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Total Bill Cost (Rs.) *</label>
              <Input type="number" placeholder="e.g. 500" value={purchaseCost} onChange={(e) => setPurchaseCost(e.target.value)} required />
            </div>
          </div>

          <div className="flex gap-2 justify-end border-t border-white/5 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsPurchaseOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Confirm Restock</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
