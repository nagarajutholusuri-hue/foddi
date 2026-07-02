import { useEffect, useState } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import api from './services/api';
import { Badge, Button } from './components/ui';

// Pages Import
import Login from './features/auth/Login';
import Dashboard from './features/dashboard/Dashboard';
import OrderEntry from './features/orders/OrderEntry';
import RunningOrders from './features/orders/RunningOrders';
import KitchenQueue from './features/kitchen/KitchenQueue';
import MenuManagement from './features/menu/MenuManagement';
import InventoryManagement from './features/inventory/InventoryManagement';
import Reports from './features/reports/Reports';
import CustomerManagement from './features/customers/CustomerManagement';
import SettingsPage from './features/settings/SettingsPage';

// Icons
import {
  LayoutDashboard, ShoppingBag, Loader, ChefHat, Salad, AlertTriangle, Users, TrendingUp, Settings, LogOut, Bell, X, CheckSquare
} from 'lucide-react';

export default function App() {
  const location = useLocation();
  
  const auth = useAuthStore();
  const [unreadNotifications, setUnreadNotifications] = useState<any[]>([]);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);

  // Check user tokens on startup
  useEffect(() => {
    auth.checkAuth();
  }, []);

  // Poll for live notification alerts
  useEffect(() => {
    if (auth.isAuthenticated) {
      const fetchNotifs = async () => {
        try {
          const res = await api.get('/notifications/unread');
          setUnreadNotifications(res.data);
        } catch (e) {
          // ignore network poll errors
        }
      };
      
      fetchNotifs();
      const interval = setInterval(fetchNotifs, 10000); // check alerts every 10 seconds
      return () => clearInterval(interval);
    }
  }, [auth.isAuthenticated]);

  const handleMarkRead = async (id: number) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setUnreadNotifications(prev => prev.filter(n => n.id !== id));
    } catch (e) {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setUnreadNotifications([]);
    } catch (e) {
      // ignore
    }
  };

  if (!auth.isAuthenticated) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  const role = auth.user?.role?.name?.toLowerCase() || '';

  // Configure navigation items by staff roles
  const menuItems = [
    { label: 'Dashboard', path: '/', icon: <LayoutDashboard size={18} />, roles: ['owner', 'manager', 'cashier', 'waiter'] },
    { label: 'POS Order Desk', path: '/orders', icon: <ShoppingBag size={18} />, roles: ['owner', 'manager', 'cashier', 'waiter'] },
    { label: 'Running Orders', path: '/running', icon: <Loader size={18} />, roles: ['owner', 'manager', 'cashier', 'waiter'] },
    { label: 'Kitchen (KDS)', path: '/kitchen', icon: <ChefHat size={18} />, roles: ['owner', 'manager', 'kitchen'] },
    { label: 'Menu Catalog', path: '/menu', icon: <Salad size={18} />, roles: ['owner', 'manager'] },
    { label: 'Stock Inventory', path: '/inventory', icon: <AlertTriangle size={18} />, roles: ['owner', 'manager', 'cashier'] },
    { label: 'Customers Registry', path: '/customers', icon: <Users size={18} />, roles: ['owner', 'manager', 'cashier'] },
    { label: 'Analytics Reports', path: '/reports', icon: <TrendingUp size={18} />, roles: ['owner', 'manager'] },
    { label: 'Settings', path: '/settings', icon: <Settings size={18} />, roles: ['owner', 'manager'] }
  ];

  const allowedMenuItems = menuItems.filter(item => item.roles.includes(role));

  return (
    <div className="min-h-screen flex bg-[#020617] text-slate-100 antialiased">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-slate-950/60 border-r border-white/5 flex flex-col justify-between shrink-0">
        <div>
          {/* Logo Header */}
          <div className="p-6 border-b border-white/5 flex items-center gap-2">
            <span className="text-2xl font-black bg-gradient-to-r from-pink-500 to-violet-600 bg-clip-text text-transparent">
              Foodi POS
            </span>
            <Badge variant="info" className="text-[9px] border-pink-500/20 text-pink-400 font-bold uppercase">
              v1.0
            </Badge>
          </div>

          {/* Navigation links */}
          <nav className="p-4 space-y-1">
            {allowedMenuItems.map((item, index) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={index}
                  to={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-pink-500/10 to-violet-600/10 text-pink-400 border border-pink-500/10 shadow-sm shadow-pink-500/5'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout Footer */}
        <div className="p-4 border-t border-white/5 space-y-3 bg-slate-950/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center font-black text-pink-400 text-sm">
              {auth.user?.name?.charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-200 truncate">{auth.user?.name}</div>
              <Badge variant="info" className="text-[9px] py-0 px-1.5 font-bold uppercase mt-0.5">
                {role}
              </Badge>
            </div>
          </div>
          <button
            onClick={() => auth.logout()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900/60 hover:bg-red-950/20 text-slate-400 hover:text-red-400 rounded-xl text-xs font-bold transition-all border border-white/5"
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Main Header */}
        <header className="h-16 bg-slate-950/40 border-b border-white/5 px-6 flex items-center justify-between z-10">
          <span className="text-xs text-slate-400 font-semibold">
            Operational Desk
          </span>

          <div className="flex items-center gap-3">
            {/* Live Alerts Bell */}
            <div className="relative">
              <button
                onClick={() => setShowNotifDrawer(true)}
                className="p-2 bg-slate-900 border border-white/5 text-slate-400 hover:text-slate-100 rounded-xl transition-all relative"
              >
                <Bell size={18} />
                {unreadNotifications.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-pink-500 text-white font-black text-[9px] px-1.5 py-0.5 rounded-full ring-2 ring-[#020617] animate-pulse">
                    {unreadNotifications.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="flex-1 p-6 overflow-y-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/orders" element={<OrderEntry />} />
            <Route path="/running" element={<RunningOrders />} />
            <Route path="/kitchen" element={<KitchenQueue />} />
            <Route path="/menu" element={<MenuManagement />} />
            <Route path="/inventory" element={<InventoryManagement />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/customers" element={<CustomerManagement />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>

      {/* Notifications Side Drawer */}
      {showNotifDrawer && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowNotifDrawer(false)} />
          <div className="absolute right-0 top-0 bottom-0 w-80 bg-slate-950 border-l border-white/10 p-6 flex flex-col justify-between shadow-2xl">
            <div className="space-y-4 flex-1 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/5 pb-4">
                <h3 className="font-black text-slate-200 text-sm flex items-center gap-2">
                  <Bell className="text-pink-400 animate-bounce" size={16} />
                  Operational Notifications
                </h3>
                <button onClick={() => setShowNotifDrawer(false)} className="p-1 rounded hover:bg-slate-900 text-slate-400">
                  <X size={16} />
                </button>
              </div>

              {/* List of alerts */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {unreadNotifications.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs py-12">
                    <CheckSquare className="mb-2 text-slate-600" size={24} />
                    All clear! No unread notifications.
                  </div>
                ) : (
                  unreadNotifications.map((n) => (
                    <div key={n.id} className="p-3 bg-slate-900/60 border border-white/5 rounded-xl space-y-2 text-xs relative">
                      <div className="font-bold text-slate-200">{n.title}</div>
                      <p className="text-[11px] text-slate-400 leading-tight">{n.message}</p>
                      <div className="flex justify-between items-center pt-2">
                        <span className="text-[9px] text-slate-500 font-bold">
                          {new Date(n.created_at).toLocaleTimeString()}
                        </span>
                        <button
                          onClick={() => handleMarkRead(n.id)}
                          className="text-[9px] text-pink-400 font-bold hover:underline"
                        >
                          Mark as read
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {unreadNotifications.length > 0 && (
              <Button
                variant="outline"
                className="w-full text-xs h-10 border-pink-500/20 text-pink-400 hover:bg-pink-500/5 mt-4"
                onClick={handleMarkAllRead}
              >
                Clear All Alerts
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
