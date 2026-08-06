"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Building2, Eye, MapPin } from "lucide-react";

interface Branch {
  id: string;
  name: string;
  location: string;
  manager: string;
  total_officers: number;
  cash_on_hand_minor: number;
  status: "ONLINE" | "RECONCILING" | "OFFLINE";
}

const mockBranches: Branch[] = [
  { id: "br_001", name: "Main HQ Branch", location: "Bole, Addis Ababa", manager: "Charlie Davis", total_officers: 12, cash_on_hand_minor: 500000000, status: "ONLINE" },
  { id: "br_002", name: "Piassa Branch", location: "Piassa, Addis Ababa", manager: "Helen W.", total_officers: 5, cash_on_hand_minor: 125000000, status: "ONLINE" },
  { id: "br_003", name: "Mekelle Center", location: "Mekelle, Tigray", manager: "Kaleb T.", total_officers: 4, cash_on_hand_minor: 85000000, status: "RECONCILING" },
  { id: "br_004", name: "Awassa Branch", location: "Awassa, Sidama", manager: "Sara M.", total_officers: 6, cash_on_hand_minor: 95000000, status: "OFFLINE" },
];

export default function BranchesPage() {
  const { data: branches, isLoading } = useQuery({
    queryKey: ["admin-branches"],
    queryFn: async () => {
      return new Promise<Branch[]>((resolve) => setTimeout(() => resolve(mockBranches), 700));
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ONLINE": return <Badge label="Online" color="green" />;
      case "RECONCILING": return <Badge label="Reconciling" color="amber" />;
      case "OFFLINE": return <Badge label="Offline" color="red" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  const columns = [
    { 
      key: "name", 
      header: "Branch Name", 
      render: (b: Branch) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{b.name}</span>
          <span className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3" />
            {b.location}
          </span>
        </div>
      ) 
    },
    { key: "manager", header: "Manager", render: (b: Branch) => <span className="text-sm font-medium text-slate-700">{b.manager}</span> },
    { key: "officers", header: "Officers", render: (b: Branch) => <span className="text-sm text-slate-600">{b.total_officers} staff</span> },
    { key: "cash", header: "Cash on Hand", render: (b: Branch) => <span className="font-mono font-medium text-slate-900">{(b.cash_on_hand_minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB</span> },
    { key: "status", header: "Status", render: (b: Branch) => getStatusBadge(b.status) },
    { 
      key: "actions", 
      header: "", 
      className: "text-right",
      render: (b: Branch) => (
        <Button variant="secondary" size="sm" className="px-2" title="View Details">
          <Eye className="w-4 h-4" />
        </Button>
      ) 
    }
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-6 h-6 text-blue-600" />
            Branches
          </h1>
          <p className="text-sm text-slate-500 mt-1">Monitor branch operations, staffing, and cash flow.</p>
        </div>
        <Button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700">
          Add Branch
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card className="border-blue-100 shadow-sm">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Total Branches</p>
              <h3 className="text-3xl font-bold text-slate-900">{branches?.length ?? 0}</h3>
            </div>
          </CardContent>
        </Card>
        <Card className="border-green-100 shadow-sm">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center text-green-600">
              <div className="w-4 h-4 rounded-full bg-green-500 animate-pulse" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Online</p>
              <h3 className="text-3xl font-bold text-slate-900">{branches?.filter(b => b.status === "ONLINE").length ?? 0}</h3>
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-100 shadow-sm">
          <CardContent className="p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center text-amber-600">
              <span className="text-xl font-bold text-amber-600">Br</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Total Cash Vaulted</p>
              <h3 className="text-3xl font-bold text-slate-900 font-mono">
                {((branches?.reduce((acc, curr) => acc + curr.cash_on_hand_minor, 0) ?? 0) / 100).toLocaleString("en-ET")} ETB
              </h3>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : branches && branches.length > 0 ? (
            <Table 
              columns={columns} 
              data={branches} 
              keyField="id" 
            />
          ) : (
            <div className="p-12">
              <EmptyState 
                icon={Building2}
                title="No Branches Found" 
                description="There are currently no active branches registered."
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
