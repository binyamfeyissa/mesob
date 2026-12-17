/**
 * Gateway base URL — runtime-configurable so a sideloaded build can point at
 * the Docker gateway on a Mac over LAN (Profile -> Server URL) without a
 * rebuild. On a phone "localhost" is the phone itself, not the Mac.
 *
 * Priority: persisted override (AsyncStorage) > EXPO_PUBLIC_GATEWAY_URL
 * embedded at build time > http://localhost:8000 (simulator / web dev).
 */
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mesob.gateway_url";

/** Normalize user input: add http:// if missing, strip trailing slash. Null if invalid. */
export function normalizeGatewayUrl(input: string): string | null {
  let raw = (input ?? "").trim();
  if (!raw || /\s/.test(raw)) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `http://${raw}`;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    const path = url.pathname.replace(/\/+$/, "");
    return `${url.protocol}//${url.host}${path}`;
  } catch {
    return null;
  }
}

const envUrl = normalizeGatewayUrl(process.env.EXPO_PUBLIC_GATEWAY_URL ?? "");
export const DEFAULT_GATEWAY_URL = envUrl ?? "http://localhost:8000";

let current = DEFAULT_GATEWAY_URL;
let loadPromise: Promise<string> | null = null;
const listeners = new Set<(url: string) => void>();

function notify() {
  listeners.forEach((fn) => fn(current));
}

/** Current gateway URL, synchronously. Call ensureGatewayLoaded() first on cold start. */
export function getGatewayUrl(): string {
  return current;
}

/** Load the persisted override once; safe to call before every request. */
export function ensureGatewayLoaded(): Promise<string> {
  if (!loadPromise) {
    loadPromise = AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        const normalized = saved ? normalizeGatewayUrl(saved) : null;
        if (normalized && normalized !== current) {
          current = normalized;
          notify();
        }
        return current;
      })
      .catch(() => current);
  }
  return loadPromise;
}

/** Persist an override, or pass null to reset to the build-time default. Returns the active URL. */
export async function setGatewayUrl(input: string | null): Promise<string> {
  if (input == null) {
    current = DEFAULT_GATEWAY_URL;
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  } else {
    const normalized = normalizeGatewayUrl(input);
    if (!normalized) throw new Error("Invalid server URL");
    current = normalized;
    await AsyncStorage.setItem(STORAGE_KEY, normalized).catch(() => {});
  }
  loadPromise = Promise.resolve(current);
  notify();
  return current;
}

export function subscribeGatewayUrl(listener: (url: string) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React hook: re-renders when the gateway URL changes. */
export function useGatewayUrl(): string {
  const [url, setUrl] = useState(current);
  useEffect(() => {
    let alive = true;
    ensureGatewayLoaded().then((loaded) => {
      if (alive) setUrl(loaded);
    });
    const unsub = subscribeGatewayUrl(setUrl);
    return () => {
      alive = false;
      unsub();
    };
  }, []);
  return url;
}

export interface GatewayTestResult {
  ok: boolean;
  status?: number;
  error?: string;
}

/** Hit the gateway's real GET /health. Any HTTP answer proves reachability. */
export async function testGatewayConnection(input?: string): Promise<GatewayTestResult> {
  const base = input ? normalizeGatewayUrl(input) : getGatewayUrl();
  if (!base) return { ok: false, error: "Invalid server URL" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${base}/health`, { signal: controller.signal });
    return { ok: res.ok, status: res.status };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.name === "AbortError" ? "Timed out after 5s" : err?.message || "Unreachable",
    };
  } finally {
    clearTimeout(timer);
  }
}
