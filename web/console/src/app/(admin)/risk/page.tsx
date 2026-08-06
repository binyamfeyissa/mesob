"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Badge } from "@/components/ui/Badge";
import { AlertDisposition } from "@/features/risk/AlertDisposition";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Card, CardContent } from "@/components/ui/Card";

interface Alert {
  alert_id: string;
  severity: string;
  rule: string;
  transaction_id: string;
  status: string;
}

async function fetchAlerts(): Promise<{ data: Alert[] }> {
  return apiFetch("/fraud/alerts");
}

export default function RiskPage() {
  const [selected, setSelected] = useState<Alert | null>(null);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-risk-alerts"],
    queryFn: fetchAlerts,
    refetchInterval: 15_000,
  });

  const alerts = data?.data ?? [];

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <ShieldAlert className="w-6 h-6 text-red-500" />
          Risk & Fraud Alerts
        </h1>
        <p className="text-sm text-slate-500 mt-1">Investigate and disposition flagged activities.</p>
      </div>

      {selected ? (
        <div className="max-w-2xl">
          <button
            onClick={() => setSelected(null)}
            className="text-sm font-semibold text-slate-600 mb-6 hover:text-slate-900 flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to alerts
          </button>
          <AlertDisposition alert={selected} onDone={() => { setSelected(null); refetch(); }} />
        </div>
      ) : (
        <div className="space-y-4 max-w-4xl">
          {isLoading && (
            <div className="space-y-4">
               <Skeleton className="h-24 w-full" />
               <Skeleton className="h-24 w-full" />
               <Skeleton className="h-24 w-full" />
            </div>
          )}
          {alerts.length === 0 && !isLoading && (
             <Card>
               <CardContent className="p-12">
                 <EmptyState title="No active alerts" description="All clear! There are no pending risk alerts to review." />
               </CardContent>
             </Card>
          )}
          {alerts.map((a) => (
            <button
              key={a.alert_id}
              onClick={() => setSelected(a)}
              className="w-full text-left bg-white rounded-xl border border-slate-200 shadow-sm p-5 hover:border-blue-300 hover:ring-2 hover:ring-blue-100 transition-all duration-200"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-base font-semibold text-slate-900">{a.rule}</span>
                <Badge
                  label={a.severity}
                  color={a.severity === "HIGH" ? "red" : a.severity === "MEDIUM" ? "yellow" : "gray"}
                />
              </div>
              <p className="text-sm text-slate-500 mt-2 font-mono">Txn: <span className="bg-slate-50 px-1 py-0.5 rounded border border-slate-100">{a.transaction_id}</span></p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
