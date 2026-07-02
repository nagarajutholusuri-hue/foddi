import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Card, CardHeader, CardDescription, CardContent, Button, Badge } from '../../components/ui';
import {
  RefreshCw, Clock, Flame, AlertCircle, ChefHat, BellRing
} from 'lucide-react';
import toast from 'react-hot-toast';

interface OrderItem {
  id: number;
  food: {
    id: number;
    name: string;
    preparation_time: number;
    is_veg: boolean;
  };
  quantity: number;
  status: string; // New, Preparing, Ready, Served
  special_instructions: string;
}

interface Order {
  id: number;
  order_id_str: string;
  table_number: string;
  status: string;
  time: string;
  special_notes: string;
  items: OrderItem[];
}

export default function KitchenQueue() {
  const [cookingTimers, setCookingTimers] = useState<Record<number, number>>({});

  // 1. Fetch running tickets
  const { data: tickets, isLoading, refetch } = useQuery<Order[]>({
    queryKey: ['kitchen-tickets'],
    queryFn: async () => {
      const res = await api.get('/orders/active');
      return res.data;
    },
    refetchInterval: 10000 // auto poll every 10 seconds for real-time live tickets!
  });

  // Sound chime helper for new tickets
  useEffect(() => {
    if (tickets && tickets.some(t => t.items.some(i => i.status === 'New'))) {
      const audio = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA==');
      audio.play().catch(() => {}); // prevent browser autoplay permission error block
    }
  }, [tickets]);

  // Countdown timer clock ticks for preparing items
  useEffect(() => {
    const interval = setInterval(() => {
      setCookingTimers((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((key) => {
          const numKey = Number(key);
          if (next[numKey] > 0) {
            next[numKey] -= 1;
          }
        });
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleUpdateItemStatus = async (orderId: number, itemId: number, nextStatus: string, prepTime: number) => {
    try {
      await api.put(`/orders/${orderId}/items/${itemId}/status`, { status: nextStatus });
      toast.success(`Item status set to ${nextStatus}`);
      
      if (nextStatus === 'Preparing') {
        // Set initial countdown duration in seconds
        setCookingTimers(prev => ({
          ...prev,
          [itemId]: prepTime * 60
        }));
      }
      refetch();
    } catch (err) {
      toast.error('Failed to update line status');
    }
  };

  const formatTimer = (seconds: number) => {
    if (!seconds || seconds <= 0) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Group tickets into active preparations vs. ready
  const activePrepTickets = tickets?.filter(t => t.items.some(i => i.status === 'New' || i.status === 'Preparing')) || [];
  const readyTickets = tickets?.filter(t => t.items.some(i => i.status === 'Ready')) || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            <ChefHat className="text-pink-400" />
            Kitchen Display System (KDS)
          </h1>
          <p className="text-slate-400 text-xs mt-1">Live order tickets preparation tracking and countdown timers.</p>
        </div>
        <Button variant="secondary" onClick={() => refetch()} className="h-10">
          <RefreshCw size={14} className="mr-2" />
          Sync Queue
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-slate-900/40 rounded-2xl animate-pulse border border-white/5" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Active Prep Column */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center">
              <Flame className="text-pink-500 mr-2" size={14} />
              Preparation Queue ({activePrepTickets.length} tickets)
            </h2>

            {activePrepTickets.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs border border-white/5 rounded-2xl bg-slate-900/10">
                No active kitchen cooking tickets.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activePrepTickets.map((ticket) => (
                  <Card key={ticket.id} className="border-white/5 hover:border-pink-500/20 transition-all flex flex-col justify-between">
                    <CardHeader className="bg-slate-950/40 p-4 pb-3 flex flex-row justify-between items-center border-b border-white/5">
                      <div>
                        <span className="font-black text-slate-200 text-sm">{ticket.order_id_str}</span>
                        <CardDescription className="text-[10px] text-pink-400 font-bold">
                          Table {ticket.table_number || 'Takeaway'}
                        </CardDescription>
                      </div>
                      <span className="text-[10px] text-slate-500 flex items-center font-bold">
                        <Clock size={10} className="mr-1" /> {ticket.time}
                      </span>
                    </CardHeader>
                    
                    <CardContent className="p-4 space-y-3 flex-1">
                      {ticket.special_notes && (
                        <div className="p-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg text-[10px] flex items-center gap-1.5 font-semibold">
                          <AlertCircle size={12} />
                          Notes: {ticket.special_notes}
                        </div>
                      )}

                      <div className="space-y-2">
                        {ticket.items.filter(i => i.status === 'New' || i.status === 'Preparing').map((item) => {
                          const secondsLeft = cookingTimers[item.id] || 0;
                          const hasInstructions = !!item.special_instructions;

                          return (
                            <div key={item.id} className="p-2.5 bg-slate-950/20 rounded-xl border border-white/5 space-y-1.5">
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-bold text-slate-200">{item.quantity}x {item.food.name}</span>
                                <Badge variant={item.status === 'Preparing' ? 'warning' : 'default'}>
                                  {item.status}
                                </Badge>
                              </div>

                              {hasInstructions && (
                                <div className="text-[10px] text-pink-400 font-bold bg-pink-500/5 px-2 py-0.5 rounded border border-pink-500/10">
                                  Instructions: {item.special_instructions}
                                </div>
                              )}

                              <div className="flex justify-between items-center pt-1 border-t border-white/5 mt-1">
                                {item.status === 'Preparing' ? (
                                  <div className="text-[10px] text-slate-400 flex items-center">
                                    <Clock size={10} className="mr-1 text-pink-400" />
                                    Timer: <span className="font-black text-slate-200 ml-1">{formatTimer(secondsLeft)}</span>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-500">
                                    Time set: {item.food.preparation_time}m
                                  </span>
                                )}

                                <div className="flex gap-1.5">
                                  {item.status === 'New' ? (
                                    <Button
                                      size="sm"
                                      variant="primary"
                                      onClick={() => handleUpdateItemStatus(ticket.id, item.id, 'Preparing', item.food.preparation_time)}
                                      className="h-7 text-[10px] py-0 px-2"
                                    >
                                      Start Cook
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() => handleUpdateItemStatus(ticket.id, item.id, 'Ready', 0)}
                                      className="h-7 text-[10px] py-0 px-2 hover:bg-emerald-600/20 hover:text-emerald-400 hover:border-emerald-500/30"
                                    >
                                      Mark Ready
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Ready to serve Column */}
          <div className="space-y-4">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center">
              <BellRing className="text-emerald-400 mr-2" size={14} />
              Ready & Served Queue
            </h2>

            {readyTickets.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs border border-white/5 rounded-2xl bg-slate-900/10">
                No orders ready for pick up.
              </div>
            ) : (
              readyTickets.map((ticket) => (
                <Card key={ticket.id} className="border-emerald-500/20 bg-emerald-950/5">
                  <CardHeader className="p-4 pb-3 flex justify-between flex-row items-center border-b border-emerald-500/10">
                    <div>
                      <span className="font-bold text-xs text-slate-200">{ticket.order_id_str}</span>
                      <div className="text-[10px] text-emerald-400 font-bold">
                        Table {ticket.table_number || 'Takeaway'}
                      </div>
                    </div>
                    <Badge variant="success">READY</Badge>
                  </CardHeader>
                  <CardContent className="p-4 space-y-2 text-xs">
                    <div className="space-y-1">
                      {ticket.items.filter(i => i.status === 'Ready').map(item => (
                        <div key={item.id} className="flex justify-between items-center text-slate-300">
                          <span>{item.quantity}x {item.food.name}</span>
                          <span className="text-[9px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded font-black">
                            Ready for pick up
                          </span>
                        </div>
                      ))}
                    </div>
                    
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full mt-2 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                      onClick={async () => {
                        // Mark whole order as served
                        try {
                          await api.put('/orders/' + ticket.id, { status: 'Served' });
                          toast.success('Ticket marked as Served');
                          refetch();
                        } catch (err) {
                          toast.error('Failed to update ticket status');
                        }
                      }}
                    >
                      Collect & Mark Served
                    </Button>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
