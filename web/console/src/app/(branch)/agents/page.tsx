"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function AgentApprovalPage() {
  const [agentId, setAgentId] = useState("");
  const [floatCeiling, setFloatCeiling] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!agentId || !floatCeiling) throw new Error("Agent ID and Float Ceiling are required");
      
      const floatCeilingMinor = Math.round(parseFloat(floatCeiling) * 100);
      if (isNaN(floatCeilingMinor) || floatCeilingMinor <= 0) {
        throw new Error("Invalid float ceiling amount");
      }

      return apiFetch(`/branch/agents/${agentId}/approve`, {
        method: "POST",
        body: JSON.stringify({ float_ceiling_minor: floatCeilingMinor }),
      });
    },
    onSuccess: () => {
      setSuccess(true);
      setAgentId("");
      setFloatCeiling("");
      setError("");
      setTimeout(() => setSuccess(false), 3000);
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Agent Approval</h1>
      
      <div className="max-w-md bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-gray-700">Approve New Agent</h2>
        <p className="text-sm text-gray-500">
          Enter the Agent's UUID and the float ceiling limit to approve their onboarding application.
        </p>

        <Input
          label="Agent ID (UUID)"
          value={agentId}
          onChange={(e) => setAgentId(e.target.value)}
          placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
        />

        <Input
          label="Float Ceiling (ETB)"
          type="number"
          value={floatCeiling}
          onChange={(e) => setFloatCeiling(e.target.value)}
          placeholder="e.g. 50000"
        />

        {error && <p className="text-red-500 text-sm">{error}</p>}
        {success && <p className="text-green-600 text-sm font-medium">Agent approved successfully!</p>}

        <Button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || !agentId || !floatCeiling}
          className="w-full"
        >
          {mutation.isPending ? "Approving..." : "Approve Agent"}
        </Button>
      </div>
    </div>
  );
}
