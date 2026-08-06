"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Table } from "@/components/ui/Table";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Scale, MessageSquareWarning } from "lucide-react";

interface Dispute {
  id: string;
  transaction_id: string;
  reason: string;
  status: string;
  created_at: string;
}

export default function DisputesPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Dispute | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  
  const [txId, setTxId] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["disputes"],
    queryFn: () => apiFetch<{ data: Dispute[] }>("/branch/disputes"),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!txId || !reason) throw new Error("Missing required fields");
      return apiFetch("/branch/disputes", {
        method: "POST",
        body: JSON.stringify({ transaction_id: txId, reason }),
      });
    },
    onSuccess: () => {
      setShowCreate(false);
      setTxId("");
      setReason("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["disputes"] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const resolveMutation = useMutation({
    mutationFn: async (decision: "REFUND" | "DENY") => {
      if (!note) throw new Error("Resolution note is required");
      return apiFetch(`/branch/disputes/${selected?.id}/resolve`, {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      });
    },
    onSuccess: () => {
      setSelected(null);
      setNote("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["disputes"] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const columns = [
    { key: "transaction_id", header: "Transaction", render: (r: Dispute) => <span className="font-mono text-slate-500 text-sm">{r.transaction_id}</span> },
    { key: "reason", header: "Reason", render: (r: Dispute) => <span className="font-semibold text-slate-900">{r.reason}</span> },
    { key: "status", header: "Status", render: (r: Dispute) => <Badge label={r.status} color={r.status === "OPEN" ? "amber" : "gray"} /> },
    { key: "created_at", header: "Raised", render: (r: Dispute) => <span className="text-slate-500 text-sm">{new Date(r.created_at).toLocaleDateString()}</span> },
    {
      key: "actions", header: "", className: "text-right",
      render: (r: Dispute) => (
        r.status === "OPEN" && (
          <Button size="sm" variant="secondary" onClick={() => { setSelected(r); setShowCreate(false); setError(""); }}>Review</Button>
        )
      ),
    },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Scale className="w-6 h-6 text-blue-600" />
            Disputes
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage and resolve transaction disputes.</p>
        </div>
        <Button onClick={() => { setShowCreate(true); setSelected(null); setError(""); }}>New Dispute</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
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
                    icon={MessageSquareWarning}
                    title="No Open Disputes" 
                    description="Everything is running smoothly." 
                  />
                </div>
              ) : (
                <Table 
                  columns={columns as any} 
                  data={(data?.data ?? []) as any[]} 
                  keyField={"id" as any} 
                  emptyMessage="No open disputes" 
                />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {showCreate && (
            <Card className="border-blue-100 shadow-md">
              <CardContent className="p-6 space-y-6">
                <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">New Dispute</h2>
                  <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">&times;</button>
                </div>
                
                <div className="space-y-4">
                  <Input label="Transaction ID" value={txId} onChange={e => setTxId(e.target.value)} />
                  <Input label="Reason for Dispute" value={reason} onChange={e => setReason(e.target.value)} />
                </div>

                {error && <p className="text-red-500 text-sm font-medium">{error}</p>}
                
                <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !txId || !reason} className="w-full">
                  {createMutation.isPending ? "Creating..." : "Submit Dispute"}
                </Button>
              </CardContent>
            </Card>
          )}

          {selected && (
            <Card className="border-blue-100 shadow-md">
              <CardContent className="p-6 space-y-6">
                <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">Resolve Dispute</h2>
                  <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">&times;</button>
                </div>
                
                <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Transaction ID</span>
                    <span className="font-mono text-sm text-slate-900">{selected.transaction_id}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-slate-500 uppercase">Issue</span>
                    <span className="font-semibold text-slate-900">{selected.reason}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <Input label="Resolution Note" value={note} onChange={e => setNote(e.target.value)} placeholder="Provide context..." />
                  {error && <p className="text-red-500 text-sm font-medium">{error}</p>}
                  
                  <div className="flex gap-3 pt-2">
                    <Button onClick={() => resolveMutation.mutate("REFUND")} disabled={resolveMutation.isPending || !note} className="flex-1">
                      Refund
                    </Button>
                    <Button variant="danger" onClick={() => resolveMutation.mutate("DENY")} disabled={resolveMutation.isPending || !note} className="flex-1">
                      Deny
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
