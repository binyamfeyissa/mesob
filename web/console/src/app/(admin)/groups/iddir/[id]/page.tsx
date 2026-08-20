"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { fetchIddirGroupDetail, updateIddirGroupStatus, updateIddirClaimStatus, removeIddirGroupMember, reassignIddirGroupLeader, fetchGroupAuditLogs, fetchGroupDisputes } from "@/lib/api/groups";
import { exportToCSV } from "@/lib/utils/export";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import { ArrowLeft, Users, FileText, Shield, AlertTriangle, Play, Pause, Check, X, Crown, UserMinus, Activity, Download, TrendingUp, ShieldCheck } from "lucide-react";

function formatCurrency(minorAmount: number) {
  return new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB' }).format(minorAmount / 100);
}

export default function IddirGroupDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [activeTab, setActiveTab] = useState<"overview" | "members" | "claims" | "audit" | "disputes">("overview");
  const queryClient = useQueryClient();

  const { data: auditLogs, isLoading: isAuditLoading } = useQuery({
    queryKey: ["admin-group-audit-logs", id],
    queryFn: () => fetchGroupAuditLogs(id as string),
    enabled: activeTab === "audit"
  });

  const { data: disputes, isLoading: isDisputesLoading } = useQuery({
    queryKey: ["admin-group-disputes", id],
    queryFn: () => fetchGroupDisputes(id as string),
    enabled: activeTab === "disputes"
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status: string) => updateIddirGroupStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-iddir-group-detail", id] });
    }
  });

  const updateClaimStatusMutation = useMutation({
    mutationFn: ({ claimId, status }: { claimId: string, status: string }) => updateIddirClaimStatus(claimId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-iddir-group-detail", id] });
    }
  });

  const removeMemberMutation = useMutation({
    mutationFn: (userId: string) => removeIddirGroupMember(id, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-iddir-group-detail", id] });
    }
  });

  const reassignLeaderMutation = useMutation({
    mutationFn: (newLeaderId: string) => reassignIddirGroupLeader(id, newLeaderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-iddir-group-detail", id] });
    }
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-iddir-group-detail", id],
    queryFn: () => fetchIddirGroupDetail(id),
  });

  if (isLoading) {
    return (
      <div className="p-8 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-4 w-32 mb-6" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-12 w-[300px]" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 max-w-6xl mx-auto">
        <EmptyState 
          icon={Shield}
          title="Group Not Found" 
          description="The requested Iddir group could not be found or loaded."
        />
      </div>
    );
  }

  const { group, members, claims } = data;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE": return <Badge label="Active" color="green" />;
      case "PENDING": return <Badge label="Pending" color="yellow" />;
      case "SUSPENDED": return <Badge label="Suspended" color="yellow" />;
      case "CLOSED": return <Badge label="Closed" color="gray" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  const memberColumns = [
    { key: "phone_number", header: "Member / Phone Number", render: (m: any) => (
      <div className="flex flex-col">
        <span className="font-semibold text-slate-900">{m.phone_number || "No Phone"}</span>
        <Link href={`/users/${m.user_id}`} className="font-mono text-xs text-blue-600 hover:underline">
          ID: {m.user_id}
        </Link>
        {m.user_id === group.leader_id && <Badge label="Group Leader" color="blue" className="w-fit mt-1 text-[10px]" />}
      </div>
    )},
    { key: "joined_at", header: "Joined At", render: (m: any) => <span className="text-sm text-slate-600">{format(new Date(m.joined_at), "MMM d, yyyy HH:mm")}</span> },
    { key: "status", header: "Status", render: (m: any) => (
      getStatusBadge(m.status)
    )},
    { key: "actions", header: "Actions", render: (m: any) => (
      <div className="flex gap-2">
        {m.user_id !== group.leader_id && (
          <Button 
            variant="outline" 
            size="sm" 
            className="text-blue-600 border-blue-200 hover:bg-blue-50"
            onClick={() => {
              if (window.confirm("Make this member the new group leader?")) {
                reassignLeaderMutation.mutate(m.user_id);
              }
            }}
            disabled={reassignLeaderMutation.isPending}
          >
            <Crown className="w-3 h-3 mr-1" /> Make Leader
          </Button>
        )}
        <Button 
          variant="outline" 
          size="sm" 
          className="text-red-600 border-red-200 hover:bg-red-50"
          onClick={() => {
            if (window.confirm("Remove this member from the group?")) {
              removeMemberMutation.mutate(m.user_id);
            }
          }}
          disabled={removeMemberMutation.isPending}
        >
          <UserMinus className="w-3 h-3 mr-1" /> Evict
        </Button>
      </div>
    )}
  ];

  const claimColumns = [
    { key: "created_at", header: "Date", render: (c: any) => <span className="text-sm text-slate-600">{format(new Date(c.created_at), "MMM d, yyyy HH:mm")}</span> },
    { key: "claimant_phone", header: "Claimant / Phone Number", render: (c: any) => (
      <div className="flex flex-col">
        <span className="font-semibold text-slate-900">{c.claimant_phone || "Phone N/A"}</span>
        <Link href={`/users/${c.claimant_id}`} className="font-mono text-xs text-blue-600 hover:underline">
          ID: {c.claimant_id}
        </Link>
      </div>
    )},
    { key: "amount", header: "Amount", render: (c: any) => <span className="font-semibold text-slate-900">{formatCurrency(c.amount_minor)}</span> },
    { key: "reason", header: "Reason", render: (c: any) => <span className="text-sm text-slate-700">{c.reason}</span> },
    { key: "status", header: "Status", render: (c: any) => (
      <Badge 
        label={c.status} 
        color={c.status === 'APPROVED' ? 'green' : (c.status === 'REJECTED' ? 'red' : 'yellow')} 
      />
    )},
    { key: "actions", header: "Actions", render: (c: any) => (
      c.status === "PENDING" && (
        <div className="flex gap-2">
          <Button 
            variant="outline"
            size="sm"
            className="text-green-600 border-green-200 hover:bg-green-50"
            onClick={() => updateClaimStatusMutation.mutate({ claimId: c.id, status: "APPROVED" })}
            disabled={updateClaimStatusMutation.isPending}
          >
            <Check className="w-3 h-3 mr-1" /> Approve
          </Button>
          <Button 
            variant="outline"
            size="sm"
            className="text-red-600 border-red-200 hover:bg-red-50"
            onClick={() => updateClaimStatusMutation.mutate({ claimId: c.id, status: "REJECTED" })}
            disabled={updateClaimStatusMutation.isPending}
          >
            <X className="w-3 h-3 mr-1" /> Reject
          </Button>
        </div>
      )
    )}
  ];
  const auditColumns = [
    { key: "action", header: "Action", render: (l: any) => <span className="font-medium text-slate-900">{l.action}</span> },
    { key: "actor_id", header: "Actor ID", render: (l: any) => <span className="font-mono text-xs text-slate-500">{l.actor_id}</span> },
    { key: "ip", header: "IP Address", render: (l: any) => <span className="text-sm text-slate-600">{l.ip}</span> },
    { key: "created_at", header: "Date", render: (l: any) => <span className="text-sm text-slate-600">{format(new Date(l.created_at), "MMM d, yyyy HH:mm:ss")}</span> }
  ];

  const disputeColumns = [
    { key: "id", header: "Dispute ID", render: (d: any) => <span className="font-mono text-xs text-slate-500">{d.id}</span> },
    { key: "reported_by", header: "Reported By", render: (d: any) => <span className="font-mono text-xs text-slate-700">{d.reported_by}</span> },
    { key: "reason", header: "Reason", render: (d: any) => <span className="text-sm text-slate-900 font-medium">{d.reason}</span> },
    { key: "status", header: "Status", render: (d: any) => <Badge label={d.status} color={d.status === "RESOLVED" ? "green" : "yellow"} /> },
    { key: "created_at", header: "Reported Date", render: (d: any) => <span className="text-sm text-slate-600">{format(new Date(d.created_at), "MMM d, yyyy HH:mm")}</span> }
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <button 
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors mb-2"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Groups
      </button>

      {/* Header Card */}
      <Card className="bg-white border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <Shield className="w-8 h-8 text-blue-600" />
                <h1 className="text-2xl font-bold text-slate-900">{group.name}</h1>
                {getStatusBadge(group.status)}
              </div>
              <p className="text-sm text-slate-500 mt-2 font-mono">ID: {group.id}</p>
            </div>
            
            <div className="flex flex-col md:flex-row gap-6 items-end md:items-center">
              <div className="flex gap-8">
                <div className="text-right">
                  <div className="text-sm text-slate-500 mb-1 font-medium">Premium Amount</div>
                  <div className="text-xl font-bold text-slate-900">{formatCurrency(group.premium_minor)}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-slate-500 mb-1 font-medium">Members</div>
                  <div className="text-xl font-bold text-slate-900">{group.member_count}</div>
                </div>
              </div>

              <div className="flex gap-2">
                {group.status === "ACTIVE" && (
                  <Button 
                    variant="outline" 
                    className="text-orange-600 border-orange-200 hover:bg-orange-50 hover:text-orange-700 hover:border-orange-300 gap-2"
                    disabled={updateStatusMutation.isPending}
                    onClick={() => updateStatusMutation.mutate("SUSPENDED")}
                  >
                    <Pause className="w-4 h-4" />
                    Suspend
                  </Button>
                )}
                {group.status === "SUSPENDED" && (
                  <Button 
                    variant="outline" 
                    className="text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700 hover:border-green-300 gap-2"
                    disabled={updateStatusMutation.isPending}
                    onClick={() => updateStatusMutation.mutate("ACTIVE")}
                  >
                    <Play className="w-4 h-4" />
                    Activate
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("overview")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${
            activeTab === "overview" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          <FileText className="w-4 h-4" /> Overview
        </button>
        <button
          onClick={() => setActiveTab("members")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${
            activeTab === "members" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          <Users className="w-4 h-4" /> Members <span className="ml-1 py-0.5 px-2 bg-slate-100 text-slate-600 rounded-full text-xs">{members?.length || 0}</span>
        </button>
        <button
          onClick={() => setActiveTab("claims")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${
            activeTab === "claims" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          <AlertTriangle className="w-4 h-4" /> Claim History
        </button>
        <button
          onClick={() => setActiveTab("audit")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${
            activeTab === "audit" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          <Activity className="w-4 h-4" /> Audit Logs
        </button>
        <button
          onClick={() => setActiveTab("disputes")}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${
            activeTab === "disputes" ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Disputes <span className="ml-1 py-0.5 px-2 bg-slate-100 text-slate-600 rounded-full text-xs">{((disputes as any[])?.length) || 0}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-4">
        <div className="lg:col-span-12">
          {activeTab === "overview" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader className="border-b border-slate-100 bg-slate-50/50 py-4">
                  <h3 className="font-semibold text-slate-900">Group Settings</h3>
                </CardHeader>
                <CardContent className="space-y-0 p-0">
                  <div className="flex justify-between p-4 border-b border-slate-100">
                    <span className="text-sm text-slate-500">Created At</span>
                    <span className="text-sm text-slate-900 font-medium">{format(new Date(group.created_at), "MMM d, yyyy HH:mm")}</span>
                  </div>
                  <div className="flex justify-between p-4 border-b border-slate-100">
                    <span className="text-sm text-slate-500">Frequency</span>
                    <span className="text-sm text-slate-900 font-medium">{group.frequency}</span>
                  </div>
                  <div className="flex justify-between p-4 border-b border-slate-100 bg-blue-50/50">
                    <span className="text-sm font-medium text-blue-700">Expected Monthly Pool</span>
                    <span className="text-sm text-blue-700 font-bold">{formatCurrency(group.premium_minor * group.member_count)}</span>
                  </div>
                  <div className="flex flex-col p-4">
                    <span className="text-sm text-slate-500 mb-1 font-medium">Group Leader</span>
                    <div className="flex flex-col bg-slate-50 p-3 rounded border border-slate-100">
                      <span className="font-bold text-slate-900 text-sm">{group.leader_phone || "No Phone Available"}</span>
                      <Link href={`/users/${group.leader_id}`} className="text-xs text-blue-600 hover:underline font-mono mt-0.5 break-all">
                        ID: {group.leader_id}
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Group Analytics & Health Metrics */}
              <Card>
                <CardHeader className="border-b border-slate-100 bg-slate-50/50 py-4 flex flex-row items-center justify-between">
                  <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" /> Health & Claim Analytics
                  </h3>
                  <Badge label="Active Protection" color="green" />
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <div className="text-xs text-slate-500 mb-1">Collection Rate</div>
                      <div className="text-lg font-bold text-emerald-600">{data?.analytics.collection_rate.toFixed(1)}%</div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <div className="text-xs text-slate-500 mb-1">Payout On-Time</div>
                      <div className="text-lg font-bold text-blue-600">{data?.analytics.payout_on_time.toFixed(1)}%</div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <div className="text-xs text-slate-500 mb-1">Default Risk</div>
                      <div className="text-lg font-bold text-slate-900">{data?.analytics.default_risk.toFixed(1)}%</div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <div className="text-xs text-slate-500 mb-1">Active Disputes</div>
                      <div className="text-lg font-bold text-slate-900">{((disputes as any[])?.length) || 0}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "members" && (
            <Card>
              <CardHeader className="border-b border-slate-100 py-3 flex flex-row items-center justify-between">
                <h3 className="font-semibold text-slate-900 text-sm">Group Members</h3>
                {members && members.length > 0 && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => exportToCSV(`${group.name}-members`, [
                      { key: "user_id", header: "User ID" },
                      { key: "joined_at", header: "Joined At" },
                      { key: "status", header: "Status" }
                    ], members)}
                    className="gap-2 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                {members && members.length > 0 ? (
                  <Table 
                    columns={memberColumns} 
                    data={members} 
                    keyField="user_id" 
                  />
                ) : (
                  <div className="p-12">
                    <EmptyState 
                      icon={Users}
                      title="No Members Found" 
                      description="This Iddir group currently has no members."
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "claims" && (
            <Card>
              <CardHeader className="border-b border-slate-100 py-3 flex flex-row items-center justify-between">
                <h3 className="font-semibold text-slate-900 text-sm">Claim History</h3>
                {claims && claims.length > 0 && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => exportToCSV(`${group.name}-claims`, [
                      { key: "id", header: "Claim ID" },
                      { key: "claimant_id", header: "Claimant ID" },
                      { key: "amount_minor", header: "Amount" },
                      { key: "status", header: "Status" },
                      { key: "created_at", header: "Date" }
                    ], claims)}
                    className="gap-2 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                {claims && claims.length > 0 ? (
                  <Table 
                    columns={claimColumns} 
                    data={claims} 
                    keyField="id" 
                  />
                ) : (
                  <div className="p-12">
                    <EmptyState 
                      icon={AlertTriangle}
                      title="No Claims Found" 
                      description="There are no claims recorded for this group yet."
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "audit" && (
            <Card>
              <CardHeader className="border-b border-slate-100 py-3 flex flex-row items-center justify-between">
                <h3 className="font-semibold text-slate-900 text-sm">Audit Log Trail</h3>
                {auditLogs && auditLogs.length > 0 && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => exportToCSV(`${group.name}-audit-logs`, [
                      { key: "action", header: "Action" },
                      { key: "actor_id", header: "Actor ID" },
                      { key: "ip", header: "IP Address" },
                      { key: "created_at", header: "Date" }
                    ], auditLogs)}
                    className="gap-2 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                {auditLogs && auditLogs.length > 0 ? (
                  <Table 
                    columns={auditColumns} 
                    data={auditLogs} 
                    keyField="id" 
                  />
                ) : (
                  <div className="p-12">
                    <EmptyState 
                      icon={Activity}
                      title="No Audit Logs" 
                      description="There are no audit logs recorded for this group yet."
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "disputes" && (
            <Card>
              <CardHeader className="border-b border-slate-100 py-3 flex flex-row items-center justify-between">
                <h3 className="font-semibold text-slate-900 text-sm">Group Disputes & Complaints</h3>
                {disputes && disputes.length > 0 && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => exportToCSV(`${group.name}-disputes`, [
                      { key: "id", header: "Dispute ID" },
                      { key: "reported_by", header: "Reported By" },
                      { key: "reason", header: "Reason" },
                      { key: "status", header: "Status" },
                      { key: "created_at", header: "Date" }
                    ], disputes)}
                    className="gap-2 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                {disputes && disputes.length > 0 ? (
                  <Table 
                    columns={disputeColumns} 
                    data={disputes} 
                    keyField="id" 
                  />
                ) : (
                  <div className="p-12">
                    <EmptyState 
                      icon={ShieldCheck}
                      title="No Active Disputes" 
                      description="There are no disputes or complaints reported for this group."
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
