"use client";

import type { StaffUser } from "./types";

export const PUBLIC_API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1"
).replace(/\/$/, "");

const TOKEN_KEY = "roadline_access";
const REFRESH_KEY = "roadline_refresh";
const USER_KEY = "roadline_user";

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function firstDetail(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const message = firstDetail(item);
      if (message) return message;
    }
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      const message = firstDetail(item);
      if (message) return message;
    }
  }
  return "";
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return firstDetail(error.details) || error.message || fallback;
  }
  if (error instanceof Error) return error.message || fallback;
  return fallback;
}

export function getStoredUser(): StaffUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StaffUser;
  } catch {
    return null;
  }
}

export function storeSession(
  access: string,
  refresh: string,
  user: StaffUser,
): void {
  window.localStorage.setItem(TOKEN_KEY, access);
  window.localStorage.setItem(REFRESH_KEY, refresh);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export async function logout(): Promise<void> {
  const access = window.localStorage.getItem(TOKEN_KEY);
  const refresh = window.localStorage.getItem(REFRESH_KEY);
  clearSession();
  if (!refresh) return;
  try {
    await fetch(`${PUBLIC_API_URL}/auth/logout/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
      },
      body: JSON.stringify({ refresh }),
    });
  } catch {
    // The local session is already cleared.
  }
}

export async function login(
  email: string,
  password: string,
): Promise<StaffUser> {
  const response = await fetch(`${PUBLIC_API_URL}/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      data?.error?.message || "Unable to sign in with those credentials.",
      response.status,
      data?.error?.details,
    );
  }
  storeSession(data.access, data.refresh, data.user);
  return data.user as StaffUser;
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = window.localStorage.getItem(REFRESH_KEY);
  if (!refresh) return null;
  try {
    const response = await fetch(`${PUBLIC_API_URL}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const access = data.access as string;
    window.localStorage.setItem(TOKEN_KEY, access);
    if (data.refresh) {
      window.localStorage.setItem(REFRESH_KEY, data.refresh as string);
    }
    return access;
  } catch {
    return null;
  }
}

export async function adminFetch<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const access = window.localStorage.getItem(TOKEN_KEY);
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (access) headers.set("Authorization", `Bearer ${access}`);

  const response = await fetch(`${PUBLIC_API_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && retry) {
    const newAccess = await refreshAccessToken();
    if (newAccess) return adminFetch<T>(path, options, false);
    clearSession();
    throw new ApiError("Your session has expired. Please sign in again.", 401);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      data?.error?.message ||
        data?.detail ||
        "The request could not be completed.",
      response.status,
      data?.error?.details || data,
    );
  }
  return data as T;
}
