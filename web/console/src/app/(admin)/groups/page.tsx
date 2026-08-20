"use client";

import { useState, useCallback, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchIqubGroups, fetchIddirGroups, IqubGroup, IddirGroup } from "@/lib/api/groups";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Layers, Shield, ChevronLeft, ChevronRight, Eye, Search } from "lucide-react";

function formatCurrency(minorAmount: number) {
  return new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB' }).format(minorAmount / 100);
}

function GroupsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const [activeTab, setActiveTab] = useState<"iqub" | "iddir">("iqub");
  
  const page = Number(searchParams.get("page")) || 1;
  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || "ALL";

  const limit = 20;
  const offset = (page - 1) * limit;

  const updateQuery = useCallback((updates: Record<string, string | number | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null) params.delete(key);
      else params.set(key, String(value));
    });
    router.push(`${pathname}?${params.toString()}`);
  }, [searchParams, pathname, router]);

  const { data: iqubData, isLoading: iqubLoading, error: iqubError } = useQuery({
    queryKey: ["admin-iqub-groups", limit, offset, search, status],
    queryFn: () => fetchIqubGroups(limit, offset, search, status === "ALL" ? undefined : status),
    enabled: activeTab === "iqub",
  });

  const { data: iddirData, isLoading: iddirLoading, error: iddirError } = useQuery({
    queryKey: ["admin-iddir-groups", limit, offset, search, status],
    queryFn: () => fetchIddirGroups(limit, offset, search, status === "ALL" ? undefined : status),
    enabled: activeTab === "iddir",
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE": return <Badge label="Active" color="green" />;
      case "PENDING": return <Badge label="Pending" color="yellow" />;
      case "CLOSED": return <Badge label="Closed" color="gray" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  const iqubColumns = [
    { 
      key: "name", 
      header: "Group Name", 
      render: (g: IqubGroup) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{g.name}</span>
          <span className="text-xs text-slate-500 font-mono">{g.id.substring(0, 8)}...</span>
        </div>
      ) 
    },
    { key: "cycle", header: "Cycle Amount", render: (g: IqubGroup) => <span className="font-medium text-slate-900">{formatCurrency(g.cycle_minor)}</span> },
    { key: "frequency", header: "Frequency", render: (g: IqubGroup) => <span className="text-sm text-slate-600">{g.frequency}</span> },
    { key: "members", header: "Members", render: (g: IqubGroup) => <span className="text-sm text-slate-600">{g.member_count} / {g.member_limit}</span> },
    { key: "status", header: "Status", render: (g: IqubGroup) => getStatusBadge(g.status) },
    { key: "created_at", header: "Created At", render: (g: IqubGroup) => <span className="text-sm text-slate-600">{new Date(g.created_at).toLocaleDateString()}</span> },
    { 
      key: "actions", 
      header: "", 
      className: "text-right",
      render: (g: IqubGroup) => (
        <div className="flex items-center justify-end gap-2">
          <Button 
            variant="secondary" 
            size="sm" 
            className="px-2" 
            title="View Detail"
            onClick={() => router.push(`/groups/iqub/${g.id}`)}
          >
            <Eye className="w-4 h-4" />
          </Button>
        </div>
      ) 
    }
  ];

  const iddirColumns = [
    { 
      key: "name", 
      header: "Group Name", 
      render: (g: IddirGroup) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{g.name}</span>
          <span className="text-xs text-slate-500 font-mono">{g.id.substring(0, 8)}...</span>
        </div>
      ) 
    },
    { key: "premium", header: "Premium", render: (g: IddirGroup) => <span className="font-medium text-slate-900">{formatCurrency(g.premium_minor)}</span> },
    { key: "frequency", header: "Frequency", render: (g: IddirGroup) => <span className="text-sm text-slate-600">{g.frequency}</span> },
    { key: "members", header: "Members", render: (g: IddirGroup) => <span className="text-sm text-slate-600">{g.member_count}</span> },
    { key: "status", header: "Status", render: (g: IddirGroup) => getStatusBadge(g.status) },
    { key: "created_at", header: "Created At", render: (g: IddirGroup) => <span className="text-sm text-slate-600">{new Date(g.created_at).toLocaleDateString()}</span> },
    { 
      key: "actions", 
      header: "", 
      className: "text-right",
      render: (g: IddirGroup) => (
        <div className="flex items-center justify-end gap-2">
          <Button 
            variant="secondary" 
            size="sm" 
            className="px-2" 
            title="View Detail"
            onClick={() => router.push(`/groups/iddir/${g.id}`)}
          >
            <Eye className="w-4 h-4" />
          </Button>
        </div>
      ) 
    }
  ];

  const currentData = activeTab === "iqub" ? iqubData : iddirData;
  const currentLoading = activeTab === "iqub" ? iqubLoading : iddirLoading;
  const currentError = activeTab === "iqub" ? iqubError : iddirError;
  const total = currentData?.total || 0;
  const totalPages = Math.ceil(total / limit) || 0;
  const items = currentData?.groups || [];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-blue-600" />
            Groups Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage Iqub and Iddir groups across the system.</p>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => { setActiveTab("iqub"); updateQuery({ page: 1 }); }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === "iqub" ? "bg-blue-600 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <Layers className="w-4 h-4" />
          Iqub Groups
        </button>
        <button
          onClick={() => { setActiveTab("iddir"); updateQuery({ page: 1 }); }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === "iddir" ? "bg-blue-600 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-200"
          }`}
        >
          <Shield className="w-4 h-4" />
          Iddir Groups
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-center bg-white p-4 rounded-xl border border-slate-200">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search by Group Name or ID..." 
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            value={search}
            onChange={(e) => updateQuery({ search: e.target.value || null, page: 1 })}
          />
        </div>
        
        <select 
          className="w-full sm:w-auto px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500"
          value={status}
          onChange={(e) => updateQuery({ status: e.target.value, page: 1 })}
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Pending</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          {currentLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : currentError ? (
            <div className="p-12">
              <EmptyState 
                icon={activeTab === "iqub" ? Layers : Shield}
                title={`Error Loading ${activeTab === "iqub" ? "Iqub" : "Iddir"} Groups`}
                description="There was a problem fetching the groups list."
              />
            </div>
          ) : items.length > 0 ? (
            <div>
              <Table 
                columns={(activeTab === "iqub" ? iqubColumns : iddirColumns) as any} 
                data={items as any} 
                keyField="id" 
              />
              
              <div className="p-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-sm text-slate-500">
                  Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} groups
                </span>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="secondary" 
                    size="sm" 
                    disabled={page === 1}
                    onClick={() => updateQuery({ page: Math.max(1, page - 1) })}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm font-medium px-2">Page {page} of {totalPages}</span>
                  <Button 
                    variant="secondary" 
                    size="sm" 
                    disabled={page >= totalPages}
                    onClick={() => updateQuery({ page: page + 1 })}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12">
              <EmptyState 
                icon={activeTab === "iqub" ? Layers : Shield}
                title={`No ${activeTab === "iqub" ? "Iqub" : "Iddir"} Groups Found`}
                description={`There are currently no ${activeTab === "iqub" ? "Iqub" : "Iddir"} groups matching your search.`}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function GroupsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500">Loading Groups...</div>}>
      <GroupsPageContent />
    </Suspense>
  );
}
