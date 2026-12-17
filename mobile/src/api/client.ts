/**
 * Typed REST client with transparent token refresh.
 * Access token: short-lived (15min), stored in memory.
 * Refresh token: 7-day opaque, in device-secure storage.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuthStore } from "../lib/authStore";
import { ensureGatewayLoaded, getGatewayUrl } from "../lib/gateway";

export { getGatewayUrl };
/** Build-time snapshot for compatibility; requests use getGatewayUrl() per call. */
export const GATEWAY_URL = getGatewayUrl();

let _accessToken: string | null = null;
let isRefreshing = false;
let failedQueue: Array<{ resolve: (value?: any) => void; reject: (reason?: any) => void }> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

export function setAccessToken(token: string): void {
  _accessToken = token;
}

export function clearAccessToken(): void {
  _accessToken = null;
}

export function getAccessToken(): string | null {
  return _accessToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  await ensureGatewayLoaded();
  let headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (_accessToken) headers.Authorization = `Bearer ${_accessToken}`;

  let res: Response;
  try {
    res = await fetch(`${getGatewayUrl()}/v1${path}`, { ...options, headers });
  } catch (err: any) {
    throw new ApiError(err?.message || "Network request failed. Couldn't reach server.", 0, "NETWORK_ERROR");
  }

  // Intercept 401 Unauthorized for token refresh
  if (res.status === 401) {
    // If it's the refresh endpoint failing, we can't refresh
    if (path === "/identity/token/refresh") {
      throw new ApiError("Session expired", 401, "UNAUTHORIZED");
    }

    // Do not attempt refresh on login or register, as 401 means invalid credentials
    if (path === "/identity/login" || path === "/agent/login" || path === "/identity/register") {
      const body = await res.json().catch(() => ({}));
      const msg = body?.error?.message || body?.message || "Invalid credentials";
      const code = body?.error?.code || "UNAUTHORIZED";
      throw new ApiError(msg, 401, code);
    }

    if (isRefreshing) {
      // If already refreshing, wait for it to finish and retry
      try {
        const newToken = await new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        });
        headers.Authorization = `Bearer ${newToken}`;
        const retryRes = await fetch(`${getGatewayUrl()}/v1${path}`, { ...options, headers });
        if (!retryRes.ok) throw new ApiError("Retry failed", retryRes.status);
        if (retryRes.status === 204 || retryRes.headers.get("content-length") === "0") return {} as T;
        return retryRes.json();
      } catch (err) {
        throw new ApiError("Session expired", 401, "UNAUTHORIZED");
      }
    }

    // Start refreshing
    isRefreshing = true;
    try {
      const rt = await AsyncStorage.getItem("refresh_token");
      if (!rt) throw new Error("No refresh token");

      const refreshRes = await fetch(`${getGatewayUrl()}/v1/identity/token/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Refresh-Token": rt,
        },
      });

      if (!refreshRes.ok) {
        throw new Error("Refresh failed");
      }

      const body = await refreshRes.json();
      const d = body.data;
      setAccessToken(d.access_token);
      await AsyncStorage.setItem("refresh_token", d.refresh_token);

      processQueue(null, d.access_token);
      isRefreshing = false;

      // Retry original request
      headers.Authorization = `Bearer ${d.access_token}`;
      const retryRes = await fetch(`${getGatewayUrl()}/v1${path}`, { ...options, headers });
      if (!retryRes.ok) throw new ApiError("Retry failed after refresh", retryRes.status);
      if (retryRes.status === 204 || retryRes.headers.get("content-length") === "0") return {} as T;
      return retryRes.json();
    } catch (err) {
      processQueue(err as Error, null);
      isRefreshing = false;
      
      // Clear storage and logout immediately
      await AsyncStorage.removeItem("refresh_token");
      clearAccessToken();
      // Delay logout slightly to avoid circular dependency execution order issues
      setTimeout(() => {
        useAuthStore.getState().logout();
      }, 0);
      throw new ApiError("Session expired", 401, "UNAUTHORIZED");
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message =
      body?.error?.message ||
      body?.message ||
      body?.error?.code ||
      (typeof body?.error === "string" ? body.error : null) ||
      `API error ${res.status}`;
    const code = body?.error?.code || `HTTP_${res.status}`;
    throw new ApiError(message, res.status, code);
  }

  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return {} as T;
  }
  return res.json();
}
