import AsyncStorage from "@react-native-async-storage/async-storage";

export interface PayoutRecord {
  payout_id: string;
  method: "TELEBIRR" | "CBE";
  destination_account: string;
  account_holder_name?: string;
  amount_minor: number;
  status: "PENDING" | "SETTLED" | "FAILED";
  created_at: string;
}

const PAYOUT_STORAGE_KEY = "agent_payout_history";

export async function getPayoutHistory(): Promise<PayoutRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(PAYOUT_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function savePayoutRecord(record: PayoutRecord): Promise<void> {
  try {
    const history = await getPayoutHistory();
    const updated = [record, ...history.filter((p) => p.payout_id !== record.payout_id)];
    await AsyncStorage.setItem(PAYOUT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Non-fatal
  }
}
