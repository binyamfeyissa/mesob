/**
 * PaySuccessConfetti — THE confetti for every pay-button success
 * (loan repay, Iqub contribute, Iddir premium, bill pay, merchant…).
 *
 * Usage (Areas B/C, copy this shape):
 *
 *   const confetti = usePaySuccessConfetti();
 *   // on REAL payment success only (never on pending/submitted):
 *   confetti.fire();
 *   return (
 *     <PaySuccessConfetti trigger={confetti.trigger} style={{ flex: 1 }}>
 *       …screen / MorphSheet…
 *     </PaySuccessConfetti>
 *   );
 *
 * Or drive it from existing state: <PaySuccessConfetti trigger={burstCount}>
 * where burstCount increments on success. Changing `trigger` fires once;
 * the initial value never fires on mount. Reduced-motion is honoured by
 * the underlying Kinetik ConfettiBurst (haptic only).
 */
import { useCallback, useState, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { ConfettiBurst } from "../kinetik/confetti-burst";

export function usePaySuccessConfetti() {
  const [trigger, setTrigger] = useState(0);
  const fire = useCallback(() => setTrigger((c) => c + 1), []);
  return { trigger, fire };
}

export function PaySuccessConfetti({
  trigger, children, style,
}: {
  /** Increment (or change) on each real payment success. */
  trigger: number | string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <ConfettiBurst trigger={trigger} style={style}>
      {children}
    </ConfettiBurst>
  );
}
