"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Store, ShieldCheck, Eye } from "lucide-react";

interface Agent {
  id: string;
  business_name: string;
  owner_name: string;
  phone: string;
  status: "ACTIVE" | "PENDING_KYC" | "SUSPENDED";
  balance_minor: number;
  region: string;
}

const mockAgents: Agent[] = [
  { id: "agt_101", business_name: "Addis Supermarket", owner_name: "Yonas T.", phone: "+251911000001", status: "ACTIVE", balance_minor: 1250000, region: "Addis Ababa" },
  { id: "agt_102", business_name: "Nile Electronics", owner_name: "Selam G.", phone: "+251911000002", status: "PENDING_KYC", balance_minor: 0, region: "Addis Ababa" },
  { id: "agt_103", business_name: "Dire Coffee Shop", owner_name: "Abel K.", phone: "+251911000003", status: "ACTIVE", balance_minor: 450000, region: "Dire Dawa" },
  { id: "agt_104", business_name: "Hawassa Traders", owner_name: "Lidetu M.", phone: "+251911000004", status: "SUSPENDED", balance_minor: 100000, region: "Sidama" },
];

export default function AgentsPage() {
  const { data: agents, isLoading } = useQuery({
    queryKey: ["admin-agents"],
    queryFn: async () => {
      return new Promise<Agent[]>((resolve) => setTimeout(() => resolve(mockAgents), 800));
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE": return <Badge label="Active" color="green" />;
      case "PENDING_KYC": return <Badge label="Pending KYC" color="amber" />;
      case "SUSPENDED": return <Badge label="Suspended" color="red" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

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
    { key: "balance", header: "Wallet Balance", render: (a: Agent) => <span className="font-mono font-medium text-slate-900">{(a.balance_minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB</span> },
    { key: "status", header: "Status", render: (a: Agent) => getStatusBadge(a.status) },
    { 
      key: "actions", 
      header: "", 
      className: "text-right",
      render: (a: Agent) => (
        <div className="flex items-center justify-end gap-2">
          {a.status === "PENDING_KYC" && (
            <Button variant="secondary" size="sm" className="px-2 border-amber-200 text-amber-700 hover:bg-amber-50" title="Review KYC">
              <ShieldCheck className="w-4 h-4" />
            </Button>
          )}
          <Button variant="secondary" size="sm" className="px-2" title="View Details">
            <Eye className="w-4 h-4" />
          </Button>
        </div>
      ) 
    }
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Store className="w-6 h-6 text-blue-600" />
            External Agents
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage external wallet agents, balances, and KYC status.</p>
        </div>
        <Button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700">
          New Agent
        </Button>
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
          ) : agents && agents.length > 0 ? (
            <Table 
              columns={columns} 
              data={agents} 
              keyField="id" 
            />
          ) : (
            <div className="p-12">
              <EmptyState 
                icon={Store}
                title="No Agents Found" 
                description="There are currently no external agents in the system."
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
