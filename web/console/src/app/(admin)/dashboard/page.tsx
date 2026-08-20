"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { KPICard } from "@/features/analytics/KPICard";
import { VolumeChart } from "@/features/analytics/VolumeChart";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { AlertOctagon, ArrowUpRight, ArrowDownRight, Activity } from "lucide-react";
import Link from "next/link";

interface DashboardSummary {
  users_active: number;
  txn_today: number;
  volume_today_minor: number;
}

interface FinanceOverview {
  user_wallet_balances_minor: number;
  company_profits_minor: number;
  agent_profits_owed_minor: number;
  total_money_minor: number;
}

interface Transaction {
  id: string;
  type: string;
  status: string;
  amount_minor: number;
  fee_minor?: number;
  created_at: string;
}

export default function DashboardPage() {
  const { data: summaryReq, isLoading: loadingSummary, isError: errSummary } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiFetch<{ data: DashboardSummary }>("/admin/dashboard/summary"),
    refetchInterval: 30_000,
  });

  const { data: financeReq, isLoading: loadingFinance, isError: errFinance } = useQuery({
    queryKey: ["admin-finance-overview"],
    queryFn: () => apiFetch<{ data: FinanceOverview }>("/admin/finance/overview"),
    refetchInterval: 30_000,
  });

  const { data: txnsReq, isLoading: loadingTxns } = useQuery({
    queryKey: ["admin-finance-transactions-all"],
    queryFn: () => apiFetch<{ data: Transaction[] }>("/admin/finance/transactions/all"),
    refetchInterval: 15_000,
  });

  const { data: agentsReq, isLoading: loadingAgents } = useQuery({
    queryKey: ["admin-agents"],
    queryFn: () => apiFetch<{ data: any[] }>("/admin/agents"),
    refetchInterval: 30_000,
  });

  const { data: iqubReq, isLoading: loadingIqub } = useQuery({
    queryKey: ["admin-groups-iqub"],
    queryFn: () => apiFetch<{ data: any[] }>("/admin/groups/iqub"),
    refetchInterval: 30_000,
  });

  const { data: iddirReq, isLoading: loadingIddir } = useQuery({
    queryKey: ["admin-groups-iddir"],
    queryFn: () => apiFetch<{ data: any[] }>("/admin/groups/iddir"),
    refetchInterval: 30_000,
  });

  const summary = summaryReq?.data;
  const finance = financeReq?.data;
  const transactions = txnsReq?.data?.slice(0, 10) || []; // Show top 10
  const totalAgents = agentsReq?.data?.length ?? 0;
  const totalGroups = (iqubReq?.data?.length ?? 0) + (iddirReq?.data?.length ?? 0);


  const formatCurrency = (minor: number | undefined) => {
    if (minor === undefined) return "0.00";
    return (minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED": return <Badge label="Completed" color="green" />;
      case "PENDING_TREASURY": return <Badge label="Needs Approval" color="yellow" />;
      case "REJECTED": return <Badge label="Rejected" color="red" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  const txnColumns = [
    { key: "id", header: "Transaction ID", render: (t: Transaction) => <span className="font-mono text-sm text-slate-500">{t.id}</span> },
    { key: "type", header: "Type", render: (t: Transaction) => <span className="font-medium text-slate-700">{t.type}</span> },
    { key: "amount", header: "Amount", render: (t: Transaction) => <span className="font-mono font-medium text-slate-900">{formatCurrency(t.amount_minor)} ETB</span> },
    { key: "status", header: "Status", render: (t: Transaction) => getStatusBadge(t.status) },
    { key: "date", header: "Date", render: (t: Transaction) => <span className="text-sm text-slate-600">{new Date(t.created_at).toLocaleString()}</span> },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {(errSummary || errFinance) && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-start gap-3">
          <AlertOctagon className="w-5 h-5 text-red-500 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-red-800">Connection Error</h3>
            <p className="text-sm text-red-700">Failed to load real-time dashboard data. Retrying...</p>
          </div>
        </div>
      )}

      {/* Top Row: Core Financials */}
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Activity className="w-5 h-5 text-blue-600" />
          Real-Time Financial Overview
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
          <KPICard 
            title="Total System Money (Treasury)" 
            value={formatCurrency(finance?.total_money_minor)}
            suffix="ETB"
            isLoading={loadingFinance}
          />
          <KPICard 
            title="Total User Wallet Balances" 
            value={formatCurrency(finance?.user_wallet_balances_minor)}
            suffix="ETB"
            isLoading={loadingFinance}
          />
          <KPICard 
            title="Agent Profits Owed" 
            value={formatCurrency(finance?.agent_profits_owed_minor)}
            suffix="ETB"
            isLoading={loadingFinance}
          />
          <Link href="/finance/company-account" className="block transition-transform hover:scale-[1.02]">
            <KPICard 
              title="Company Profits" 
              value={formatCurrency(finance?.company_profits_minor)}
              suffix="ETB"
              contextMessage="View profit breakdown →"
              isLoading={loadingFinance}
            />
          </Link>
        </div>
      </div>
      
      {/* Middle Row: System Stats & Volume */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="space-y-6">
          <KPICard 
            title="Active Users" 
            value={summary?.users_active ?? "—"} 
            isLoading={loadingSummary}
          />
          <KPICard 
            title="Total Agents" 
            value={totalAgents} 
            isLoading={loadingAgents}
          />
          <KPICard
            title="Total Groups"
            value={totalGroups}
            isLoading={loadingIqub || loadingIddir}
          />
        </div>
        <div className="xl:col-span-2">
          <VolumeChart />
        </div>
      </div>

      {/* Bottom Row: Recent System Transactions */}
      <div>
        <Card>
          <CardHeader 
            title="Recent System Transactions" 
            action={
              <Link href="/finance">
                <button className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors">
                  View All →
                </button>
              </Link>
            }
          />
          <CardContent>
            {loadingTxns ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <Table
                columns={txnColumns}
                data={transactions}
                keyExtractor={(t) => t.id}
                emptyMessage="No recent transactions found."
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
