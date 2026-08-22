import { apiFetch } from "./client";

export interface User {
  id: string;
  msisdn: string;
  full_name: string;
  kyc_tier: number;
  role: string;
  status: string;
  preferred_lang: string;
  credit_score?: number | null;
  created_at: string;
  last_login: string;
}

export interface UserLedger {
  account_id: string;
  currency: string;
  balance_minor: number;
}

export interface UserTransaction {
  id: string;
  type: string;
  status: string;
  amount_minor: number;
  direction: string;
  created_at: string;
}

export interface UserIqub {
  id: string;
  group_id: string;
  group_name: string;
  payout_order: number;
  cycle_state: string;
  cycle_minor: number;
  frequency: string;
  joined_at: string;
}

export interface UserIddir {
  id: string;
  group_id: string;
  group_name: string;
  coverage_status: string;
  premium_minor: number;
  frequency: string;
  joined_at: string;
}

export interface GetUsersResponse {
  data: {
    users: User[];
    total: number;
  };
}

export interface GetUserDetailResponse {
  data: {
    profile: User;
    ledger: UserLedger | null;
    transactions: UserTransaction[];
    iqub: UserIqub[];
    iddir: UserIddir[];
  };
}

export async function fetchUsers(params: {
  limit?: number;
  offset?: number;
  search?: string;
  status?: string;
  kyc_tier?: number;
  sort_by?: string;
  sort_order?: string;
}): Promise<GetUsersResponse> {
  const q = new URLSearchParams();
  if (params.limit) q.set("limit", params.limit.toString());
  if (params.offset !== undefined) q.set("offset", params.offset.toString());
  if (params.search) q.set("search", params.search);
  if (params.status) q.set("status", params.status);
  if (params.kyc_tier !== undefined && params.kyc_tier !== -1) q.set("kyc_tier", params.kyc_tier.toString());
  if (params.sort_by) q.set("sort_by", params.sort_by);
  if (params.sort_order) q.set("sort_order", params.sort_order);

  return apiFetch(`/admin/users?${q.toString()}`);
}

export async function fetchUserDetail(id: string): Promise<GetUserDetailResponse> {
  return apiFetch(`/admin/users/${id}`);
}

export async function updateUserStatus(
  id: string,
  status: string,
  reason: string
): Promise<{ data: { status: string } }> {
  return apiFetch(`/admin/users/${id}/status`, {
    method: "POST",
    body: JSON.stringify({ status, reason }),
  });
}
