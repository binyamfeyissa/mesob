import { apiFetch } from "./client";

export interface Agent {
  id: string;
  user_id?: string;
  business_name: string;
  owner_name: string;
  phone: string;
  status: "ACTIVE" | "PENDING_KYC" | "SUSPENDED" | string;
  balance_minor?: number;
  wallet_balance?: number;
  region: string;
  tin?: string;
  national_id?: string;
  created_at?: string;
}

export interface AgentOnboardedUser {
  id: string;
  msisdn: string;
  full_name: string;
  kyc_tier: number;
  status: string;
  created_at: string;
}

export interface AgentGroup {
  id: string;
  name: string;
  type: string;
  member_count: number;
  amount_minor: number;
  status: string;
  created_at: string;
}

export interface AgentSettlement {
  id: string;
  branch_id?: string;
  amount_minor: number;
  authorised_by: string;
  confirmed_at?: string;
  created_at: string;
}

export interface AgentActionLog {
  id: string;
  action: string;
  ip: string;
  details: string;
  created_at: string;
}

export interface AgentDetailResponse {
  agent: Agent;
  transactions?: any[];
  onboarded_users?: AgentOnboardedUser[];
  groups_created?: AgentGroup[];
  payout_requests?: AgentSettlement[];
  action_logs?: AgentActionLog[];
  total_earnings?: number;
}

export async function fetchAgents(): Promise<Agent[]> {
  try {
    const res = await apiFetch<any>("/admin/agents");
    if (Array.isArray(res.data)) {
      return res.data;
    }
    if (res.data && Array.isArray(res.data.agents)) {
      return res.data.agents;
    }
    if (Array.isArray(res)) {
      return res;
    }
    return [];
  } catch (err: any) {
    console.error("Failed to fetch agents API:", err);
    return [];
  }
}

export async function createAgent(data: { national_id: string; owner_name: string; phone: string; region: string; tin: string }): Promise<{ message: string; agent_id: string }> {
  return apiFetch("/admin/agents", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function approveAgentKYC(id: string): Promise<{ message: string }> {
  return apiFetch(`/admin/agents/${id}/kyc`, {
    method: "POST",
  });
}

export async function updateAgentStatus(id: string, status: string): Promise<{ message: string }> {
  return apiFetch(`/admin/agents/${id}/status`, {
    method: "POST",
    body: JSON.stringify({ status }),
  });
}

export async function fetchAgentDetail(id: string): Promise<AgentDetailResponse> {
  const res = await apiFetch<any>(`/admin/agents/${id}`);
  return res.data || res;
}

export async function processAgentPayout(agentId: string, payoutId: string): Promise<{ status: string }> {
  return apiFetch(`/admin/agents/${agentId}/payouts/${payoutId}/process`, {
    method: "POST",
  });
}
