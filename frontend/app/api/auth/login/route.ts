import { cookies } from "next/headers";

import {
  API_BASE,
  apiError,
  backendRequestHeaders,
  isSameOrigin,
  readLimitedBody,
  setSessionCookies,
} from "@/lib/bff";

const MAX_LOGIN_BODY_BYTES = 10_000;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return apiError(403, "This sign-in request was rejected.", "FORBIDDEN");
  }

  const limited = await readLimitedBody(request, MAX_LOGIN_BODY_BYTES);
  if (!limited.ok) {
    if (limited.reason === "too_large") {
      return apiError(
        413,
        "The sign-in request is too large.",
        "PAYLOAD_TOO_LARGE",
      );
    }
    return apiError(400, "Invalid sign-in request.", "VALIDATION_ERROR");
  }
  if (!limited.body.byteLength) {
    return apiError(400, "Invalid sign-in request.", "VALIDATION_ERROR");
  }
  const raw = new TextDecoder().decode(limited.body);

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${API_BASE}/auth/login/`, {
      method: "POST",
      headers: backendRequestHeaders(
        {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        request,
      ),
      body: raw,
      cache: "no-store",
    });
  } catch {
    return apiError(
      503,
      "The sign-in service is unavailable. Please try again shortly.",
      "UNAVAILABLE",
    );
  }

  const data = (await backendResponse.json().catch(() => null)) as {
    access?: string;
    refresh?: string;
    user?: unknown;
    error?: unknown;
  } | null;

  if (
    !backendResponse.ok ||
    !data ||
    typeof data.access !== "string" ||
    typeof data.refresh !== "string"
  ) {
    return Response.json(
      data ?? {
        error: {
          code: "LOGIN_FAILED",
          message: "Unable to sign in with those credentials.",
          details: null,
        },
      },
      {
        status: backendResponse.status || 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  const store = await cookies();
  setSessionCookies(store, data.access, data.refresh, data.user);

  return Response.json(
    { user: data.user },
    { headers: { "Cache-Control": "no-store" } },
  );
}
