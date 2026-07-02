import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { useCartStore } from '../../store/cartStore';
import { Button, Card, CardContent, Input, Select } from '../../components/ui';
import {
  Search, Mic, MicOff, Plus, Minus, Trash2, Utensils, ShoppingBag, Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

interface FoodItem {
  id: number;
  name: string;
  price: number;
  gst: number;
  discount: number;
  is_veg: boolean;
  spicy_level: number;
  preparation_time: number;
  description?: string;
}

export default function OrderEntry() {
  const navigate = useNavigate();
  const cart = useCartStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  
  // Voice recognition states
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);

  // 1. Fetch Categories
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get('/menu/categories');
      return res.data;
    }
  });

  // 2. Fetch Foods
  const { data: foods, isLoading: foodsLoading } = useQuery<FoodItem[]>({
    queryKey: ['foods', selectedCategory, searchQuery],
    queryFn: async () => {
      let url = '/menu/foods?available_only=true';
      if (selectedCategory) url += `&category_id=${selectedCategory}`;
      if (searchQuery) url += `&search=${searchQuery}`;
      const res = await api.get(url);
      return res.data;
    }
  });

  // 3. Fetch AI Combos suggestion based on items in cart
  const cartFoodIds = cart.items.map(i => i.food.id);
  const { data: aiCombos } = useQuery({
    queryKey: ['ai-combos', cartFoodIds],
    queryFn: async () => {
      if (cartFoodIds.length === 0) return [];
      const params = cartFoodIds.map(id => `food_ids=${id}`).join('&');
      const res = await api.get(`/reports/ai/combos?${params}`);
      return res.data;
    },
    enabled: cartFoodIds.length > 0
  });

  // Web Speech API initialization
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-IN';

      rec.onstart = () => setIsListening(true);
      rec.onend = () => setIsListening(false);
      rec.onerror = () => setIsListening(false);
      
      rec.onresult = async (event: any) => {
        const transcript = event.results[0][0].transcript;
        toast.success(`Speech Captured: "${transcript}"`);
        
        try {
          const res = await api.post('/orders/voice-parse', { text: transcript });
          const parsed = res.data;
          
          if (parsed.table_number) {
            cart.setTableNumber(parsed.table_number);
            toast(`Table Set to: ${parsed.table_number}`, { icon: '🍽️' });
          }
          
          if (parsed.items && parsed.items.length > 0) {
            parsed.items.forEach((item: any) => {
              const matchedFood = foods?.find(f => f.id === item.food_id);
              if (matchedFood) {
                cart.addItem(matchedFood, item.quantity, item.special_instructions || '');
                toast.success(`Added ${item.quantity}x ${matchedFood.name} from voice command`);
              }
            });
          } else {
            toast.error('No matching food items recognized from speech.');
          }
        } catch (err) {
          toast.error('Failed to parse speech command');
        }
      };

      setRecognition(rec);
    }
  }, [foods]);

  const handleVoiceTrigger = () => {
    if (!recognition) {
      toast.error('Speech Recognition not supported in this browser. Please use Google Chrome.');
      return;
    }
    if (isListening) {
      recognition.stop();
    } else {
      recognition.start();
    }
  };

  const handlePlaceOrder = async (orderStatus: 'New' | 'Preparing') => {
    if (cart.items.length === 0) {
      toast.error('Cart is empty. Please select food items.');
      return;
    }
    
    const payload = {
      table_number: cart.tableNumber || 'Takeaway',
      customer_name: cart.customerName || 'Walk-in Guest',
      customer_phone: cart.customerPhone || '',
      number_of_members: cart.numberOfMembers,
      special_notes: cart.specialNotes,
      items: cart.items.map(i => ({
        food_id: i.food.id,
        quantity: i.quantity,
        special_instructions: i.specialInstructions
      }))
    };

    try {
      const res = await api.post('/orders', payload);
      const orderId = res.data.id;
      
      if (orderStatus === 'Preparing') {
        // transition status
        await api.put(`/orders/${orderId}`, { status: 'Preparing' });
        toast.success(`Order ${res.data.order_id_str} sent directly to Kitchen!`);
      } else {
        toast.success(`Order ${res.data.order_id_str} saved as Draft!`);
      }
      
      cart.clearCart();
      navigate('/running');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to place order.');
    }
  };

  // Add Item to cart and show quick add-on toast
  const handleAddItemToCart = (item: FoodItem) => {
    cart.addItem(item);
    toast.success(`${item.name} added to cart`, { duration: 1500 });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start h-[calc(100vh-140px)]">
      {/* Left 3 Columns: Grid Selector */}
      <div className="xl:col-span-3 space-y-4 flex flex-col h-full overflow-hidden">
        {/* Search and Voice Trigger Headers */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <Input
              className="pl-12"
              placeholder="Search food by name, code or spice..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button
            variant={isListening ? 'danger' : 'secondary'}
            onClick={handleVoiceTrigger}
            className="shrink-0 flex items-center justify-center h-11"
          >
            {isListening ? (
              <>
                <MicOff size={16} className="mr-2 animate-bounce" />
                Listening...
              </>
            ) : (
              <>
                <Mic size={16} className="mr-2 text-pink-400" />
                Speech Order
              </>
            )}
          </Button>
        </div>

        {/* Categories Horizontal Carousel */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 shrink-0">
          <Button
            variant={selectedCategory === null ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setSelectedCategory(null)}
            className="rounded-full shrink-0"
          >
            All Items
          </Button>
          {categories?.map((cat: any) => (
            <Button
              key={cat.id}
              variant={selectedCategory === cat.id ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSelectedCategory(cat.id)}
              className="rounded-full shrink-0"
            >
              {cat.name}
            </Button>
          ))}
        </div>

        {/* Foods Grid Container */}
        <div className="flex-1 overflow-y-auto pr-1">
          {foodsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-44 bg-slate-900/40 rounded-2xl animate-pulse border border-white/5" />
              ))}
            </div>
          ) : foods && foods.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {foods.map((food) => (
                <Card key={food.id} className="group relative flex flex-col justify-between hover:border-pink-500/30 transition-all duration-300">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-1.5">
                        <span className={`inline-block w-2.5 h-2.5 border rounded-sm shrink-0 ${
                          food.is_veg ? 'bg-emerald-500 border-emerald-600' : 'bg-red-500 border-red-600'
                        }`} />
                        <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                          Prep: {food.preparation_time}m
                        </span>
                      </div>
                      {food.discount > 0 && (
                        <span className="bg-pink-500/10 text-pink-400 font-bold px-2 py-0.5 rounded text-[10px]">
                          -{food.discount}% Off
                        </span>
                      )}
                    </div>
                    
                    <div>
                      <h4 className="font-bold text-slate-200 group-hover:text-pink-400 transition-colors text-sm line-clamp-1">{food.name}</h4>
                      <p className="text-[11px] text-slate-400 line-clamp-2 mt-1 min-h-[32px]">{food.description || 'No description provided.'}</p>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      <div className="text-sm font-black text-slate-100">
                        Rs. {food.price.toFixed(2)}
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleAddItemToCart(food)}
                        className="rounded-lg h-8 px-2.5 text-xs hover:border-pink-500/40 flex items-center"
                      >
                        <Plus size={12} className="mr-1" />
                        Add item
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500 text-xs">
              No matching food items found. Check search terms or filters.
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Checkout Drawer */}
      <Card className="xl:col-span-1 h-full flex flex-col justify-between border-l border-white/10 shadow-lg">
        {/* Cart Header */}
        <div className="p-4 border-b border-white/5 bg-slate-950/20">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-slate-200 flex items-center">
              <ShoppingBag className="mr-2 text-pink-400" size={16} />
              Active Cart ({cart.items.reduce((sum, i) => sum + i.quantity, 0)})
            </h3>
            <button className="text-[10px] text-slate-500 hover:text-red-400 underline font-semibold uppercase" onClick={cart.clearCart}>
              Clear
            </button>
          </div>
          
          {/* Order Meta details inputs */}
          <div className="grid grid-cols-2 gap-2 mt-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400">Table Number</label>
              <Select value={cart.tableNumber} onChange={(e) => cart.setTableNumber(e.target.value)}>
                <option value="">Takeaway</option>
                {[...Array(15)].map((_, i) => (
                  <option key={i+1} value={String(i+1)}>Table {i+1}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400">Members count</label>
              <Input
                type="number"
                min={1}
                value={cart.numberOfMembers}
                onChange={(e) => cart.setNumberOfMembers(Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        {/* Selected Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs py-12">
              <Utensils className="mb-2 text-slate-600 animate-pulse" size={24} />
              Cart is currently empty.
            </div>
          ) : (
            cart.items.map((item) => (
              <div key={item.food.id} className="p-3 bg-slate-950/30 rounded-xl border border-white/5 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-bold text-xs text-slate-200 line-clamp-1">{item.food.name}</span>
                    <span className="text-[10px] text-pink-400/80 font-black">Rs. {item.food.price.toFixed(2)}</span>
                  </div>
                  <button onClick={() => cart.removeItem(item.food.id)} className="text-slate-500 hover:text-red-400">
                    <Trash2 size={13} />
                  </button>
                </div>
                
                {/* Quantity Controls & instructions link */}
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-1">
                    <button
                      className="p-1 rounded bg-slate-800 text-slate-400 hover:bg-slate-700"
                      onClick={() => cart.updateQuantity(item.food.id, item.quantity - 1)}
                    >
                      <Minus size={11} />
                    </button>
                    <span className="text-xs font-black text-slate-200 px-2">{item.quantity}</span>
                    <button
                      className="p-1 rounded bg-slate-800 text-slate-400 hover:bg-slate-700"
                      onClick={() => cart.updateQuantity(item.food.id, item.quantity + 1)}
                    >
                      <Plus size={11} />
                    </button>
                  </div>
                  
                  <Input
                    className="h-7 text-[10px] py-0 px-2 max-w-[120px]"
                    placeholder="Instructions..."
                    value={item.specialInstructions}
                    onChange={(e) => cart.updateInstructions(item.food.id, e.target.value)}
                  />
                </div>
              </div>
            ))
          )}

          {/* AI Combo Suggestions */}
          {aiCombos && aiCombos.length > 0 && (
            <div className="mt-4 p-3 bg-violet-950/20 rounded-xl border border-violet-500/20 space-y-2">
              <div className="flex items-center gap-1.5 text-violet-400 text-xs font-bold">
                <Sparkles size={14} />
                AI Smart Suggestion
              </div>
              {aiCombos.map((combo: any, i: number) => (
                <div key={i} className="text-[10px] text-slate-300">
                  <p className="font-bold text-violet-300">{combo.title}</p>
                  <p className="text-slate-400 leading-tight mt-0.5">{combo.reason}</p>
                  {combo.addon_food_id && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 mt-1.5 text-[9px] border-violet-500/40 text-violet-400 hover:bg-violet-500/10 px-2 py-0"
                      onClick={async () => {
                        const res = await api.get(`/menu/foods`);
                        const matched = res.data.find((f: any) => f.id === combo.addon_food_id);
                        if (matched) {
                          cart.addItem(matched);
                          toast.success(`Added Combo Item: ${matched.name}`);
                        }
                      }}
                    >
                      Add Package Item
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Calculations and Actions Footer */}
        <div className="p-4 border-t border-white/5 bg-slate-950/40 space-y-3">
          <div className="space-y-1.5 text-xs text-slate-400">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="font-bold text-slate-200">Rs. {cart.billing.subtotal.toFixed(2)}</span>
            </div>
            {cart.billing.discount > 0 && (
              <div className="flex justify-between text-pink-400">
                <span>Discounts:</span>
                <span>- Rs. {cart.billing.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>GST Taxes (5%):</span>
              <span className="font-bold text-slate-200">Rs. {cart.billing.gst.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Service Charge (5%):</span>
              <span className="font-bold text-slate-200">Rs. {cart.billing.serviceCharge.toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-t border-white/5 pt-1.5 text-sm">
              <span className="font-bold text-slate-200">Grand Total:</span>
              <span className="font-black text-pink-400 text-base">Rs. {cart.billing.grandTotal.toFixed(2)}</span>
            </div>
          </div>

          {/* Checkout Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => handlePlaceOrder('New')}
              className="h-11 text-xs"
              disabled={cart.items.length === 0}
            >
              Save Draft
            </Button>
            <Button
              variant="primary"
              onClick={() => handlePlaceOrder('Preparing')}
              className="h-11 text-xs"
              disabled={cart.items.length === 0}
            >
              Send to Kitchen
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
