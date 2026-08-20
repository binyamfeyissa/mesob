"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  ArrowLeft, 
  Wallet, 
  TrendingUp, 
  Users, 
  Layers, 
  CreditCard, 
  Activity, 
  ShieldCheck, 
  Lock, 
  Unlock, 
  MapPin, 
  Phone, 
  Building2,
  DollarSign,
  UserCheck
} from "lucide-react";
import { fetchAgentDetail, updateAgentStatus, approveAgentKYC, processAgentPayout, AgentDetailResponse } from "@/lib/api/agents";
import { Card, CardHeader, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Table } from "@/components/ui/Table";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";

export default function AgentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const agentId = (params?.id as string) || "";

  const [activeTab, setActiveTab] = useState<"transactions" | "onboarded" | "groups" | "payouts" | "logs">("transactions");
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const { data: detailData, isLoading, error } = useQuery<AgentDetailResponse>({
    queryKey: ["admin-agent-detail", agentId],
    queryFn: () => fetchAgentDetail(agentId),
    enabled: Boolean(agentId),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ status }: { status: string }) => updateAgentStatus(agentId, status),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-agent-detail", agentId] });
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      setFeedbackMsg({ type: "success", text: `Agent status updated to ${variables.status}` });
      setTimeout(() => setFeedbackMsg(null), 4000);
    },
    onError: (err: any) => {
      setFeedbackMsg({ type: "error", text: err?.message || "Failed to update agent status" });
    },
  });

  const approveKycMutation = useMutation({
    mutationFn: () => approveAgentKYC(agentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agent-detail", agentId] });
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      setFeedbackMsg({ type: "success", text: "Agent KYC approved successfully!" });
      setTimeout(() => setFeedbackMsg(null), 4000);
    },
    onError: (err: any) => {
      setFeedbackMsg({ type: "error", text: err?.message || "Failed to approve KYC" });
    },
  });

  const processPayoutMutation = useMutation({
    mutationFn: (payoutId: string) => processAgentPayout(agentId, payoutId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agent-detail", agentId] });
      setFeedbackMsg({ type: "success", text: "Payout processed successfully!" });
      setTimeout(() => setFeedbackMsg(null), 4000);
    },
    onError: (err: any) => {
      setFeedbackMsg({ type: "error", text: err?.message || "Failed to process payout" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48 rounded-lg" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !detailData?.agent) {
    return (
      <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => router.push("/system-agents")} 
          className="gap-2 border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Agents Network
        </Button>
        <Card className="border-slate-200 p-8">
          <EmptyState title="Agent Not Found" description="The requested agent details could not be found or retrieved from the server." />
        </Card>
      </div>
    );
  }

  // Extract real backend agent & sub-data arrays without demo fallbacks
  const agent = detailData.agent;
  const walletBalance = typeof agent.wallet_balance === "number" 
    ? agent.wallet_balance 
    : (agent.balance_minor ? agent.balance_minor / 100 : 0);

  const totalEarnings = detailData.total_earnings || 0;
  const transactions = detailData.transactions || [];
  const onboardedUsers = detailData.onboarded_users || [];
  const groupsCreated = detailData.groups_created || [];
  const payoutRequests = detailData.payout_requests || [];
  const actionLogs = detailData.action_logs || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE": return <Badge label="Active" color="green" />;
      case "PENDING_KYC": 
      case "PENDING": return <Badge label="Pending KYC" color="yellow" />;
      case "SUSPENDED": return <Badge label="Suspended" color="red" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  // Table Columns Setup
  const txnColumns = [
    { key: "id", header: "Txn ID", render: (t: any) => <span className="font-mono text-xs text-slate-500">{t.id}</span> },
    { key: "type", header: "Type", render: (t: any) => <span className="font-medium text-slate-900">{t.type}</span> },
    { key: "direction", header: "Direction", render: (t: any) => (
        <Badge label={t.direction || "CREDIT"} color={t.direction === "DEBIT" ? "red" : "green"} />
      )
    },
    { key: "amount", header: "Amount", render: (t: any) => (
        <span className="font-mono font-semibold text-slate-900">
          ETB {((t.amount_minor || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}
        </span>
      ) 
    },
    { key: "status", header: "Status", render: (t: any) => <Badge label={t.status || "COMPLETED"} color="green" /> },
    { key: "created_at", header: "Date", render: (t: any) => <span className="text-xs text-slate-500">{t.created_at ? new Date(t.created_at).toLocaleString() : "-"}</span> },
  ];

  const userColumns = [
    { key: "msisdn", header: "Phone Number", render: (u: any) => <span className="font-mono font-medium text-slate-900">{u.msisdn}</span> },
    { key: "full_name", header: "Full Name", render: (u: any) => <span className="text-slate-800">{u.full_name}</span> },
    { key: "kyc_tier", header: "KYC Tier", render: (u: any) => <Badge label={`Tier ${u.kyc_tier ?? 1}`} color="blue" /> },
    { key: "status", header: "Status", render: (u: any) => <Badge label={u.status || "ACTIVE"} color="green" /> },
    { key: "created_at", header: "Onboarded Date", render: (u: any) => <span className="text-xs text-slate-500">{u.created_at ? new Date(u.created_at).toLocaleDateString() : "-"}</span> },
  ];

  const groupColumns = [
    { key: "name", header: "Group Name", render: (g: any) => <span className="font-semibold text-slate-900">{g.name}</span> },
    { key: "type", header: "Type", render: (g: any) => <Badge label={g.type} color={g.type === "IQUB" ? "blue" : "purple"} /> },
    { key: "member_count", header: "Members", render: (g: any) => <span className="text-slate-700">{g.member_count} members</span> },
    { key: "pool", header: "Contribution / Pool", render: (g: any) => (
        <span className="font-mono font-semibold text-slate-900">
          ETB {((g.amount_minor || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}
        </span>
      )
    },
    { key: "status", header: "Status", render: (g: any) => <Badge label={g.status || "ACTIVE"} color="green" /> },
    { key: "created_at", header: "Created Date", render: (g: any) => <span className="text-xs text-slate-500">{g.created_at ? new Date(g.created_at).toLocaleDateString() : "-"}</span> },
  ];

  const payoutColumns = [
    { key: "id", header: "Settlement ID", render: (p: any) => <span className="font-mono text-xs text-slate-500">{p.id}</span> },
    { key: "amount", header: "Amount Paid", render: (p: any) => (
        <span className="font-mono font-semibold text-slate-900">
          ETB {((p.amount_minor || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}
        </span>
      )
    },
    { key: "authorised_by", header: "Authorised By", render: (p: any) => <span className="text-sm text-slate-700">{p.authorised_by}</span> },
    { key: "status", header: "Status", render: (p: any) => <Badge label={p.confirmed_at ? "CONFIRMED" : "PENDING"} color={p.confirmed_at ? "green" : "yellow"} /> },
    { key: "created_at", header: "Request Date", render: (p: any) => <span className="text-xs text-slate-500">{p.created_at ? new Date(p.created_at).toLocaleString() : "-"}</span> },
    { 
      key: "actions", 
      header: "", 
      render: (p: any) => !p.confirmed_at ? (
        <Button 
          variant="primary"
          size="sm" 
          className="bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
          onClick={() => {
            if(window.confirm("Are you sure you want to process this payout? The amount will be transferred to the agent's clearing account.")) {
              processPayoutMutation.mutate(p.id);
            }
          }}
          disabled={processPayoutMutation.isPending}
        >
          {processPayoutMutation.isPending ? "Processing..." : "Process Payout"}
        </Button>
      ) : null 
    },
  ];

  const logColumns = [
    { key: "action", header: "Action Event", render: (l: any) => <span className="font-semibold text-slate-900">{l.action}</span> },
    { key: "details", header: "Details", render: (l: any) => <span className="text-sm text-slate-700">{l.details}</span> },
    { key: "ip", header: "IP Address", render: (l: any) => <span className="font-mono text-xs text-slate-500">{l.ip}</span> },
    { key: "created_at", header: "Timestamp", render: (l: any) => <span className="text-xs text-slate-500">{l.created_at ? new Date(l.created_at).toLocaleString() : "-"}</span> },
  ];

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 pb-20">
      {/* Back Button & Feedback */}
      <div className="flex items-center justify-between">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => router.push("/system-agents")} 
          className="gap-2 border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Agents Network
        </Button>
      </div>

      {feedbackMsg && (
        <div className={`p-4 rounded-xl text-sm font-medium border ${
          feedbackMsg.type === "success" ? "bg-green-50 text-green-800 border-green-200" : "bg-red-50 text-red-800 border-red-200"
        }`}>
          {feedbackMsg.text}
        </div>
      )}

      {/* Main Agent Banner */}
      <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-inner">
            <Building2 className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{agent.business_name || "Agent Enterprise"}</h1>
              {getStatusBadge(agent.status)}
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-500">
              <span className="flex items-center gap-1.5"><UserCheck className="w-4 h-4 text-slate-400" /> Owner: <strong>{agent.owner_name || "Agent Owner"}</strong></span>
              <span className="flex items-center gap-1.5"><Phone className="w-4 h-4 text-slate-400" /> <span className="font-mono">{agent.phone || "-"}</span></span>
              <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-slate-400" /> {agent.region || "Region N/A"}</span>
              <span className="flex items-center gap-1.5"><Building2 className="w-4 h-4 text-slate-400" /> TIN: <span className="font-mono font-semibold">{agent.tin || "-"}</span></span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-slate-400" /> FAN: <span className="font-mono font-semibold">{agent.national_id || "-"}</span></span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {(agent.status === "PENDING_KYC" || agent.status === "PENDING") && (
            <Button 
              variant="primary" 
              size="sm" 
              className="bg-green-600 hover:bg-green-700 text-white gap-2"
              disabled={approveKycMutation.isPending}
              onClick={() => approveKycMutation.mutate()}
            >
              <ShieldCheck className="w-4 h-4" /> Approve Agent KYC
            </Button>
          )}

          {agent.status === "ACTIVE" ? (
            <Button 
              variant="outline" 
              size="sm" 
              className="border-red-200 text-red-600 hover:bg-red-50 gap-2"
              disabled={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate({ status: "SUSPENDED" })}
            >
              <Lock className="w-4 h-4" /> Suspend Agent
            </Button>
          ) : agent.status === "SUSPENDED" && (
            <Button 
              variant="outline" 
              size="sm" 
              className="border-green-200 text-green-600 hover:bg-green-50 gap-2"
              disabled={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate({ status: "ACTIVE" })}
            >
              <Unlock className="w-4 h-4" /> Activate Agent
            </Button>
          )}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Float Balance</span>
              <div className="bg-blue-50 p-2 rounded-xl text-blue-600">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xl font-bold font-mono text-slate-900">
              ETB {walletBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-slate-400 mt-1">Available Liquidity Float</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Platform Earnings</span>
              <div className="bg-emerald-50 p-2 rounded-xl text-emerald-600">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xl font-bold font-mono text-emerald-600">
              ETB {totalEarnings.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-slate-400 mt-1">Total Platform Commission</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Onboarded Users</span>
              <div className="bg-indigo-50 p-2 rounded-xl text-indigo-600">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xl font-bold text-slate-900">{onboardedUsers.length}</p>
            <p className="text-xs text-slate-400 mt-1">Directly Onboarded</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Groups Created</span>
              <div className="bg-purple-50 p-2 rounded-xl text-purple-600">
                <Layers className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xl font-bold text-slate-900">{groupsCreated.length}</p>
            <p className="text-xs text-slate-400 mt-1">Iqub & Iddir Groups</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Payout Requests</span>
              <div className="bg-amber-50 p-2 rounded-xl text-amber-600">
                <CreditCard className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xl font-bold text-slate-900">{payoutRequests.length}</p>
            <p className="text-xs text-slate-400 mt-1">Settlements Processed</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab("transactions")}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === "transactions" ? "border-blue-600 text-blue-600 font-semibold" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <CreditCard className="w-4 h-4" /> Transactions ({transactions.length})
        </button>

        <button
          onClick={() => setActiveTab("onboarded")}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === "onboarded" ? "border-blue-600 text-blue-600 font-semibold" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="w-4 h-4" /> Onboarded Users ({onboardedUsers.length})
        </button>

        <button
          onClick={() => setActiveTab("groups")}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === "groups" ? "border-blue-600 text-blue-600 font-semibold" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Layers className="w-4 h-4" /> Groups Created ({groupsCreated.length})
        </button>

        <button
          onClick={() => setActiveTab("payouts")}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === "payouts" ? "border-blue-600 text-blue-600 font-semibold" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <DollarSign className="w-4 h-4" /> Earnings & Payouts ({payoutRequests.length})
        </button>

        <button
          onClick={() => setActiveTab("logs")}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === "logs" ? "border-blue-600 text-blue-600 font-semibold" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Activity className="w-4 h-4" /> Action Logs ({actionLogs.length})
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === "transactions" && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader title="Agent Float & Transaction History" subtitle="Ledger entries for float top-ups, payouts, and user transactions" />
          <CardContent className="p-0">
            <Table columns={txnColumns as any} data={transactions as any} keyField="id" emptyMessage="No transactions found for this agent" />
          </CardContent>
        </Card>
      )}

      {activeTab === "onboarded" && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader title="Directly Onboarded Users" subtitle="Customers registered and verified by this agent" />
          <CardContent className="p-0">
            <Table columns={userColumns as any} data={onboardedUsers as any} keyField="id" emptyMessage="No onboarded users recorded yet" />
          </CardContent>
        </Card>
      )}

      {activeTab === "groups" && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader title="Iqub & Iddir Groups Created" subtitle="Savings and social welfare groups initiated by this agent" />
          <CardContent className="p-0">
            <Table columns={groupColumns as any} data={groupsCreated as any} keyField="id" emptyMessage="No groups created by this agent" />
          </CardContent>
        </Card>
      )}

      {activeTab === "payouts" && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader title="Earnings & Settlement Requests" subtitle="Platform commission payouts and branch settlement requests" />
          <CardContent className="p-0">
            <Table columns={payoutColumns as any} data={payoutRequests as any} keyField="id" emptyMessage="No settlement requests recorded" />
          </CardContent>
        </Card>
      )}

      {activeTab === "logs" && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader title="Agent Audit & Action Logs" subtitle="System activity, authentication, and administrative actions" />
          <CardContent className="p-0">
            <Table columns={logColumns as any} data={actionLogs as any} keyField="id" emptyMessage="No action logs recorded" />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
