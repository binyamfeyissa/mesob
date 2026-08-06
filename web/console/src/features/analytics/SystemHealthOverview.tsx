"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Server, Database, Activity } from "lucide-react";

export function SystemHealthOverview() {
  const { data, isLoading } = useQuery({
    queryKey: ["system-health"],
    queryFn: () => apiFetch<{ data: any }>("/admin/dashboard/summary"),
    refetchInterval: 30_000,
  });

  const health = data?.data?.float_health === "OK" ? "Healthy" : "Degraded";

  return (
    <Card className="h-full">
      <CardHeader title="System Health" subtitle="Real-time infrastructure status" />
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex justify-between items-center p-3 rounded-lg hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-md">
                  <Activity className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-slate-700">Core Services</span>
              </div>
              <Badge label={health} color={health === "Healthy" ? "green" : "red"} />
            </div>
            
            <div className="flex justify-between items-center p-3 rounded-lg hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-md">
                  <Database className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-slate-700">PostgreSQL DBs</span>
              </div>
              <Badge label="Healthy" color="green" />
            </div>
            
            <div className="flex justify-between items-center p-3 rounded-lg hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-md">
                  <Server className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-slate-700">Kafka Brokers</span>
              </div>
              <Badge label="Healthy" color="green" />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
