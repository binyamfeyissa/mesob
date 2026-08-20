"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Users, Search, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { fetchUsers, User } from "@/lib/api/users";

export default function UsersPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [kycTier, setKycTier] = useState("-1");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");
  const limit = 20;

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-users", page, search, status, kycTier, sortBy, sortOrder],
    queryFn: () => fetchUsers({
      limit,
      offset: (page - 1) * limit,
      search,
      status: status === "ALL" ? undefined : status,
      kyc_tier: parseInt(kycTier),
      sort_by: sortBy,
      sort_order: sortOrder,
    }),
  });

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "SUPER_ADMIN": return <Badge label="Super Admin" color="blue" />;
      case "ADMIN": return <Badge label="Admin" color="blue" />;
      case "BRANCH_MANAGER": return <Badge label="Branch Mgr" color="blue" />;
      case "BRANCH_OFFICER": return <Badge label="Officer" color="gray" />;
      case "AGENT": return <Badge label="Agent" color="yellow" />;
      default: return <Badge label="User" color="gray" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE": return <Badge label="Active" color="green" />;
      case "PENDING": return <Badge label="Pending" color="yellow" />;
      case "SUSPENDED": return <Badge label="Suspended" color="red" />;
      case "LOCKED": return <Badge label="Locked" color="red" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  const columns = [
    { 
      key: "msisdn", 
      header: "User", 
      render: (u: User) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{u.full_name || "User"}</span>
          <span className="text-xs text-slate-500 font-mono">{u.msisdn}</span>
        </div>
      ) 
    },
    { key: "kyc_tier", header: "KYC Tier", render: (u: User) => <span className="text-sm font-medium">Tier {u.kyc_tier}</span> },
    { key: "role", header: "Role", render: (u: User) => getRoleBadge(u.role) },
    { key: "status", header: "Status", render: (u: User) => getStatusBadge(u.status) },
    { key: "created_at", header: "Joined", render: (u: User) => <span className="text-sm text-slate-600">{new Date(u.created_at).toLocaleDateString()}</span> },
    { 
      key: "actions", 
      header: "", 
      className: "text-right",
      render: (u: User) => (
        <div className="flex items-center justify-end gap-2">
          <Button 
            variant="secondary" 
            size="sm" 
            className="px-2" 
            title="View Profile"
            onClick={() => router.push(`/users/${u.id}`)}
          >
            <Eye className="w-4 h-4" />
          </Button>
        </div>
      ) 
    }
  ];

  const totalPages = data ? Math.ceil(data.data.total / limit) : 0;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-600" />
            Users Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage and inspect all system users.</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-center bg-white p-4 rounded-xl border border-slate-200">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search by MSISDN or ID..." 
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        
        <select 
          className="w-full sm:w-auto px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Pending</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="LOCKED">Locked</option>
        </select>

        <select 
          className="w-full sm:w-auto px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500"
          value={kycTier}
          onChange={(e) => { setKycTier(e.target.value); setPage(1); }}
        >
          <option value="-1">All Tiers</option>
          <option value="0">Tier 0</option>
          <option value="1">Tier 1</option>
          <option value="2">Tier 2</option>
        </select>

        <select 
          className="w-full sm:w-auto px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500"
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => { 
            const [by, order] = e.target.value.split(":");
            setSortBy(by);
            setSortOrder(order);
            setPage(1); 
          }}
        >
          <option value="created_at:desc">Newest First</option>
          <option value="created_at:asc">Oldest First</option>
          <option value="last_login:desc">Recently Active</option>
          <option value="last_login:asc">Least Active</option>
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : error ? (
            <div className="p-12">
              <EmptyState 
                icon={Users}
                title="Error Loading Users" 
                description="There was a problem fetching the user list."
              />
            </div>
          ) : data && data.data.users.length > 0 ? (
            <div>
              <Table 
                columns={columns} 
                data={data.data.users} 
                keyField="id" 
              />
              
              <div className="p-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-sm text-slate-500">
                  Showing {(page - 1) * limit + 1} to {Math.min(page * limit, data.data.total)} of {data.data.total} users
                </span>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="secondary" 
                    size="sm" 
                    disabled={page === 1}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm font-medium px-2">Page {page} of {totalPages}</span>
                  <Button 
                    variant="secondary" 
                    size="sm" 
                    disabled={page >= totalPages}
                    onClick={() => setPage(p => p + 1)}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12">
              <EmptyState 
                icon={Users}
                title="No Users Found" 
                description="No users matched your search criteria."
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
