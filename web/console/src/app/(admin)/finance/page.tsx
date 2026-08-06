"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Banknote, ArrowUpRight, ArrowDownRight, RefreshCcw, TrendingUp } from "lucide-react";

interface Settlement {
  id: string;
  agent_name: string;
  amount_minor: number;
  type: "DEPOSIT" | "WITHDRAWAL";
  status: "PENDING_TREASURY" | "COMPLETED" | "REJECTED";
  created_at: string;
}

const mockSettlements: Settlement[] = [
  { id: "set_301", agent_name: "Addis Supermarket", amount_minor: 5000000, type: "DEPOSIT", status: "PENDING_TREASURY", created_at: "2026-08-06T09:12:00Z" },
  { id: "set_302", agent_name: "Nile Electronics", amount_minor: 1200000, type: "WITHDRAWAL", status: "PENDING_TREASURY", created_at: "2026-08-06T10:45:00Z" },
  { id: "set_303", agent_name: "Dire Coffee Shop", amount_minor: 750000, type: "DEPOSIT", status: "COMPLETED", created_at: "2026-08-05T16:20:00Z" },
];

export default function FinancePage() {
  const { data: settlements, isLoading } = useQuery({
    queryKey: ["admin-finance-settlements"],
    queryFn: async () => {
      return new Promise<Settlement[]>((resolve) => setTimeout(() => resolve(mockSettlements), 900));
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED": return <Badge label="Completed" color="green" />;
      case "PENDING_TREASURY": return <Badge label="Needs Approval" color="amber" />;
      case "REJECTED": return <Badge label="Rejected" color="red" />;
      default: return <Badge label={status} color="gray" />;
    }
  };

  const columns = [
    { key: "agent", header: "Agent", render: (s: Settlement) => <span className="font-semibold text-slate-900">{s.agent_name}</span> },
    { 
      key: "type", 
      header: "Type", 
      render: (s: Settlement) => (
        <span className={`flex items-center gap-1 text-sm font-medium ${s.type === "DEPOSIT" ? "text-green-600" : "text-blue-600"}`}>
          {s.type === "DEPOSIT" ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
          {s.type}
        </span>
      ) 
    },
    { key: "amount", header: "Amount", render: (s: Settlement) => <span className="font-mono font-medium text-slate-900">{(s.amount_minor / 100).toLocaleString("en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB</span> },
    { key: "status", header: "Status", render: (s: Settlement) => getStatusBadge(s.status) },
    { key: "date", header: "Date", render: (s: Settlement) => <span className="text-sm text-slate-600">{new Date(s.created_at).toLocaleString()}</span> },
    { 
      key: "actions", 
      header: "", 
      className: "text-right",
      render: (s: Settlement) => (
        s.status === "PENDING_TREASURY" ? (
          <Button size="sm" className="bg-blue-600 hover:bg-blue-700">Approve</Button>
        ) : (
          <Button variant="secondary" size="sm">View</Button>
        )
      ) 
    }
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Banknote className="w-6 h-6 text-blue-600" />
            Finance & Treasury
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage system-wide liquidity, total float, and treasury approvals.</p>
        </div>
        <Button variant="secondary" className="flex items-center gap-2">
          <RefreshCcw className="w-4 h-4" />
          Reconcile Ledger
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-slate-200 shadow-sm bg-gradient-to-br from-blue-50 to-white">
          <CardContent className="p-6">
            <p className="text-sm font-semibold text-blue-800 uppercase tracking-wide">Total System Float</p>
            <h3 className="text-3xl font-bold text-slate-900 mt-2 font-mono">245,850,000.00 ETB</h3>
            <div className="flex items-center gap-1 text-green-600 mt-2 text-sm font-medium">
              <TrendingUp className="w-4 h-4" />
              <span>+2.4% from yesterday</span>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Pending Settlements</p>
            <h3 className="text-3xl font-bold text-slate-900 mt-2 font-mono">6,200,000.00 ETB</h3>
            <p className="text-amber-600 mt-2 text-sm font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              12 approvals required
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-6">
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Daily Revenue</p>
            <h3 className="text-3xl font-bold text-slate-900 mt-2 font-mono">1,450,200.00 ETB</h3>
            <div className="flex items-center gap-1 text-green-600 mt-2 text-sm font-medium">
              <TrendingUp className="w-4 h-4" />
              <span>Fees collected</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Treasury Approval Queue</h2>
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 space-y-4">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : settlements && settlements.length > 0 ? (
              <Table 
                columns={columns} 
                data={settlements} 
                keyField="id" 
              />
            ) : (
              <div className="p-12">
                <EmptyState 
                  icon={Banknote}
                  title="No Pending Settlements" 
                  description="The treasury queue is clear."
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
