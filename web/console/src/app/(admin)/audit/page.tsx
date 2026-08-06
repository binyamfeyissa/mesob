"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Table } from "@/components/ui/Table";
import { Input } from "@/components/ui/Input";
import { Card, CardContent } from "@/components/ui/Card";
import { Search } from "lucide-react";

interface AuditEntry {
  id: string;
  actor_id: string;
  actor_role: string;
  action: string;
  target: string;
  channel: string;
  ip: string;
  created_at: string;
}

export default function AuditPage() {
  const [actorId, setActorId] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const params = new URLSearchParams();
  if (actorId) params.set("actor_id", actorId);
  if (action) params.set("action", action);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  params.set("limit", "50");

  const { data, isLoading } = useQuery({
    queryKey: ["audit", actorId, action, from, to],
    queryFn: () => apiFetch<{ data: AuditEntry[] }>(`/admin/audit?${params}`),
    refetchInterval: 30_000,
  });

  const columns = [
    { key: "created_at", header: "Time", render: (r: AuditEntry) => <span className="text-slate-500 font-medium text-sm">{new Date(r.created_at).toLocaleString()}</span> },
    { key: "actor_role", header: "Role", render: (r: AuditEntry) => <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-1 rounded-md text-xs">{r.actor_role}</span> },
    { key: "action", header: "Action", render: (r: AuditEntry) => <span className="font-semibold text-slate-900">{r.action}</span> },
    { key: "target", header: "Target", render: (r: AuditEntry) => <span className="font-mono text-slate-500 text-xs">{r.target}</span> },
    { key: "channel", header: "Channel" },
    { key: "ip", header: "IP", render: (r: AuditEntry) => <span className="font-mono text-slate-500 text-xs">{r.ip}</span> },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
        <p className="text-sm text-slate-500 mt-1">Monitor and trace system events across all services.</p>
      </div>

      <Card className="mb-6 bg-slate-50 border-dashed border-slate-300">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Search className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-700">Filter Records</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Input label="Actor ID" value={actorId} onChange={(e) => setActorId(e.target.value)} placeholder="UUID" className="bg-white" />
            <Input label="Action" value={action} onChange={(e) => setAction(e.target.value)} placeholder="e.g. KYC_APPROVE" className="bg-white" />
            <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="bg-white" />
            <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="bg-white" />
          </div>
        </CardContent>
      </Card>

      <Table
        columns={columns as any}
        data={(data?.data ?? []) as any[]}
        keyField={"id" as any}
        emptyMessage="No audit entries found matching the criteria."
        loading={isLoading}
      />
    </div>
  );
}
