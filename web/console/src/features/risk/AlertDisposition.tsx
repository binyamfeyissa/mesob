"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Card, CardContent } from "@/components/ui/Card";

interface Alert {
  alert_id: string;
  severity: string;
  rule: string;
  transaction_id: string;
  status: string;
}

interface AlertDispositionProps {
  alert: Alert;
  onDone: () => void;
}

type Disposition = "FALSE_POSITIVE" | "TRUE_POSITIVE" | "ESCALATE";

export function AlertDisposition({ alert, onDone }: AlertDispositionProps) {
  const [disposition, setDisposition] = useState<Disposition | null>(null);
  const [note, setNote] = useState("");
  const [investigatorId, setInvestigatorId] = useState("");
  const [showSarForm, setShowSarForm] = useState(false);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (d: Disposition) =>
      apiFetch(`/fraud/alerts/${alert.alert_id}/disposition`, {
        method: "POST",
        body: JSON.stringify({ disposition: d, note }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-risk-alerts"] });
      onDone();
    },
  });

  const sarMutation = useMutation({
    mutationFn: () => {
      if (!note || !investigatorId) throw new Error("Narrative and Investigator ID required for SAR");
      return apiFetch("/admin/sar", {
        method: "POST",
        body: JSON.stringify({
          alert_id: alert.alert_id,
          narrative: note,
          investigator_id: investigatorId,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-risk-alerts"] });
      onDone();
    },
  });

  const severityColor = alert.severity === "HIGH" ? "red" : alert.severity === "MEDIUM" ? "yellow" : "gray";

  return (
    <Card className="shadow-lg border-slate-200">
      <CardContent className="p-6 space-y-6">
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div>
            <p className="font-semibold text-slate-900 font-mono text-sm tracking-tight">{alert.rule}</p>
            <p className="text-xs text-slate-500 mt-1.5">Txn: <span className="font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">{alert.transaction_id}</span></p>
          </div>
          <Badge label={alert.severity} color={severityColor as any} />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Investigation Notes <span className="text-slate-400 font-normal">(Required for SAR)</span></label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
            placeholder="Add investigation notes..."
          />
        </div>

        <div className="flex flex-wrap gap-3">
          {!showSarForm ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => mutation.mutate("FALSE_POSITIVE")}
                disabled={mutation.isPending}
              >
                Clear
              </Button>
              <Button
                size="sm"
                onClick={() => mutation.mutate("TRUE_POSITIVE")}
                disabled={mutation.isPending}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                Confirm Fraud
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setShowSarForm(true)}
              >
                Escalate SAR
              </Button>
            </>
          ) : (
            <div className="w-full space-y-4 pt-4 border-t border-slate-100">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800 flex items-start gap-3">
                <span className="font-bold shrink-0">Warning:</span>
                <p>Generating a Suspicious Activity Report (SAR) will file an official report with the regulatory body. This action cannot be undone.</p>
              </div>
              
              <Input
                label="Investigator ID"
                value={investigatorId}
                onChange={(e) => setInvestigatorId(e.target.value)}
                placeholder="UUID of the investigator"
              />
              
              <div className="flex gap-3 pt-2">
                <Button
                  variant="danger"
                  onClick={() => sarMutation.mutate()}
                  disabled={sarMutation.isPending || !note || !investigatorId}
                  className="flex-1"
                >
                  {sarMutation.isPending ? "Generating..." : "Submit SAR"}
                </Button>
                <Button variant="secondary" onClick={() => setShowSarForm(false)}>
                  Cancel
                </Button>
              </div>
              {sarMutation.isError && (
                <p className="text-red-500 text-sm font-medium">{String(sarMutation.error)}</p>
              )}
            </div>
          )}
        </div>

        {mutation.isError && (
          <p className="text-red-500 text-sm font-medium">{String(mutation.error)}</p>
        )}
      </CardContent>
    </Card>
  );
}
