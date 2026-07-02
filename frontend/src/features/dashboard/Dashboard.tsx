import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Button } from '../../components/ui';
import {
  TrendingUp, ShoppingBag, Loader, CheckCircle, AlertTriangle, IndianRupee, Play, UtensilsCrossed, RefreshCw
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Link, useNavigate } from 'react-router-dom';

interface DashboardStats {
  today_sales: number;
  today_orders: number;
  running_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  customers_today: number;
  inventory_alerts: number;
  revenue: number;
}

export default function Dashboard() {
  const navigate = useNavigate();

  // 1. Fetch KPI Statistics
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const res = await api.get('/reports/dashboard-stats');
      return res.data;
    }
  });

  // 2. Fetch Chart Data
  const { data: chartData, isLoading: chartLoading, refetch: refetchChart } = useQuery({
    queryKey: ['sales-chart'],
    queryFn: async () => {
      const res = await api.get('/reports/sales-chart?days=7');
      return res.data;
    }
  });

  // 3. Fetch Recent Running Orders
  const { data: runningOrders, isLoading: ordersLoading, refetch: refetchOrders } = useQuery({
    queryKey: ['running-orders-recent'],
    queryFn: async () => {
      const res = await api.get('/orders/active');
      return res.data.slice(0, 5); // display only top 5 recent
    }
  });

  const handleRefreshAll = () => {
    refetchStats();
    refetchChart();
    refetchOrders();
  };

  const kpis = [
    {
      title: "Today's Sales",
      value: stats ? `Rs. ${stats.today_sales.toLocaleString('en-IN')}` : 'Rs. 0',
      description: "Sum of completed invoices",
      icon: <IndianRupee size={20} className="text-pink-400" />,
      bg: "from-pink-500/10 to-transparent",
      border: "border-pink-500/10"
    },
    {
      title: "Running Orders",
      value: stats ? stats.running_orders : '0',
      description: "Active tables being served",
      icon: <Loader size={20} className="text-violet-400 animate-spin" />,
      bg: "from-violet-500/10 to-transparent",
      border: "border-violet-500/10"
    },
    {
      title: "Completed Orders",
      value: stats ? stats.completed_orders : '0',
      description: "Settled checkouts today",
      icon: <CheckCircle size={20} className="text-emerald-400" />,
      bg: "from-emerald-500/10 to-transparent",
      border: "border-emerald-500/10"
    },
    {
      title: "Stock Warnings",
      value: stats ? stats.inventory_alerts : '0',
      description: "Ingredients below threshold",
      icon: <AlertTriangle size={20} className="text-amber-400" />,
      bg: stats && stats.inventory_alerts > 0 ? "from-amber-500/20 to-transparent animate-pulse" : "from-amber-500/10 to-transparent",
      border: "border-amber-500/15"
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">Main Dashboard</h1>
          <p className="text-slate-400 text-xs mt-1">Real-time restaurant operational and financial metrics.</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Button variant="secondary" size="sm" onClick={handleRefreshAll} className="h-10">
            <RefreshCw size={14} className="mr-2" />
            Refresh
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/orders')} className="h-10">
            <Play size={14} className="mr-2 fill-current" />
            New Order Entry
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      {statsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-900/40 animate-pulse border border-white/5" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi, index) => (
            <Card key={index} className={`bg-gradient-to-tr ${kpi.bg} ${kpi.border} border`}>
              <CardContent className="p-6 flex items-center justify-between">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{kpi.title}</span>
                  <div className="text-2xl font-black text-slate-100">{kpi.value}</div>
                  <span className="text-[10px] text-slate-500 block">{kpi.description}</span>
                </div>
                <div className="p-3 bg-slate-950/40 rounded-xl border border-white/5">
                  {kpi.icon}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Main Content Layout (Graphs + Recent Checkouts) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Graph */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Sales Revenue Analytics</CardTitle>
            <CardDescription>Daily turnover chart for the last 7 calendar days.</CardDescription>
          </CardHeader>
          <CardContent className="h-80 pl-0">
            {chartLoading ? (
              <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">
                Loading charts engine...
              </div>
            ) : chartData && chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EC4899" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#EC4899" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 }}
                    labelStyle={{ color: '#F1F5F9', fontWeight: 'bold' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="sales"
                    stroke="url(#colorSales)"
                    strokeWidth={3}
                    activeDot={{ r: 6 }}
                    dot={{ stroke: '#EC4899', strokeWidth: 2, r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">
                No transaction sales recorded today.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Operations panel */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Operations</CardTitle>
            <CardDescription>Instant access shortcuts.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link to="/orders" className="block p-3.5 bg-slate-900/60 hover:bg-slate-800 rounded-xl border border-white/5 hover:border-pink-500/30 transition-all flex items-center gap-3">
              <div className="p-2.5 bg-pink-500/10 text-pink-400 rounded-lg">
                <ShoppingBag size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-200">POS Order Desk</div>
                <div className="text-[10px] text-slate-500">Pick tables and record checks</div>
              </div>
            </Link>

            <Link to="/kitchen" className="block p-3.5 bg-slate-900/60 hover:bg-slate-800 rounded-xl border border-white/5 hover:border-violet-500/30 transition-all flex items-center gap-3">
              <div className="p-2.5 bg-violet-500/10 text-violet-400 rounded-lg">
                <UtensilsCrossed size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-200">Kitchen Display Screen</div>
                <div className="text-[10px] text-slate-500">Live order ticket prep queue</div>
              </div>
            </Link>

            <Link to="/inventory" className="block p-3.5 bg-slate-900/60 hover:bg-slate-800 rounded-xl border border-white/5 hover:border-amber-500/30 transition-all flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 text-amber-400 rounded-lg">
                <AlertTriangle size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-200">Inventory Tracker</div>
                <div className="text-[10px] text-slate-500">Add purchases & raw items</div>
              </div>
            </Link>

            <Link to="/reports" className="block p-3.5 bg-slate-900/60 hover:bg-slate-800 rounded-xl border border-white/5 hover:border-emerald-500/30 transition-all flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
                <TrendingUp size={18} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-200">Business Reports</div>
                <div className="text-[10px] text-slate-500">Export analytics sheets & logs</div>
              </div>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row - Running Orders List */}
      <Card>
        <CardHeader className="flex flex-row justify-between items-center">
          <div>
            <CardTitle>Recent Running Orders</CardTitle>
            <CardDescription>Live active kitchen tickets currently pending.</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/running')}>
            View All Active
          </Button>
        </CardHeader>
        <CardContent>
          {ordersLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-slate-900/40 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : runningOrders && runningOrders.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-slate-400">
                    <th className="pb-3 pt-1 px-4 font-semibold text-xs uppercase tracking-wider">Order ID</th>
                    <th className="pb-3 pt-1 px-4 font-semibold text-xs uppercase tracking-wider">Table</th>
                    <th className="pb-3 pt-1 px-4 font-semibold text-xs uppercase tracking-wider">Customer</th>
                    <th className="pb-3 pt-1 px-4 font-semibold text-xs uppercase tracking-wider">Time</th>
                    <th className="pb-3 pt-1 px-4 font-semibold text-xs uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {runningOrders.map((o: any) => (
                    <tr key={o.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-3 px-4 font-bold text-pink-400">{o.order_id_str}</td>
                      <td className="py-3 px-4 font-semibold text-slate-200">Table {o.table_number || 'N/A'}</td>
                      <td className="py-3 px-4 text-slate-400">{o.customer_name || 'Guest'}</td>
                      <td className="py-3 px-4 text-slate-400">{o.time}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                          o.status === 'New' ? 'bg-pink-500/10 text-pink-400 border-pink-500/20 animate-pulse' :
                          o.status === 'Preparing' ? 'bg-violet-500/10 text-violet-400 border-violet-500/20' :
                          o.status === 'Ready' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 animate-bounce' :
                          'bg-slate-800 text-slate-400 border-slate-700'
                        }`}>
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-slate-500 text-xs">
              No running orders at the moment. Pick a table and place checks!
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
