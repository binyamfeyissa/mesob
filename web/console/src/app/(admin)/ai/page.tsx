"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Table, Column } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Bot, ShieldAlert, BrainCircuit, Activity, RefreshCw } from "lucide-react";
import { 
  getFraudAlerts, dispositionFraudAlert, 
  getScoringModels, promoteScoringModel, 
  recomputeUserScore, FraudAlert, ModelInfo 
} from "@/lib/api/ai";
import { UsersScoreTable } from "./UsersScoreTable";

export default function AIPage() {
  const [activeTab, setActiveTab] = useState<"fraud" | "scoring">("fraud");
  
  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bot className="w-6 h-6 text-blue-600" />
            AI Operations Center
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage Fraud Detection Alerts and Credit Scoring Models.</p>
        </div>
      </div>
      
      <div className="flex space-x-4 border-b border-slate-200">
        <button
          className={`pb-2 px-1 text-sm font-medium ${activeTab === "fraud" ? "border-b-2 border-blue-600 text-blue-600" : "text-slate-500 hover:text-slate-700"}`}
          onClick={() => setActiveTab("fraud")}
        >
          <div className="flex items-center gap-2"><ShieldAlert className="w-4 h-4" /> Fraud Alerts</div>
        </button>
        <button
          className={`pb-2 px-1 text-sm font-medium ${activeTab === "scoring" ? "border-b-2 border-blue-600 text-blue-600" : "text-slate-500 hover:text-slate-700"}`}
          onClick={() => setActiveTab("scoring")}
        >
          <div className="flex items-center gap-2"><BrainCircuit className="w-4 h-4" /> Scoring Models</div>
        </button>
      </div>
      
      {activeTab === "fraud" && <FraudAlertsSection />}
      {activeTab === "scoring" && <ScoringModelsSection />}
    </div>
  );
}

function FraudAlertsSection() {
  const queryClient = useQueryClient();
  const { data: alerts, isLoading } = useQuery({
    queryKey: ["fraud-alerts"],
    queryFn: () => getFraudAlerts()
  });

  const dispositionMutation = useMutation({
    mutationFn: (vars: { id: string, disposition: string, note: string }) => 
      dispositionFraudAlert(vars.id, vars.disposition, vars.note),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["fraud-alerts"] }),
  });

  const handleDisposition = (id: string, disposition: string) => {
    const note = prompt(`Enter a note for disposition ${disposition}:`);
    if (note !== null) {
      dispositionMutation.mutate({ id, disposition, note });
    }
  };

  const getSeverityBadge = (severity: number) => {
    if (severity >= 80) return <Badge label={`High (${severity})`} color="red" />;
    if (severity >= 50) return <Badge label={`Medium (${severity})`} color="yellow" />;
    return <Badge label={`Low (${severity})`} color="gray" />;
  };

  const columns: Column<FraudAlert>[] = [
    { key: "transaction_id", header: "Transaction ID" },
    { key: "user_id", header: "User ID" },
    { key: "rule_triggered", header: "Rule Triggered" },
    { 
      key: "severity", 
      header: "Severity",
      render: (a) => getSeverityBadge(a.severity)
    },
    {
      key: "status",
      header: "Status",
      render: (a) => <Badge label={a.status} color={a.status === "OPEN" ? "blue" : "gray"} />
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (a) => a.status === "OPEN" ? (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="secondary" onClick={() => handleDisposition(a.id, "CLEAR")}>Clear</Button>
          <Button size="sm" onClick={() => handleDisposition(a.id, "CONFIRM")}>Confirm</Button>
          <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white" onClick={() => handleDisposition(a.id, "ESCALATE_SAR")}>Escalate SAR</Button>
        </div>
      ) : (
        <span className="text-xs text-slate-500 uppercase">{a.disposition}</span>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Open Fraud Alerts" subtitle="Review flagged transactions and set dispositions." />
        <CardContent className="p-0">
          <Table columns={columns} data={alerts || []} keyField="id" loading={isLoading} emptyMessage="No fraud alerts found." />
        </CardContent>
      </Card>
    </div>
  );
}

function ScoringModelsSection() {
  const queryClient = useQueryClient();
  const { data: models, isLoading } = useQuery({
    queryKey: ["scoring-models"],
    queryFn: () => getScoringModels()
  });

  const promoteMutation = useMutation({
    mutationFn: (vars: { version: string, canaryPct: number, authoriserId: string }) => 
      promoteScoringModel(vars.version, vars.canaryPct, vars.authoriserId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["scoring-models"] }),
  });

  const handlePromote = (version: string) => {
    const canaryPctStr = prompt("Enter Canary Percentage (0-100):", "10");
    if (!canaryPctStr) return;
    const authoriserId = prompt("Enter Second Authoriser ID (4-eyes principle):");
    if (!authoriserId) return;
    
    promoteMutation.mutate({ 
      version, 
      canaryPct: parseInt(canaryPctStr), 
      authoriserId 
    });
  };

  const getStatusBadge = (status: string) => {
    if (status === "PRODUCTION") return <Badge label="Production" color="green" />;
    if (status === "CANARY") return <Badge label="Canary" color="blue" />;
    return <Badge label={status} color="gray" />;
  };

  const columns: Column<ModelInfo>[] = [
    { key: "version", header: "Version", render: (m) => <span className="font-mono font-medium">{m.version}</span> },
    { key: "status", header: "Status", render: (m) => getStatusBadge(m.status) },
    { key: "auc", header: "AUC Score", render: (m) => m.auc != null ? m.auc.toFixed(4) : "-" },
    { key: "fairness_score", header: "Fairness Score", render: (m) => m.fairness_score != null ? m.fairness_score.toFixed(4) : "-" },
    { key: "canary_pct", header: "Canary %", render: (m) => m.canary_pct ? `${m.canary_pct}%` : "-" },
    { key: "deployed_at", header: "Deployed At", render: (m) => new Date(m.deployed_at).toLocaleString() },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (m) => m.status !== "PRODUCTION" && (
        <Button size="sm" onClick={() => handlePromote(m.version)}>Promote</Button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Scoring Models" subtitle="Manage machine learning models used for credit scoring." />
        <CardContent className="p-0">
          <Table columns={columns} data={models || []} keyField="version" loading={isLoading} emptyMessage="No models found." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="User Scores" subtitle="Real-time credit scores and reasoning for users." />
        <CardContent className="p-0">
          <UsersScoreTable />
        </CardContent>
      </Card>
      
      <TestRescoreSection />
    </div>
  );
}

function TestRescoreSection() {
  const [userId, setUserId] = useState("");
  const [result, setResult] = useState<any>(null);
  
  const rescoreMutation = useMutation({
    mutationFn: () => recomputeUserScore(userId, true),
    onSuccess: (data) => setResult(data),
    onError: (err: any) => setResult({ error: err.message })
  });

  return (
    <Card>
      <CardHeader title="Test User Score Recalculation" subtitle="Manually trigger a score recalculation for a user bypassing cache." />
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center gap-4">
          <input 
            type="text" 
            placeholder="User ID (UUID)" 
            className="flex-1 px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          />
          <Button disabled={!userId || rescoreMutation.isPending} onClick={() => rescoreMutation.mutate()}>
            {rescoreMutation.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Recompute Score"}
          </Button>
        </div>
        
        {result && (
          <div className="mt-4 p-4 bg-slate-900 rounded-lg text-slate-300 font-mono text-sm overflow-x-auto">
            <pre>{JSON.stringify(result, null, 2)}</pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
