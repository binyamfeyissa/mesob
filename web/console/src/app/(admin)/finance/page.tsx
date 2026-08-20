"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Banknote, ArrowUpRight, ArrowDownRight, RefreshCcw, TrendingUp } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
interface Transaction {
  id: string;
  type: string;
  status: string;
  amount_minor: number;
  fee_minor?: number;
  created_at: string;
}

export default function FinancePage() {
  const { data: overview, isLoading: isOverviewLoading } = useQuery({
    queryKey: ["admin-finance-overview"],
    queryFn: async () => {
      const data = await apiFetch("/admin/finance/overview");
      return data.data;
    },
    refetchInterval: 10000,
  });

  const { data: transactions, isLoading: isTransactionsLoading } = useQuery({
    queryKey: ["admin-finance-transactions-all"],
    queryFn: async () => {
      const data = await apiFetch("/admin/finance/transactions/all");
      return data.data as Transaction[];
    },
    refetchInterval: 10000,
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED": return <Badge label="Completed" color="green" />;
      case "PENDING_TREASURY": return <Badge label="Needs Approval" color="yellow" />;
      case "REJECTED": return <Badge label="Rejected" color="red" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  const columns = [
    { key: "id", header: "Transaction ID", render: (t: Transaction) => <span className="font-mono text-sm text-slate-500">{t.id}</span> },
    { 
      key: "type", 
      header: "Type", 
      render: (t: Transaction) => (
        <span className="font-medium text-slate-700">
          {t.type}
        </span>
      ) 
    },
    { key: "amount", header: "Amount", render: (t: Transaction) => <span className="font-mono font-medium text-slate-900">{formatCurrency(t.amount_minor)} ETB</span> },
    { key: "company_lost", header: "Company Lost", render: (t: Transaction) => <span className="font-mono text-red-600">{t.fee_minor && t.fee_minor < 0 ? formatCurrency(Math.abs(t.fee_minor)) : "0.00"} ETB</span> },
    { key: "company_gained", header: "Company Gained", render: (t: Transaction) => <span className="font-mono text-green-600">{t.fee_minor && t.fee_minor > 0 ? formatCurrency(t.fee_minor) : "0.00"} ETB</span> },
    { key: "status", header: "Status", render: (t: Transaction) => getStatusBadge(t.status) },
    { key: "date", header: "Date", render: (t: Transaction) => <span className="text-sm text-slate-600">{new Date(t.created_at).toLocaleString()}</span> },
  ];

  const formatCurrency = (minor: number | undefined) => {
    if (minor === undefined) return "0.00";
    return (minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Banknote className="w-6 h-6 text-blue-600" />
            Finance & Treasury
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage system-wide liquidity, total float, and treasury approvals.</p>
        </div>
        <Button variant="secondary" className="flex items-center gap-2">
          <RefreshCcw className="w-4 h-4" />
          Reconcile Ledger
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">User Wallet Balances</p>
            {isOverviewLoading ? (
              <Skeleton className="h-9 w-32 mt-2" />
            ) : (
              <h3 className="text-2xl font-bold text-slate-900 mt-2 font-mono">{formatCurrency(overview?.user_wallet_balances_minor)} ETB</h3>
            )}
            <p className="text-xs text-slate-500 mt-2">Total money belonging to users.</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm bg-gradient-to-br from-green-50 to-white">
          <CardContent className="p-6">
            <p className="text-sm font-semibold text-green-800 uppercase tracking-wide">Company Profits</p>
            {isOverviewLoading ? (
               <Skeleton className="h-9 w-32 mt-2" />
            ) : (
              <h3 className="text-2xl font-bold text-slate-900 mt-2 font-mono">{formatCurrency(overview?.company_profits_minor)} ETB</h3>
            )}
            <p className="text-xs text-slate-500 mt-2">System fee pool total.</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Agent Profits Owed</p>
            {isOverviewLoading ? (
               <Skeleton className="h-9 w-32 mt-2" />
            ) : (
              <h3 className="text-2xl font-bold text-slate-900 mt-2 font-mono">{formatCurrency(overview?.agent_profits_owed_minor)} ETB</h3>
            )}
            <p className="text-xs text-slate-500 mt-2">Money owed to agents.</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm bg-gradient-to-br from-blue-50 to-white">
          <CardContent className="p-6">
            <p className="text-sm font-semibold text-blue-800 uppercase tracking-wide">Total System Money</p>
            {isOverviewLoading ? (
              <Skeleton className="h-9 w-32 mt-2" />
            ) : (
              <h3 className="text-2xl font-bold text-slate-900 mt-2 font-mono">{formatCurrency(overview?.total_money_minor)} ETB</h3>
            )}
            <p className="text-xs text-slate-500 mt-2">Balance of clearing account.</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Global System Transactions</h2>
        <Card>
          <CardContent className="p-0">
            {isTransactionsLoading ? (
              <div className="p-6 space-y-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : transactions && transactions.length > 0 ? (
              <Table 
                columns={columns as any} 
                data={transactions as any} 
                keyField="id" 
              />
            ) : (
              <div className="p-12">
                <EmptyState 
                  title="No Transactions" 
                  description="The ledger is currently empty."
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
