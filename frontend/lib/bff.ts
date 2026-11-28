import type { cookies } from "next/headers";

type CookieStore = Awaited<ReturnType<typeof cookies>>;

export const ACCESS_COOKIE = "roadline_access";
export const REFRESH_COOKIE = "roadline_refresh";
export const USER_COOKIE = "roadline_user";

export const API_BASE = (
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/$/, "");

function secureCookies(): boolean {
  const override = process.env.COOKIE_SECURE;
  if (override) return override.trim().toLowerCase() === "true";
  return (process.env.NEXT_PUBLIC_SITE_URL || "").startsWith("https://");
}

function tokenMaxAge(token: string, fallback: number): number {
  const payload = token.split(".")[1];
  if (!payload) return fallback;
  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(
      Buffer.from(normalized, "base64").toString("utf8"),
    ) as { exp?: number };
    const seconds = Number(decoded.exp) - Math.floor(Date.now() / 1000);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  } catch {
    return fallback;
  }
}

function baseCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: secureCookies(),
    maxAge,
  };
}

export function setSessionCookies(
  store: CookieStore,
  access: string,
  refresh: string,
  user?: unknown,
): void {
  store.set(ACCESS_COOKIE, access, baseCookieOptions(tokenMaxAge(access, 1800)));
  const refreshAge = tokenMaxAge(refresh, 86400);
  store.set(REFRESH_COOKIE, refresh, baseCookieOptions(refreshAge));
  if (user !== undefined) {
    store.set(USER_COOKIE, JSON.stringify(user), baseCookieOptions(refreshAge));
  }
}

export function clearSessionCookies(store: CookieStore): void {
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
  store.delete(USER_COOKIE);
}

export async function refreshSession(
  store: CookieStore,
): Promise<string | null> {
  const refresh = store.get(REFRESH_COOKIE)?.value;
  if (!refresh) return null;
  try {
    const response = await fetch(`${API_BASE}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      access?: string;
      refresh?: string;
    };
    if (!data.access) return null;
    setSessionCookies(store, data.access, data.refresh || refresh);
    return data.access;
  } catch {
    return null;
  }
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function apiError(
  status: number,
  message: string,
  code = "ERROR",
): Response {
  return Response.json(
    { error: { code, message, details: null } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
