import { apiFetch } from "./client";

export interface IqubGroup {
  id: string;
  name: string;
  cycle_minor: number;
  frequency: string;
  member_limit: number;
  member_count: number;
  leader_id: string;
  leader_phone?: string;
  status: string;
  created_at: string;
}

export interface IqubMember {
  user_id: string;
  joined_at: string;
  cycle_state: string;
  payout_order: number;
}

export interface IqubCycle {
  id: string;
  number: number;
  status: string;
  due_date: string;
  recipient_id?: string;
}

export interface GroupAnalytics {
  collection_rate: number;
  payout_on_time: number;
  default_risk: number;
}

export interface IqubGroupDetail {
  group: IqubGroup;
  members: IqubMember[];
  cycles: IqubCycle[];
  analytics: GroupAnalytics;
}

export interface IddirGroup {
  id: string;
  name: string;
  premium_minor: number;
  frequency: string;
  member_count: number;
  leader_id: string;
  leader_phone?: string;
  status: string;
  created_at: string;
}

export interface IddirMember {
  user_id: string;
  joined_at: string;
  status: string;
}

export interface IddirClaim {
  id: string;
  claimant_id: string;
  amount_minor: number;
  status: string;
  reason: string;
  created_at: string;
}

export interface IddirGroupDetail {
  group: IddirGroup;
  members: IddirMember[];
  claims: IddirClaim[];
  analytics: GroupAnalytics;
}

export async function fetchIqubGroups(limit = 50, offset = 0, search?: string, status?: string) {
  let url = `/admin/groups/iqub?limit=${limit}&offset=${offset}`;
  if (search) url += `&search=${encodeURIComponent(search)}`;
  if (status) url += `&status=${encodeURIComponent(status)}`;
  const res = await apiFetch<{ data: { groups: IqubGroup[], total: number } }>(url);
  return res.data;
}

export async function fetchIqubGroupDetail(id: string) {
  const res = await apiFetch<{ data: IqubGroupDetail }>(`/admin/groups/iqub/${id}`);
  return res.data;
}

export async function fetchIddirGroups(limit = 50, offset = 0, search?: string, status?: string) {
  let url = `/admin/groups/iddir?limit=${limit}&offset=${offset}`;
  if (search) url += `&search=${encodeURIComponent(search)}`;
  if (status) url += `&status=${encodeURIComponent(status)}`;
  const res = await apiFetch<{ data: { groups: IddirGroup[], total: number } }>(url);
  return res.data;
}

export async function fetchIddirGroupDetail(id: string) {
  const res = await apiFetch<{ data: IddirGroupDetail }>(`/admin/groups/iddir/${id}`);
  return res.data;
}

export async function updateIqubGroupStatus(id: string, status: string): Promise<{ status: string }> {
  return apiFetch(`/admin/groups/iqub/${id}/status`, {
    method: 'POST',
    body: JSON.stringify({ status })
  });
}

export async function updateIddirGroupStatus(id: string, status: string): Promise<{ status: string }> {
  return apiFetch(`/admin/groups/iddir/${id}/status`, {
    method: 'POST',
    body: JSON.stringify({ status })
  });
}

export async function updateIqubCycleStatus(id: string, status: string): Promise<{ status: string }> {
  return apiFetch(`/admin/groups/iqub/cycles/${id}/status`, {
    method: 'POST',
    body: JSON.stringify({ status })
  });
}

export async function updateIddirClaimStatus(id: string, status: string): Promise<{ status: string }> {
	return apiFetch(`/admin/groups/iddir/claims/${id}/status`, {
		method: 'POST',
		body: JSON.stringify({ status })
	});
}

export async function fetchGroupAuditLogs(groupId: string): Promise<any[]> {
  return apiFetch<any[]>(`/admin/groups/audit-logs/${groupId}`);
}

export async function fetchGroupDisputes(groupId: string): Promise<any[]> {
  return apiFetch<any[]>(`/admin/groups/disputes/${groupId}`);
}

export async function removeIqubGroupMember(groupId: string, userId: string): Promise<{ message: string }> {
	return apiFetch(`/admin/groups/iqub/${groupId}/members/${userId}/remove`, {
		method: 'POST'
	});
}

export async function reassignIqubGroupLeader(groupId: string, newLeaderId: string): Promise<{ message: string }> {
	return apiFetch(`/admin/groups/iqub/${groupId}/leader`, {
		method: 'POST',
		body: JSON.stringify({ new_leader_id: newLeaderId })
	});
}

export async function removeIddirGroupMember(groupId: string, userId: string): Promise<{ message: string }> {
	return apiFetch(`/admin/groups/iddir/${groupId}/members/${userId}/remove`, {
		method: 'POST'
	});
}

export async function reassignIddirGroupLeader(groupId: string, newLeaderId: string): Promise<{ message: string }> {
	return apiFetch(`/admin/groups/iddir/${groupId}/leader`, {
		method: 'POST',
		body: JSON.stringify({ new_leader_id: newLeaderId })
	});
}
