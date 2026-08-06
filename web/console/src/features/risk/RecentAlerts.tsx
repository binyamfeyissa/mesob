"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

interface Alert {
  alert_id: string;
  severity: string;
  rule: string;
  transaction_id: string;
  status: string;
}

export function RecentAlerts() {
  const { data, isLoading } = useQuery({
    queryKey: ["fraud-alerts"],
    queryFn: () => apiFetch<{ data: Alert[] }>("/fraud/alerts"),
    refetchInterval: 30_000,
  });

  const alerts = data?.data ?? [];

  return (
    <Card>
      <CardHeader 
        title="Recent Alerts" 
        subtitle="Flagged by Risk Engine"
        action={
          <Link href="/risk" className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
            View All <ArrowUpRight className="w-4 h-4" />
          </Link>
        }
      />
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : alerts.length === 0 ? (
          <div className="p-6">
             <EmptyState title="No Alerts" description="The system is clear of critical risk alerts." />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {alerts.map((a) => (
              <li key={a.alert_id} className="p-4 hover:bg-slate-50 transition-colors flex items-center justify-between">
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-slate-900">{a.rule}</span>
                  <span className="text-xs text-slate-500 font-mono tracking-wider">#{a.alert_id.slice(0, 8)}</span>
                </div>
                <Badge label={a.severity} color={a.severity === "HIGH" ? "red" : "yellow"} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
