"use client";

import { useState } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { AlertTriangle } from "lucide-react";

interface SettlementFormProps {
  agentId: string;
  onSuccess: () => void;
}

interface Agent {
  id: string;
  business_name: string;
  status: string;
}

export function SettlementForm({ agentId, onSuccess }: SettlementFormProps) {
  const [selectedAgentId, setSelectedAgentId] = useState(agentId === "NEW" ? "" : agentId);
  const [amountETB, setAmountETB] = useState("");
  const [secondAuthoriser, setSecondAuthoriser] = useState("");
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  const { data: agentsRes } = useQuery({
    queryKey: ["branch-agents"],
    queryFn: () => apiFetch("/branch/agents"),
  });
  const activeAgents: Agent[] = (agentsRes?.data || []).filter((a: Agent) => a.status === "ACTIVE");

  const mutation = useMutation({
    mutationFn: async () => {
      if (!selectedAgentId) throw new Error("Agent must be selected");
      const amount = parseFloat(amountETB);
      if (isNaN(amount) || amount <= 0) throw new Error("Enter a valid amount");
      if (!secondAuthoriser) throw new Error("Second authoriser ID is required");
      return apiFetch("/branch/settlements", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          agent_id: selectedAgentId,
          amount_minor: Math.round(amount * 100),
          second_authoriser_id: secondAuthoriser,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settlements"] });
      onSuccess();
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <div className="space-y-6">
      {agentId === "NEW" && (
        <div className="flex flex-col space-y-2">
          <label className="text-sm font-bold text-slate-700">Select Agent</label>
          <select 
            value={selectedAgentId} 
            onChange={(e) => setSelectedAgentId(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 text-slate-900 text-sm rounded-xl focus:ring-blue-500 focus:border-blue-500 block p-3 transition-colors outline-none"
          >
            <option value="">-- Choose an active agent --</option>
            {activeAgents.map(a => (
              <option key={a.id} value={a.id}>{a.business_name} ({a.id})</option>
            ))}
          </select>
        </div>
      )}

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 text-sm text-amber-800">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
        <div>
          <span className="font-bold">Four-eyes approval required:</span> the second authoriser must be a different branch officer.
          <div className="mt-1 opacity-80 text-xs">Error <code>SAME_AUTHORISER</code> will be returned if IDs match.</div>
        </div>
      </div>

      <div className="space-y-4">
        <Input
          label="Amount (ETB)"
          type="number"
          step="0.01"
          min="0"
          value={amountETB}
          onChange={(e) => setAmountETB(e.target.value)}
          placeholder="0.00"
        />

        <Input
          label="Second Authoriser ID"
          value={secondAuthoriser}
          onChange={(e) => setSecondAuthoriser(e.target.value)}
          placeholder="Officer UUID"
        />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-lg text-sm font-medium">
          {error}
        </div>
      )}

      <Button
        onClick={() => mutation.mutate()}
        disabled={mutation.isPending || !selectedAgentId || !amountETB || !secondAuthoriser}
        className="w-full"
      >
        {mutation.isPending ? "Submitting..." : "Confirm Settlement"}
      </Button>
    </div>
  );
}
