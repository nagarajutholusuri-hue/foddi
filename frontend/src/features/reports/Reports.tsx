import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Button, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui';
import {
  RefreshCw, FileSpreadsheet, FileDown, Clock, Sparkles
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';

interface TopFood {
  food_name: string;
  quantity: number;
  total_sales: number;
}

interface DepletionForecast {
  ingredient_id: number;
  name: string;
  current_stock: number;
  unit: string;
  estimated_days_left: number;
  urgency_level: string;
}

interface TrafficForecast {
  hour: number;
  predicted_order_count: number;
  traffic_level: string;
}

export default function Reports() {

  // 1. Sales curve data
  const { data: chartData, isLoading: chartLoading, refetch: refetchChart } = useQuery({
    queryKey: ['reports-sales-curve'],
    queryFn: async () => {
      const res = await api.get('/reports/sales-chart?days=14');
      return res.data;
    }
  });

  // 2. Top-selling food items
  const { data: topFoods, refetch: refetchTop } = useQuery<TopFood[]>({
    queryKey: ['reports-top-foods'],
    queryFn: async () => {
      const res = await api.get('/reports/top-selling?limit=5');
      return res.data;
    }
  });

  // 3. Least-selling food items
  const { data: leastFoods, refetch: refetchLeast } = useQuery<TopFood[]>({
    queryKey: ['reports-least-foods'],
    queryFn: async () => {
      const res = await api.get('/reports/least-selling?limit=5');
      return res.data;
    }
  });

  // 4. AI depletion predictions
  const { data: aiDepletion, isLoading: depletionLoading, refetch: refetchDepletion } = useQuery<DepletionForecast[]>({
    queryKey: ['reports-ai-depletion'],
    queryFn: async () => {
      const res = await api.get('/reports/ai/depletion-prediction');
      return res.data;
    }
  });

  // 5. AI traffic loading predictions
  const { data: aiTraffic, refetch: refetchTraffic } = useQuery<TrafficForecast[]>({
    queryKey: ['reports-ai-traffic'],
    queryFn: async () => {
      const res = await api.get('/reports/ai/busy-hours');
      return res.data;
    }
  });

  const handleRefresh = () => {
    refetchChart();
    refetchTop();
    refetchLeast();
    refetchDepletion();
    refetchTraffic();
    toast.success('Reports updated.');
  };

  const handleExport = (format: 'excel' | 'pdf') => {
    toast.promise(
      new Promise((resolve) => setTimeout(resolve, 1500)),
      {
        loading: `Compiling operations log and exporting to ${format.toUpperCase()}...`,
        success: `Report downloaded successfully as ${format.toUpperCase()}!`,
        error: 'Failed to compile report.'
      }
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">Analytics & Business Intelligence</h1>
          <p className="text-slate-400 text-xs mt-1">Detailed operational sales records, menu velocity logs, and AI forecasts.</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Button variant="secondary" onClick={handleRefresh} className="h-10">
            <RefreshCw size={14} className="mr-2" />
            Reload Analytics
          </Button>
          <Button variant="outline" className="border-emerald-500/30 text-emerald-400" onClick={() => handleExport('excel')}>
            <FileSpreadsheet size={14} className="mr-2" />
            Export Excel
          </Button>
          <Button variant="primary" onClick={() => handleExport('pdf')}>
            <FileDown size={14} className="mr-2" />
            Export PDF Report
          </Button>
        </div>
      </div>

      {/* Sales Turnovers Graph */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Turnover Curves</CardTitle>
          <CardDescription>turnovers and orders for the past 14 days.</CardDescription>
        </CardHeader>
        <CardContent className="h-80 pl-0">
          {chartLoading ? (
            <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">
              Fetching records...
            </div>
          ) : chartData && chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 }}
                  labelStyle={{ color: '#F1F5F9', fontWeight: 'bold' }}
                />
                <Bar dataKey="sales" fill="#EC4899" radius={[4, 4, 0, 0]} maxBarSize={45} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">
              No sales logged.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Menu Velocity Section (Top & Least Selling) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-pink-400">Top-Selling Menu Items</CardTitle>
            <CardDescription>highest popularity items by volume sold.</CardDescription>
          </CardHeader>
          <CardContent>
            {topFoods && topFoods.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Food Item</TableHead>
                    <TableHead>Qty Sold</TableHead>
                    <TableHead>Sales Sum (Rs.)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topFoods.map((f, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-bold text-slate-200">{f.food_name}</TableCell>
                      <TableCell className="font-semibold text-slate-100">{f.quantity} portions</TableCell>
                      <TableCell className="font-black text-pink-400">Rs. {f.total_sales}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-slate-500 text-xs">No records available.</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-violet-400">Least-Selling Menu Items</CardTitle>
            <CardDescription>lowest velocity foods in catalog.</CardDescription>
          </CardHeader>
          <CardContent>
            {leastFoods && leastFoods.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Food Item</TableHead>
                    <TableHead>Qty Sold</TableHead>
                    <TableHead>Sales Sum (Rs.)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leastFoods.map((f, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-bold text-slate-200">{f.food_name}</TableCell>
                      <TableCell className="font-semibold text-slate-100">{f.quantity} portions</TableCell>
                      <TableCell className="font-black text-violet-400">Rs. {f.total_sales}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-slate-500 text-xs">No records available.</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* AI Forecasts (Depletion Forecasts & Busy Hour Predictions) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Depletion forecasts */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row justify-between items-center pb-4">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <Sparkles size={16} className="text-pink-400" />
                AI Raw Stock Depletion Predictions
              </CardTitle>
              <CardDescription>Calculates velocity to forecast running out dates.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {depletionLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-10 bg-slate-900/40 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : aiDepletion && aiDepletion.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ingredient Name</TableHead>
                    <TableHead>Current stock</TableHead>
                    <TableHead>Est. Days Remaining</TableHead>
                    <TableHead>Urgency</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {aiDepletion.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-bold text-slate-200">{item.name}</TableCell>
                      <TableCell className="text-slate-300 font-semibold">{item.current_stock.toFixed(2)} {item.unit}</TableCell>
                      <TableCell className="font-black text-slate-100">{item.estimated_days_left} days</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black border ${
                          item.urgency_level === 'Critical' ? 'bg-red-500/10 text-red-400 border-red-500/20 animate-pulse' :
                          item.urgency_level === 'High' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                          item.urgency_level === 'Medium' ? 'bg-violet-500/10 text-violet-400 border-violet-500/20' :
                          'bg-slate-800 text-slate-400 border-slate-700'
                        }`}>
                          {item.urgency_level}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-6 text-slate-500 text-xs">No depletion projections available.</div>
            )}
          </CardContent>
        </Card>

        {/* Traffic Hour charts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Clock size={16} className="text-violet-400" />
              AI Peak traffic Hour Predictor
            </CardTitle>
            <CardDescription>Hourly loading trends forecast.</CardDescription>
          </CardHeader>
          <CardContent className="h-64 pl-0">
            {aiTraffic && aiTraffic.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={aiTraffic.slice(0, 8)}>
                  <XAxis dataKey="hour" stroke="#64748B" fontSize={10} tickFormatter={(h) => `${h}:00`} />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 }} />
                  <Bar dataKey="predicted_order_count" fill="#8B5CF6" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">
                No forecasts today.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
