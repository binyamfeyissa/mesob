import { apiFetch } from "./client";

export interface FraudAlert {
  id: string;
  transaction_id: string;
  user_id: string;
  rule_triggered: string;
  severity: number;
  status: string;
  created_at: string;
  updated_at: string;
  disposition?: string;
  admin_note?: string;
}

export interface ModelInfo {
  version: string;
  status: string;
  description?: string;
  auc: number;
  fairness_score: number;
  canary_pct: number;
  deployed_at: string;
}

export interface ScoreResponse {
  score: number;
  factors: Array<{
    feature: string;
    contribution: number;
  }>;
  explanation: string;
}

export async function getFraudAlerts(limit: number = 50, cursor?: string): Promise<FraudAlert[]> {
  const query = new URLSearchParams({ limit: limit.toString() });
  if (cursor) query.append("cursor", cursor);
  const res = await apiFetch<{ data: FraudAlert[] }>(`/admin/ai/fraud/alerts?${query.toString()}`);
  return res.data || [];
}

export async function dispositionFraudAlert(id: string, disposition: string, note: string): Promise<any> {
  return apiFetch(`/admin/ai/fraud/alerts/${id}/disposition`, {
    method: "POST",
    body: JSON.stringify({ disposition, note }),
  });
}

export async function getScoringModels(): Promise<ModelInfo[]> {
  const res = await apiFetch<{ data: ModelInfo[] }>(`/admin/ai/scoring/models`);
  return res.data || [];
}

export async function promoteScoringModel(version: string, canaryPct: number, secondAuthoriserId: string): Promise<any> {
  return apiFetch(`/admin/ai/scoring/models/${version}/promote`, {
    method: "POST",
    body: JSON.stringify({ canary_pct: canaryPct, second_authoriser_id: secondAuthoriserId }),
  });
}

export async function recomputeUserScore(userId: string, forceRecompute: boolean = false): Promise<ScoreResponse> {
  const res = await apiFetch<{ data: ScoreResponse }>(`/admin/ai/scoring/users/${userId}/score`, {
    method: "POST",
    body: JSON.stringify({ force_recompute: forceRecompute }),
  });
  return res.data;
}
