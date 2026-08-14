/**
 * Typed REST client with transparent token refresh.
 * Access token: short-lived (15min), stored in memory.
 * Refresh token: 7-day opaque, in device-secure storage.
 */
const GATEWAY_URL = process.env.EXPO_PUBLIC_GATEWAY_URL ?? "http://localhost:8000";

let _accessToken: string | null = null;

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
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (_accessToken) headers.Authorization = `Bearer ${_accessToken}`;

  let res: Response;
  try {
    res = await fetch(`${GATEWAY_URL}/v1${path}`, { ...options, headers });
  } catch (err: any) {
    throw new ApiError(err?.message || "Network request failed. Couldn't reach server.", 0, "NETWORK_ERROR");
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
