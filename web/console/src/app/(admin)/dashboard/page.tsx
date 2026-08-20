"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { KPICard } from "@/features/analytics/KPICard";
import { RecentAlerts } from "@/features/risk/RecentAlerts";
import { VolumeChart } from "@/features/analytics/VolumeChart";
import { SystemHealthOverview } from "@/features/analytics/SystemHealthOverview";
import { AlertOctagon } from "lucide-react";
import Link from "next/link";

interface Summary {
  users_active: number;
  txn_today: number;
  volume_today_minor: number;
  loans_active: number;
  open_alerts: number;
  float_health: string;
  company_balance_minor?: number;
}

export default function DashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiFetch<{ data: Summary }>("/admin/dashboard/summary"),
    refetchInterval: 30_000,
  });

  const s = data?.data;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {isError && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-start gap-3">
          <AlertOctagon className="w-5 h-5 text-red-500 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-red-800">Connection Error</h3>
            <p className="text-sm text-red-700">Failed to load real-time dashboard data. Retrying...</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        <KPICard 
          title="Active Users" 
          value={s?.users_active ?? "—"} 
          trend="up"
          trendValue="12%"
          contextMessage="Compared to last month"
          isLoading={isLoading}
        />
        <KPICard 
          title="Txns Today" 
          value={s?.txn_today ?? "—"} 
          trend="neutral"
          trendValue="0%"
          contextMessage="Compared to yesterday"
          isLoading={isLoading}
        />
        <KPICard
          title="Volume Today"
          value={
            s
              ? (s.volume_today_minor / 100).toLocaleString("en-ET", {
                  maximumFractionDigits: 2,
                })
              : "—"
          }
          suffix="ETB"
          trend="down"
          trendValue="3%"
          contextMessage="Compared to yesterday"
          isLoading={isLoading}
        />
        <KPICard 
          title="Active Loans" 
          value={s?.loans_active ?? "—"} 
          trend="up"
          trendValue="5%"
          contextMessage="Compared to last month"
          isLoading={isLoading}
        />
        <Link href="/finance/company-account" className="block transition-transform hover:scale-[1.02]">
          <KPICard 
            title="Company Balance" 
            value={s?.company_balance_minor !== undefined ? (s.company_balance_minor / 100).toLocaleString("en-ET", { maximumFractionDigits: 2 }) : "—"}
            suffix="ETB"
            contextMessage="View all real transactions →"
            isLoading={isLoading}
          />
        </Link>
      </div>
      
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          <VolumeChart />
        </div>
        <div className="space-y-6">
          <SystemHealthOverview />
          <RecentAlerts />
        </div>
      </div>
    </div>
  );
}
