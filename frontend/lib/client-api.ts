import type { StaffUser } from "./types";

export const PUBLIC_API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1"
).replace(/\/$/, "");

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

export async function login(
  email: string,
  password: string,
): Promise<StaffUser> {
  const response = await fetch("/api/auth/login", {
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
  return data.user;
}

export async function logout(): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    // The server clears its cookies; navigation still returns to sign-in.
  }
}

export async function adminFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const [pathname, search] = path.split("?");
  const normalizedPath = `/api${pathname.replace(/\/+$/, "")}${
    search ? `?${search}` : ""
  }`;

  const response = await fetch(normalizedPath, {
    ...options,
    headers,
    cache: "no-store",
  });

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
