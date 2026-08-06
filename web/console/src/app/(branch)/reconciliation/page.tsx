"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { FileBarChart2, AlertTriangle, CheckCircle2 } from "lucide-react";

interface ReconciliationReport {
  region_id: string;
  date: string;
  ledger_minor: number;
  counted_minor: number;
  variance_minor: number;
  status: "BALANCED" | "VARIANCE" | "RESOLVED";
}

export default function ReconciliationPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["reconciliation"],
    queryFn: () => apiFetch<{ data: ReconciliationReport }>("/branch/reconciliation"),
    refetchInterval: 60_000,
  });

  const r = data?.data;

  const [note, setNote] = useState("");
  const [secondAuthoriser, setSecondAuthoriser] = useState("");
  const [error, setError] = useState("");
  const [showResolve, setShowResolve] = useState(false);

  const resolveMutation = useMutation({
    mutationFn: async () => {
      if (!note || !secondAuthoriser) throw new Error("All fields are required for resolution");
      return apiFetch("/branch/reconciliation/resolve", {
        method: "POST",
        body: JSON.stringify({
          date: r?.date,
          note,
          second_authoriser_id: secondAuthoriser,
        }),
      });
    },
    onSuccess: () => {
      setShowResolve(false);
      setNote("");
      setSecondAuthoriser("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["reconciliation"] });
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FileBarChart2 className="w-6 h-6 text-blue-600" />
          Reconciliation
        </h1>
        <p className="text-sm text-slate-500 mt-1">Review physical count vs system ledger balances.</p>
      </div>

      {isLoading ? (
        <Card className="max-w-lg">
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      ) : r ? (
        <div className="max-w-xl space-y-6">
          <Card className={r.variance_minor !== 0 ? "border-red-200" : "border-green-200"}>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <span className="text-sm font-medium text-slate-500">Date</span>
                <span className="font-bold text-slate-900">{r.date}</span>
              </div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <span className="text-sm font-medium text-slate-500">Ledger Balance</span>
                <span className="font-mono font-medium text-slate-900">{(r.ledger_minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB</span>
              </div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <span className="text-sm font-medium text-slate-500">Physical Count</span>
                <span className="font-mono font-medium text-slate-900">{(r.counted_minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-base font-bold text-slate-900">Variance</span>
                <span className={`font-mono font-bold text-lg ${r.variance_minor !== 0 ? "text-red-600" : "text-green-600"}`}>
                  {(r.variance_minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB
                </span>
              </div>
              <div className="flex justify-end pt-4">
                <Badge
                  label={r.status}
                  color={r.status === "BALANCED" || r.status === "RESOLVED" ? "green" : "red"}
                />
              </div>
            </CardContent>
          </Card>

          {r.status === "VARIANCE" && !showResolve && (
            <div className="space-y-4">
              <div className="bg-red-50 border border-red-100 rounded-xl p-4 flex gap-3 text-sm font-medium text-red-800">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                <span>Variance detected. You must resolve this with a 4-eyes approval immediately.</span>
              </div>
              <Button onClick={() => setShowResolve(true)} className="w-full h-12 text-base">
                Resolve Variance
              </Button>
            </div>
          )}

          {r.status === "BALANCED" && (
            <div className="bg-green-50 border border-green-100 rounded-xl p-4 flex gap-3 text-sm font-medium text-green-800">
              <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
              <span>All balances match. No further action is required.</span>
            </div>
          )}

          {showResolve && (
            <Card className="border-red-100 shadow-lg">
              <CardContent className="p-6 space-y-6">
                <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">Resolve Variance</h2>
                  <button onClick={() => setShowResolve(false)} className="text-slate-400 hover:text-slate-600">&times;</button>
                </div>
                
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 text-sm text-amber-800">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <span className="font-bold">Attention:</span> Requires 4-eyes approval. Second authoriser cannot be the same user.
                  </div>
                </div>

                <div className="space-y-4">
                  <Input
                    label="Resolution Note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Reason for variance / action taken"
                  />

                  <Input
                    label="Second Authoriser ID"
                    value={secondAuthoriser}
                    onChange={(e) => setSecondAuthoriser(e.target.value)}
                    placeholder="Officer UUID"
                  />
                </div>

                {error && <p className="text-red-500 text-sm font-medium">{error}</p>}

                <Button
                  onClick={() => resolveMutation.mutate()}
                  disabled={resolveMutation.isPending || !note || !secondAuthoriser}
                  className="w-full"
                >
                  {resolveMutation.isPending ? "Submitting..." : "Confirm Resolution"}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <p className="text-slate-500 text-sm">No reconciliation report available for today.</p>
      )}
    </div>
  );
}
