"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Store } from "lucide-react";

interface Agent {
  id: string;
  business_name: string;
  status: string;
}

export default function AgentsPage() {
  const queryClient = useQueryClient();
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [floatCeiling, setFloatCeiling] = useState("");
  const [rationale, setRationale] = useState("");
  const [error, setError] = useState("");

  const { data: agentsResponse, isLoading } = useQuery({
    queryKey: ["branch-agents"],
    queryFn: () => apiFetch<{ data: Agent[] }>("/branch/agents"),
  });
  
  const agents = agentsResponse?.data || [];

  const mutation = useMutation({
    mutationFn: async () => {
      if (!selectedAgentId || !floatCeiling || !rationale) throw new Error("All fields are required");
      
      const floatCeilingMinor = Math.round(parseFloat(floatCeiling) * 100);
      if (isNaN(floatCeilingMinor) || floatCeilingMinor <= 0) {
        throw new Error("Invalid float ceiling amount");
      }

      return apiFetch(`/branch/agents/${selectedAgentId}/approve`, {
        method: "POST",
        body: JSON.stringify({ 
          float_ceiling_minor: floatCeilingMinor,
          rationale
        }),
      });
    },
    onSuccess: () => {
      setSelectedAgentId("");
      setFloatCeiling("");
      setRationale("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["branch-agents"] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const columns = [
    {
      key: "business_name",
      header: "Business Name",
      render: (agent: Agent) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-mesob-brand/10 flex items-center justify-center">
            <Store className="w-4 h-4 text-mesob-brand" />
          </div>
          <span className="font-bold text-mesob-textMain">{agent.business_name}</span>
        </div>
      ),
    },
    {
      key: "id",
      header: "Agent ID",
      render: (agent: Agent) => (
        <span className="text-mesob-textMuted font-mono text-xs">{agent.id}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (agent: Agent) => (
        <Badge 
          label={agent.status} 
          color={agent.status === "ACTIVE" ? "green" : "yellow"} 
        />
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (agent: Agent) => (
        agent.status === "PENDING" ? (
          <Button 
            onClick={() => setSelectedAgentId(agent.id)}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-mesob-brand hover:bg-blue-700"
          >
            Review
          </Button>
        ) : null
      ),
    },
  ];

  return (
    <div className="p-8">
      <div className="mb-6 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-mesob-textMain">Agent Management</h1>
      </div>
      
      <div className="space-y-6">
        <Table 
          columns={columns} 
          data={agents} 
          keyField="id" 
          loading={isLoading}
          emptyMessage="No agents found in this region."
        />

        {selectedAgentId && (
          <div className="max-w-md bg-mesob-surface rounded-2xl shadow-soft p-6 border border-transparent space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-mesob-border/50">
              <h2 className="text-lg font-bold text-mesob-textMain">Approve Agent</h2>
              <button 
                onClick={() => setSelectedAgentId("")} 
                className="text-mesob-textMuted hover:text-mesob-textMain text-xl leading-none transition-colors"
              >
                &times;
              </button>
            </div>
            
            <p className="text-sm text-mesob-textMuted font-medium">
              Approving Agent ID: <br />
              <span className="font-mono text-xs text-mesob-textMain mt-1 inline-block">{selectedAgentId}</span>
            </p>

            <Input
              label="Float Ceiling (ETB)"
              type="number"
              value={floatCeiling}
              onChange={(e) => setFloatCeiling(e.target.value)}
              placeholder="e.g. 50000"
            />

            <Input
              label="Rationale"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Reason for approval / limits"
            />

            {error && <p className="text-mesob-danger text-sm font-medium">{error}</p>}

            <Button
              onClick={() => mutation.mutate()}
              disabled={mutation.isPending || !floatCeiling || !rationale}
              className="w-full mt-2"
            >
              {mutation.isPending ? "Approving..." : "Approve Agent"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
