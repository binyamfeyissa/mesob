/**
 * Transaction detail route. Callers pass the real entry they tapped;
 * when the same id is in the ledger cache we prefer that fresh copy.
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { TransactionDetailScreen } from "../../../src/features/wallet/TransactionDetailScreen";
import { useLedgerEntries, type Entry } from "../../../src/features/wallet/TransactionList";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function TransactionRoute() {
  const router = useRouter();
  const p = useLocalSearchParams();
  const { entries } = useLedgerEntries(100);

  const id = one(p.id);
  const fresh = id ? entries.find((e) => e.id === id) : undefined;
  const amount = Number(one(p.amountMinor));
  const fromParams: Entry | null = Number.isFinite(amount) && one(p.createdAt)
    ? {
        id,
        direction: one(p.direction) === "C" ? "C" : "D",
        amount_minor: amount,
        currency: one(p.currency) || undefined,
        type: one(p.type) || undefined,
        counterparty: one(p.counterparty) || undefined,
        created_at: one(p.createdAt),
      }
    : null;

  return (
    <TransactionDetailScreen
      entry={fresh ?? fromParams}
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/(tabs)/transactions" as never);
      }}
    />
  );
}
