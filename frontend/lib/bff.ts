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

export const DEFAULT_BFF_MAX_BODY_BYTES = 5 * 1024 * 1024;
const BFF_MAX_BODY_CEILING = 50 * 1024 * 1024;

export function bffMaxBodyBytes(): number {
  const configured = process.env.BFF_MAX_REQUEST_BYTES?.trim();
  if (!configured) return DEFAULT_BFF_MAX_BODY_BYTES;
  const parsed = Number(configured);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return DEFAULT_BFF_MAX_BODY_BYTES;
  }
  return Math.min(parsed, BFF_MAX_BODY_CEILING);
}

function declaredContentLength(request: Request): number | null {
  const header = request.headers.get("content-length");
  if (!header) return null;
  const value = header.trim();
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return null;
  return parsed;
}

export type LimitedBodyResult =
  | { ok: true; body: Uint8Array<ArrayBuffer> }
  | { ok: false; reason: "too_large" | "read_error" };

export async function readLimitedBody(
  request: Request,
  maxBytes: number,
): Promise<LimitedBodyResult> {
  const declared = declaredContentLength(request);
  if (declared !== null && declared > maxBytes) {
    return { ok: false, reason: "too_large" };
  }

  if (!request.body) {
    return { ok: true, body: new Uint8Array() };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    return { ok: false, reason: "read_error" };
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, body };
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function allowsInsecureLocalhost(url: URL): boolean {
  const override = process.env.BFF_ALLOW_INSECURE_LOCALHOST
    ?.trim()
    .toLowerCase();
  return (
    (override === "true" || override === "1") &&
    url.protocol === "http:" &&
    LOCAL_HOSTS.has(url.hostname)
  );
}

function hasInsecureLocalhostOverride(): boolean {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (!configured) return false;
  try {
    return allowsInsecureLocalhost(new URL(configured));
  } catch {
    return false;
  }
}

export function secureCookies(): boolean {
  if (hasInsecureLocalhostOverride()) return false;
  if (process.env.NODE_ENV === "production") return true;
  const override = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (override === "true" || override === "1") return true;
  if (override === "false" || override === "0") return false;
  return (process.env.NEXT_PUBLIC_SITE_URL || "").startsWith("https://");
}

export function backendRequestHeaders(
  extra?: HeadersInit,
  request?: Request,
): Headers {
  const headers = new Headers(extra);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  if (
    !hasInsecureLocalhostOverride() &&
    (process.env.NODE_ENV === "production" ||
      siteUrl.startsWith("https://") ||
      secureCookies())
  ) {
    // Django runs with SECURE_SSL_REDIRECT in production. The Next.js server
    // reaches Django over the private network, so it must forward the original
    // public scheme for the proxy header Django trusts.
    headers.set("X-Forwarded-Proto", "https");
  }
  const forwardedFor =
    request?.headers.get("x-forwarded-for") ||
    request?.headers.get("x-real-ip");
  if (forwardedFor) {
    // Preserve the client address through the BFF so Django's IP throttles
    // remain per-client instead of collapsing into one shared bucket.
    headers.set("X-Forwarded-For", forwardedFor);
  }
  return headers;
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
  request?: Request,
): Promise<string | null> {
  const refresh = store.get(REFRESH_COOKIE)?.value;
  if (!refresh) return null;
  try {
    const response = await fetch(`${API_BASE}/auth/refresh/`, {
      method: "POST",
      headers: backendRequestHeaders(
        {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        request,
      ),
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

function expectedOrigin(request: Request): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    try {
      const url = new URL(configured);
      if (
        process.env.NODE_ENV === "production" &&
        url.protocol !== "https:" &&
        !allowsInsecureLocalhost(url)
      ) {
        return null;
      }
      return url.origin;
    } catch {
      return null;
    }
  }
  if (process.env.NODE_ENV === "production") return null;
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = (forwardedHost || request.headers.get("host") || "")
    .split(",")[0]
    .trim();
  if (!host) return null;
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim();
  const protocol = forwardedProto || new URL(request.url).protocol.slice(0, -1);
  return `${protocol}://${host}`;
}

export function isSameOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  const safeMethod = ["GET", "HEAD", "OPTIONS"].includes(method);
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "none"].includes(fetchSite)) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) return safeMethod;

  const expected = expectedOrigin(request);
  if (!expected) return false;
  try {
    return new URL(origin).origin === expected;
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
