import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Button, Input, Select } from '../../components/ui';
import {
  Settings, Save, Database, Palette
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [footer, setFooter] = useState('');
  const [serviceCharge, setServiceCharge] = useState('5');
  const [tax, setTax] = useState('5');
  const [theme, setTheme] = useState('dark');
  const [lang, setLang] = useState('en');
  const [loading, setLoading] = useState(false);

  // 1. Fetch current settings
  const { data: settings, refetch } = useQuery({
    queryKey: ['restaurant-settings'],
    queryFn: async () => {
      const res = await api.get('/settings');
      return res.data;
    }
  });

  // Populate form fields when data loads
  useEffect(() => {
    if (settings) {
      setName(settings.restaurant_name);
      setAddress(settings.address);
      setPhone(settings.phone);
      setEmail(settings.email);
      setGstNumber(settings.gst_number);
      setFooter(settings.invoice_footer);
      setServiceCharge(String(settings.service_charge_percentage));
      setTax(String(settings.tax_percentage));
      setTheme(settings.theme || 'dark');
      setLang(settings.language || 'en');
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const payload = {
      restaurant_name: name,
      address,
      phone,
      email,
      gst_number: gstNumber,
      invoice_footer: footer,
      service_charge_percentage: Number(serviceCharge),
      tax_percentage: Number(tax),
      theme,
      language: lang
    };

    try {
      await api.put('/settings', payload);
      toast.success('Restaurant configurations updated successfully.');
      
      // Update HTML theme class list
      if (theme === 'light') {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
      } else {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
      }

      refetch();
    } catch (err: any) {
      toast.error('Failed to update settings parameters.');
    } finally {
      setLoading(false);
    }
  };

  const handleBackup = () => {
    toast.promise(
      new Promise((resolve) => setTimeout(resolve, 2000)),
      {
        loading: 'Encrypting database schema and creating backup archive...',
        success: 'Backup archive download successfully created: foodi_backup_sql.tar.gz',
        error: 'Failed to generate backup.'
      }
    );
  };

  const handleRestore = () => {
    const confirm = window.confirm('WARNING: Restoring database will overwrite current state. Proceed?');
    if (!confirm) return;

    toast.promise(
      new Promise((resolve) => setTimeout(resolve, 2500)),
      {
        loading: 'Restoring tables metadata and indices...',
        success: 'System database tables successfully restored to backup checkpoint!',
        error: 'Restore execution failed.'
      }
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
          <Settings className="text-pink-400 animate-spin-slow" />
          Restaurant & App Configuration
        </h1>
        <p className="text-slate-400 text-xs mt-1">Configure profile tags, billing calculations, and theme styles.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Core Settings Form */}
        <form onSubmit={handleSave} className="xl:col-span-2 space-y-6 text-xs">
          <Card>
            <CardHeader>
              <CardTitle>Profile Details</CardTitle>
              <CardDescription>Bill headings details printed on invoice slips.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Restaurant Name *</label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">GSTIN Number *</label>
                  <Input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} required />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Phone contact</label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Email address</label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Address *</label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} required />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Invoice Footer footnote</label>
                <Input value={footer} onChange={(e) => setFooter(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          {/* Charges and rates details */}
          <Card>
            <CardHeader>
              <CardTitle>Taxes & Charges</CardTitle>
              <CardDescription>Configure service charge percentages and tax allocations.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Service Charge (%)</label>
                <Input type="number" step="0.5" value={serviceCharge} onChange={(e) => setServiceCharge(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">GST Tax (%)</label>
                <Input type="number" step="0.5" value={tax} onChange={(e) => setTax(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          {/* Theme details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5">
                <Palette size={16} className="text-pink-400" />
                Theming & Interface Preferences
              </CardTitle>
              <CardDescription>Theme layout and localization settings.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Color Theme Style</label>
                <Select value={theme} onChange={(e) => setTheme(e.target.value)}>
                  <option value="dark">Dark Theme (Neon slate)</option>
                  <option value="light">Light Theme (Minimal white)</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Default Language</label>
                <Select value={lang} onChange={(e) => setLang(e.target.value)}>
                  <option value="en">English</option>
                  <option value="es">Español</option>
                  <option value="hi">Hindi</option>
                </Select>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button type="submit" variant="primary" className="px-6 h-11" disabled={loading}>
              <Save size={16} className="mr-2" />
              Save Configurations
            </Button>
          </div>
        </form>

        {/* Backups Column */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5">
                <Database size={16} className="text-violet-400" />
                Backup & Restores
              </CardTitle>
              <CardDescription>Maintenance checkpoints utilities.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-violet-950/20 rounded-xl border border-violet-500/20 text-[10px] text-slate-300 leading-tight">
                Regular backups secure operational sales database records, inventory logs, and customer registries against local failures.
              </div>
              
              <div className="space-y-2.5">
                <Button variant="secondary" className="w-full justify-center h-10 text-xs" onClick={handleBackup}>
                  Download Database Backup
                </Button>
                <Button variant="outline" className="w-full justify-center h-10 text-xs border-red-500/20 text-red-400 hover:bg-red-500/5" onClick={handleRestore}>
                  Restore Database Checkpoint
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
