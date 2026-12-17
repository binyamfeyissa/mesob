import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setAccessToken } from "../api/client";
import { clearQueryCache } from "../api/queryClient";
import { clearPin } from "../utils/pin";
import { ensureGatewayLoaded, getGatewayUrl } from "./gateway";


export interface AuthUser {
  userId: string;
  role: string;
  kycTier: number;
  msisdn: string;
  walletAccountId: string;
}

interface AuthStore {
  isReady: boolean;
  isAuthenticated: boolean;
  isUnlocked: boolean;
  user: AuthUser | null;
  hydrate: () => Promise<void>;
  setUnlocked: (val: boolean) => void;
  setSession: (data: {
    accessToken: string;
    refreshToken: string;
    role: string;
    userId: string;
    kycTier: number;
    msisdn: string;
    walletAccountId?: string;
  }) => void;
  logout: () => void;
  lockOut: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  isReady: false,
  isAuthenticated: false,
  isUnlocked: false,
  user: null,

  setUnlocked: (val) => set({ isUnlocked: val }),

  hydrate: async () => {
    await ensureGatewayLoaded();
    const rt = await AsyncStorage.getItem("refresh_token");
    if (!rt) {
      set({ isReady: true });
      return;
    }
    try {
      const res = await fetch(`${getGatewayUrl()}/v1/identity/token/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Refresh-Token": rt,
        },
      });
      if (res.ok) {
        const body = await res.json();
        const d = body.data;
        setAccessToken(d.access_token);
        await AsyncStorage.setItem("refresh_token", d.refresh_token);
        const msisdn = (await AsyncStorage.getItem("msisdn")) ?? "";
        set({
          isReady: true,
          isAuthenticated: true,
          isUnlocked: false,
          user: { userId: d.user_id, role: d.role, kycTier: d.kyc_tier, msisdn, walletAccountId: d.wallet_account_id ?? "" },
        });
        return;
      }
    } catch {
      // network error — will remain unauthenticated
    }
    await AsyncStorage.removeItem("refresh_token");
    set({ isReady: true, isAuthenticated: false, isUnlocked: false, user: null });
  },

  setSession: ({ accessToken, refreshToken, role, userId, kycTier, msisdn, walletAccountId = "" }) => {
    setAccessToken(accessToken);
    AsyncStorage.setItem("refresh_token", refreshToken);
    AsyncStorage.setItem("msisdn", msisdn);
    set({ isAuthenticated: true, isUnlocked: true, user: { userId, role, kycTier, msisdn, walletAccountId } });
  },

  logout: () => {
    AsyncStorage.clear();
    setAccessToken("");
    clearQueryCache();
    clearPin().catch(console.error);
    set({ isAuthenticated: false, isUnlocked: false, user: null });
  },

  lockOut: () => {
    AsyncStorage.removeItem("refresh_token");
    setAccessToken("");
    clearQueryCache();
    set({ isAuthenticated: false, isUnlocked: false, user: null });
  },
}));
