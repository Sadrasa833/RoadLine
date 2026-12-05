import type { NextRequest } from "next/server";
import { cookies } from "next/headers";

import {
  ACCESS_COOKIE,
  API_BASE,
  apiError,
  backendRequestHeaders,
  bffMaxBodyBytes,
  clearSessionCookies,
  isSameOrigin,
  readLimitedBody,
  refreshSession,
} from "@/lib/bff";

type RouteContext = { params: Promise<{ path: string[] }> };

const SAFE_SEGMENT = /^[A-Za-z0-9_-]+$/;

async function forward(
  request: NextRequest,
  context: RouteContext,
): Promise<Response> {
  const { path } = await context.params;

  if (!path.length || path.some((segment) => !SAFE_SEGMENT.test(segment))) {
    return apiError(404, "Not found.", "NOT_FOUND");
  }

  if (!isSameOrigin(request)) {
    return apiError(403, "This request was rejected.", "FORBIDDEN");
  }

  const store = await cookies();
  const access = store.get(ACCESS_COOKIE)?.value;

  const headers = backendRequestHeaders(
    { Accept: "application/json" },
    request,
  );
  let body: Uint8Array<ArrayBuffer> | undefined;
  if (!["GET", "HEAD"].includes(request.method)) {
    const result = await readLimitedBody(request, bffMaxBodyBytes());
    if (!result.ok) {
      if (result.reason === "too_large") {
        return apiError(
          413,
          "The request body is too large.",
          "PAYLOAD_TOO_LARGE",
        );
      }
      return apiError(400, "Unable to read the request body.", "INVALID_BODY");
    }
    if (result.body.byteLength) {
      body = result.body;
      headers.set(
        "Content-Type",
        request.headers.get("content-type") || "application/json",
      );
    }
  }

  const target = new URL(`${API_BASE}/admin/${path.join("/")}/`);
  target.search = new URL(request.url).search;

  async function callBackend(token?: string): Promise<Response> {
    const requestHeaders = new Headers(headers);
    if (token) requestHeaders.set("Authorization", `Bearer ${token}`);
    return fetch(target, {
      method: request.method,
      headers: requestHeaders,
      body,
      cache: "no-store",
    });
  }

  let backendResponse: Response;
  try {
    backendResponse = await callBackend(access);
  } catch {
    return apiError(
      503,
      "The operations service is unavailable. Please try again shortly.",
      "UNAVAILABLE",
    );
  }

  if (backendResponse.status === 401) {
    const newAccess = await refreshSession(store, request);
    if (!newAccess) {
      clearSessionCookies(store);
      return apiError(
        401,
        "Your session has expired. Please sign in again.",
        "UNAUTHORIZED",
      );
    }
    try {
      backendResponse = await callBackend(newAccess);
    } catch {
      return apiError(
        503,
        "The operations service is unavailable. Please try again shortly.",
        "UNAVAILABLE",
      );
    }
  }

  if (backendResponse.status === 401) {
    clearSessionCookies(store);
  }

  const responseBody =
    backendResponse.status === 204 ? null : backendResponse.body;
  const responseHeaders = new Headers({ "Cache-Control": "no-store" });
  const contentType = backendResponse.headers.get("content-type");
  if (contentType) responseHeaders.set("Content-Type", contentType);
  const disposition = backendResponse.headers.get("content-disposition");
  if (disposition) responseHeaders.set("Content-Disposition", disposition);

  return new Response(responseBody, {
    status: backendResponse.status,
    headers: responseHeaders,
  });
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
export const PUT = forward;
export const DELETE = forward;
