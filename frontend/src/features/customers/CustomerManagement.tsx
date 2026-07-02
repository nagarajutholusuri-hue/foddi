import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Card, CardContent, Input, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui';
import {
  Users, Search, RefreshCw, Trophy, Calendar, ShoppingBag
} from 'lucide-react';

interface Customer {
  id: number;
  name: string;
  phone: string;
  visit_count: number;
  total_spending: number;
  loyalty_points: number;
  created_at: string;
}

export default function CustomerManagement() {
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Fetch customer list
  const { data: customers, isLoading, refetch } = useQuery<Customer[]>({
    queryKey: ['customers-list'],
    queryFn: async () => {
      const res = await api.get('/reports/customers');
      return res.data;
    }
  });

  const filteredCustomers = customers?.filter((c) => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    c.phone.includes(searchQuery)
  ) || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2">
            <Users className="text-pink-400" />
            Customer loyalty database
          </h1>
          <p className="text-slate-400 text-xs mt-1">Track visits, total spendings, and loyalty points balances.</p>
        </div>
        <button
          onClick={() => refetch()}
          className="p-2.5 rounded-xl bg-slate-900 border border-white/5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
        <Input
          className="pl-12"
          placeholder="Search by customer name or phone number..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Customers Table */}
      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 bg-slate-900/40 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filteredCustomers.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer Name</TableHead>
                  <TableHead>Phone Number</TableHead>
                  <TableHead>Visits Count</TableHead>
                  <TableHead>Total Spending</TableHead>
                  <TableHead>Loyalty Points</TableHead>
                  <TableHead>Joined Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCustomers.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell className="font-bold text-slate-200">{customer.name}</TableCell>
                    <TableCell className="text-slate-300 font-semibold">{customer.phone}</TableCell>
                    <TableCell className="text-slate-400">
                      <div className="flex items-center gap-1.5">
                        <ShoppingBag size={12} className="text-pink-400" />
                        {customer.visit_count} visits
                      </div>
                    </TableCell>
                    <TableCell className="font-black text-slate-200">
                      Rs. {customer.total_spending.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs font-black text-amber-400 bg-amber-500/5 border border-amber-500/10 px-2.5 py-0.5 rounded-full w-fit">
                        <Trophy size={11} />
                        {customer.loyalty_points} Points
                      </div>
                    </TableCell>
                    <TableCell className="text-[10px] text-slate-500">
                      <div className="flex items-center gap-1">
                        <Calendar size={10} />
                        {new Date(customer.created_at).toLocaleDateString()}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-slate-500 text-xs">
              No customer records matching query. Customer profile is created automatically during bill payment settlements.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
