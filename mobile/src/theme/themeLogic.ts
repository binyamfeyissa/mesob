/**
 * Pure theme decisions, no React Native imports, so they can be unit
 * tested with plain node (see themeLogic.test.ts). mesob.tsx wires these
 * into the zustand store, AsyncStorage and the Kinetik provider.
 */
export type ThemeMode = "system" | "light" | "dark";
export type Scheme = "light" | "dark";

/** The scheme actually painted for a stored mode + OS appearance. */
export function resolveScheme(mode: ThemeMode, system: string | null | undefined): Scheme {
  if (mode === "light" || mode === "dark") return mode;
  return system === "dark" ? "dark" : "light";
}

/** What a Theme Switch tap asks for next. */
export function nextScheme(current: Scheme): Scheme {
  return current === "dark" ? "light" : "dark";
}

/** Only the three known modes may come back out of storage. */
export function parseStoredMode(raw: string | null | undefined): ThemeMode | null {
  return raw === "light" || raw === "dark" || raw === "system" ? raw : null;
}

/**
 * Hydration must never revert a choice the user already made in this
 * session: if they toggled before AsyncStorage answered, their tap wins
 * and the stored value is ignored (setMode already persisted the tap).
 */
export function shouldApplyHydrated(userSetThisSession: boolean, stored: ThemeMode | null): boolean {
  return !userSetThisSession && stored !== null;
}
