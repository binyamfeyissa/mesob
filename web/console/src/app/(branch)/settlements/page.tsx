"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { SettlementForm } from "@/features/settlements/SettlementForm";
import { Button } from "@/components/ui/Button";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { CheckCircle2, RefreshCcw, Handshake } from "lucide-react";

interface Settlement {
  id: string;
  agent_id: string;
  amount_minor: number;
  status: string;
  confirmed_at: string;
}

async function fetchSettlements(): Promise<{ data: Settlement[] }> {
  return apiFetch<{ data: Settlement[] }>("/branch/settlements");
}

export default function SettlementsPage() {
  const [settlingAgentId, setSettlingAgentId] = useState<string | null>(null);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["settlements"],
    queryFn: fetchSettlements,
  });

  const columns = [
    { key: "agent_id", header: "Agent", render: (r: Settlement) => <span className="font-mono text-slate-500 text-sm">{r.agent_id}</span> },
    { key: "amount_minor", header: "Amount", render: (r: Settlement) => <span className="font-bold text-slate-900">{(r.amount_minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB</span> },
    { key: "status", header: "Status", render: (r: Settlement) => <Badge label={r.status} color="green" /> },
    { key: "confirmed_at", header: "Confirmed", render: (r: Settlement) => <span className="text-slate-500 text-sm">{new Date(r.confirmed_at).toLocaleDateString()}</span> },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <RefreshCcw className="w-6 h-6 text-blue-600" />
            Settlements
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage and confirm agent cash settlements.</p>
        </div>
        <Button onClick={() => setSettlingAgentId("NEW")}>New Settlement</Button>
      </div>

      {settlingAgentId && (
        <Card className="max-w-md border-blue-100 shadow-md">
          <CardContent className="p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold text-slate-900">New Settlement</h2>
              <button 
                onClick={() => setSettlingAgentId(null)} 
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                &times;
              </button>
            </div>
            <SettlementForm
              agentId={settlingAgentId}
              onSuccess={() => { setSettlingAgentId(null); refetch(); }}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-6">
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : (data?.data ?? []).length === 0 ? (
            <div className="py-12">
              <EmptyState 
                icon={Handshake}
                title="No Settlements" 
                description="There are no past settlements to display." 
              />
            </div>
          ) : (
            <Table
              columns={columns as any}
              data={(data?.data ?? []) as any[]}
              keyField={"id" as any}
              emptyMessage="No settlements yet"
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
