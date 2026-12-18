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
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { ConfettiBurst, type ConfettiHandle } from "../kinetik/confetti-burst";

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
  // Do not mount the Skia canvas until the first real success: an
  // always-mounted full-screen Atlas canvas is a native surface every
  // pay screen paid for on entry (Pay Bills crashed on open).
  const initial = useRef(trigger);
  const [armed, setArmed] = useState(false);
  const burstRef = useRef<ConfettiHandle>(null);
  useEffect(() => {
    if (trigger === initial.current) return;
    if (!armed) { setArmed(true); return; }
    burstRef.current?.burst();
  }, [trigger, armed]);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => burstRef.current?.burst(), 60);
    return () => clearTimeout(id);
  }, [armed]);
  if (!armed) return <View style={style}>{children}</View>;
  return (
    <ConfettiBurst ref={burstRef} style={style}>
      {children}
    </ConfettiBurst>
  );
}
