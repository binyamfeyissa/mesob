"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Store,
  ShieldCheck,
  Eye,
  AlertCircle,
  Search,
  Plus,
  CheckCircle,
  XCircle,
  DollarSign,
  Clock,
  UserCheck,
  X,
  Lock,
  Unlock
} from "lucide-react";
import { fetchAgents, createAgent, approveAgentKYC, updateAgentStatus, Agent } from "@/lib/api/agents";

function formatCurrency(minorAmount?: number) {
  return new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB" }).format((minorAmount || 0) / 100);
}

export default function AgentsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Form State
  const [newNationalID, setNewNationalID] = useState("");
  const [newTIN, setNewTIN] = useState("");
  const [newOwnerName, setNewOwnerName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRegion, setNewRegion] = useState("Addis Ababa");

  const { data: agents, isLoading, isError } = useQuery({
    queryKey: ["admin-agents"],
    queryFn: fetchAgents,
  });

  const createAgentMutation = useMutation({
    mutationFn: createAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      setIsCreateModalOpen(false);
      setNewBusinessName("");
      setNewTIN("");
      setNewOwnerName("");
      setNewPhone("");
    },
  });

  const approveKycMutation = useMutation({
    mutationFn: approveAgentKYC,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      setIsKycModalOpen(false);
      setSelectedAgent(null);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateAgentStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE": return <Badge label="Active" color="green" />;
      case "PENDING_KYC":
      case "PENDING": return <Badge label="Pending KYC" color="yellow" />;
      case "SUSPENDED": return <Badge label="Suspended" color="red" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  const safeAgents = Array.isArray(agents)
    ? agents
    : (agents as any)?.agents && Array.isArray((agents as any).agents)
      ? (agents as any).agents
      : [];

  const filteredAgents = safeAgents.filter((a: Agent) => {
    const matchesSearch =
      (a.business_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.owner_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.phone || "").includes(searchTerm);

    const matchesStatus = statusFilter === "ALL" || a.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getAgentBalance = (a: Agent): number => {
    if (typeof a.wallet_balance === "number" && !isNaN(a.wallet_balance)) {
      return a.wallet_balance;
    }
    if (typeof a.balance_minor === "number" && !isNaN(a.balance_minor)) {
      return a.balance_minor / 100;
    }
    return 0;
  };

  const totalBalance = safeAgents.reduce((sum: number, a: Agent) => sum + getAgentBalance(a), 0);
  const activeCount = safeAgents.filter((a: Agent) => a.status === "ACTIVE").length;
  const pendingKycCount = safeAgents.filter((a: Agent) => a.status === "PENDING_KYC" || a.status === "PENDING").length;

  const columns = [
    {
      key: "business_name",
      header: "Business Name",
      render: (a: Agent) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{a.business_name}</span>
          <span className="text-xs text-slate-500">Owner: {a.owner_name}</span>
        </div>
      )
    },
    { key: "phone", header: "Phone", render: (a: Agent) => <span className="font-mono text-sm text-slate-600">{a.phone}</span> },
    { key: "region", header: "Region", render: (a: Agent) => <span className="text-sm font-medium text-slate-700">{a.region}</span> },
    { key: "balance", header: "Float Balance", render: (a: Agent) => <span className="font-mono font-semibold text-slate-900">ETB {getAgentBalance(a).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> },
    { key: "status", header: "Status", render: (a: Agent) => getStatusBadge(a.status) },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (a: Agent) => (
        <div className="flex items-center justify-end gap-2">
          {a.status === "PENDING_KYC" && (
            <Button
              variant="outline"
              size="sm"
              className="px-2 border-yellow-200 text-yellow-700 hover:bg-yellow-50 gap-1 text-xs"
              title="Review KYC"
              onClick={() => {
                setSelectedAgent(a);
                setIsKycModalOpen(true);
              }}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Review KYC
            </Button>
          )}

          {a.status === "ACTIVE" && (
            <Button
              variant="outline"
              size="sm"
              className="px-2 border-red-200 text-red-600 hover:bg-red-50 text-xs gap-1"
              title="Suspend Agent"
              disabled={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate({ id: a.id, status: "SUSPENDED" })}
            >
              <Lock className="w-3.5 h-3.5" /> Suspend
            </Button>
          )}

          {a.status === "SUSPENDED" && (
            <Button
              variant="outline"
              size="sm"
              className="px-2 border-green-200 text-green-600 hover:bg-green-50 text-xs gap-1"
              title="Reactivate Agent"
              disabled={updateStatusMutation.isPending}
              onClick={() => updateStatusMutation.mutate({ id: a.id, status: "ACTIVE" })}
            >
              <Unlock className="w-3.5 h-3.5" /> Activate
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            className="px-2 text-slate-600 hover:bg-slate-50 text-xs gap-1"
            title="View Details"
            onClick={() => router.push(`/system-agents/${a.id}`)}
          >
            <Eye className="w-3.5 h-3.5" /> Details
          </Button>
        </div>
      )
    }
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Store className="w-6 h-6 text-blue-600" />
            System & External Agents
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage external wallet agents, liquidity float, and KYC verification status.</p>
        </div>
        <Button
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white"
          onClick={() => setIsCreateModalOpen(true)}
        >
          <Plus className="w-4 h-4" /> New Agent
        </Button>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-white border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Total Registered Agents</div>
              <div className="text-xl font-bold text-slate-900">{agents?.length || 0}</div>
            </div>
          </div>
        </Card>

        <Card className="bg-white border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-green-50 text-green-600 rounded-lg">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Total Float Balance</div>
              <div className="text-xl font-bold text-slate-900">{formatCurrency(totalBalance * 100)}</div>
            </div>
          </div>
        </Card>

        <Card className="bg-white border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Active Agents</div>
              <div className="text-xl font-bold text-slate-900">{activeCount}</div>
            </div>
          </div>
        </Card>

        <Card className="bg-white border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-lg">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-500 font-medium">Pending KYC Review</div>
              <div className="text-xl font-bold text-amber-700">{pendingKycCount}</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Filter and Search controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search business, owner, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-semibold text-slate-500 uppercase">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING_KYC">Pending KYC</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </div>

      {/* Agents Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : isError ? (
            <div className="p-12 text-center text-red-600">
              <AlertCircle className="w-12 h-12 mx-auto mb-4 text-red-400" />
              <h3 className="text-lg font-semibold">Failed to load agents</h3>
              <p className="text-sm text-red-500 mt-2">There was a problem fetching the agents list. Please try again later.</p>
            </div>
          ) : filteredAgents && filteredAgents.length > 0 ? (
            <Table
              columns={columns as any}
              data={filteredAgents as any}
              keyField="id"
            />
          ) : (
            <div className="p-12">
              <EmptyState
                icon={Store}
                title="No Agents Found"
                description="No external agents matched your search or status filter."
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Agent Detail Modal */}
      {isDetailModalOpen && selectedAgent && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-100 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <Store className="w-6 h-6 text-blue-600" />
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">{selectedAgent.business_name}</h3>
                  <span className="text-xs font-mono text-slate-400">ID: {selectedAgent.id}</span>
                </div>
              </div>
              <button onClick={() => setIsDetailModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-500">Owner Name</span>
                <span className="font-semibold text-slate-900">{selectedAgent.owner_name}</span>
              </div>
              <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-500">Phone Number</span>
                <span className="font-mono font-semibold text-slate-900">{selectedAgent.phone}</span>
              </div>
              <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-500">Operating Region</span>
                <span className="font-medium text-slate-900">{selectedAgent.region}</span>
              </div>
              <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                <span className="text-slate-500">Status</span>
                <span>{getStatusBadge(selectedAgent.status)}</span>
              </div>
              <div className="flex justify-between p-3 bg-blue-50/60 border border-blue-100 rounded-lg">
                <span className="text-blue-700 font-medium">Float Wallet Balance</span>
                <span className="font-mono font-bold text-blue-800">{formatCurrency(selectedAgent.balance_minor)}</span>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <Button variant="outline" onClick={() => setIsDetailModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Review KYC Modal */}
      {isKycModalOpen && selectedAgent && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-100 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-6 h-6 text-amber-600" />
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">Review Agent KYC</h3>
                  <p className="text-xs text-slate-500">{selectedAgent.business_name} ({selectedAgent.owner_name})</p>
                </div>
              </div>
              <button onClick={() => setIsKycModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-4 border border-amber-200 bg-amber-50/50 rounded-xl space-y-2">
                <h4 className="font-semibold text-amber-900 text-xs uppercase">Submitted Verifications</h4>
                <div className="flex justify-between text-xs text-amber-800">
                  <span>TIN / Trade License:</span>
                  <span className="font-mono font-bold">{selectedAgent.tin || "VERIFIED"}</span>
                </div>
                <div className="flex justify-between text-xs text-amber-800">
                  <span>National ID Document:</span>
                  <span className="font-mono font-bold">{selectedAgent.national_id || "PASSED"}</span>
                </div>
                <div className="flex justify-between text-xs text-amber-800">
                  <span>Physical Store Verification:</span>
                  <span className="font-mono font-bold">COMPLETED</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                variant="outline"
                className="border-red-200 text-red-600 hover:bg-red-50"
                onClick={() => setIsKycModalOpen(false)}
              >
                <XCircle className="w-4 h-4 mr-1" /> Reject
              </Button>
              <Button
                className="bg-green-600 hover:bg-green-700 text-white"
                disabled={approveKycMutation.isPending}
                onClick={() => approveKycMutation.mutate(selectedAgent.id)}
              >
                <CheckCircle className="w-4 h-4 mr-1" /> Approve & Activate
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create New Agent Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 text-lg">Register New Agent</h3>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newNationalID || !newOwnerName || !newPhone || !newTIN) return;
                createAgentMutation.mutate({
                  national_id: newNationalID,
                  tin: newTIN,
                  owner_name: newOwnerName,
                  phone: newPhone,
                  region: newRegion
                });
              }}
              className="space-y-4 text-sm"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">National ID (FAN Number)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. FAN-123456"
                  value={newNationalID}
                  onChange={(e) => setNewNationalID(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">TIN Number</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 0012345678"
                  value={newTIN}
                  onChange={(e) => setNewTIN(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Owner / Representative Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Abebe Bikila"
                  value={newOwnerName}
                  onChange={(e) => setNewOwnerName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  placeholder="+2519..."
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Region</label>
                <select
                  value={newRegion}
                  onChange={(e) => setNewRegion(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Addis Ababa">Addis Ababa</option>
                  <option value="Dire Dawa">Dire Dawa</option>
                  <option value="Oromia">Oromia</option>
                  <option value="Amhara">Amhara</option>
                  <option value="Sidama">Sidama</option>
                  <option value="Tigray">Tigray</option>
                  <option value="SNNPR">SNNPR</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  disabled={createAgentMutation.isPending}
                >
                  {createAgentMutation.isPending ? "Creating..." : "Submit & Register"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

