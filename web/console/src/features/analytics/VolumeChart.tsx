"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Card, CardHeader, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ChevronDown } from "lucide-react";

interface DataPoint {
  date: string;
  volume_minor: number;
  count: number;
}

export function VolumeChart() {
  const { data, isLoading } = useQuery({
    queryKey: ["volume-chart"],
    queryFn: () => apiFetch<{ data: DataPoint[] }>("/admin/dashboard/volume"),
    refetchInterval: 60_000,
  });

  const chartData = (data?.data ?? []).map((d) => {
    let dayLabel = d.date;
    try {
      const dateObj = new Date(d.date);
      if (!isNaN(dateObj.getTime())) {
        dayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(dateObj);
      }
    } catch {
      // ignore
    }

    return {
      ...d,
      displayDate: dayLabel,
      volume_etb: d.volume_minor / 100,
    };
  });

  return (
    <Card>
      <CardHeader 
        title="Cashflow Volume"
        action={
          <button className="flex items-center gap-2 text-sm font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 rounded-lg transition-colors border border-slate-200">
            Last 7 Days
            <ChevronDown className="w-4 h-4" />
          </button>
        }
      />
      <CardContent>
        {isLoading ? (
          <div className="h-[320px] w-full flex items-end gap-2 pb-6">
            <Skeleton className="w-full h-[40%]" />
            <Skeleton className="w-full h-[70%]" />
            <Skeleton className="w-full h-[50%]" />
            <Skeleton className="w-full h-[80%]" />
            <Skeleton className="w-full h-[60%]" />
            <Skeleton className="w-full h-[90%]" />
            <Skeleton className="w-full h-[100%]" />
          </div>
        ) : (
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis 
                  dataKey="displayDate" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "#64748B" }} 
                  dy={10}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "#64748B" }}
                  tickFormatter={(val) => val >= 1000 ? `${val / 1000}k` : val}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderRadius: "12px",
                    border: "none",
                    boxShadow: "0 4px 15px rgba(0, 0, 0, 0.08)",
                    padding: "12px"
                  }}
                  itemStyle={{ color: "#111827", fontWeight: "bold" }}
                  labelStyle={{ color: "#64748B", marginBottom: "4px" }}
                  formatter={(value: number) => [`${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB`, "Volume"]}
                />
                <Area
                  type="monotone"
                  dataKey="volume_etb"
                  stroke="#2563EB"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorVolume)"
                  activeDot={{ r: 6, strokeWidth: 0, fill: "#2563EB" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
