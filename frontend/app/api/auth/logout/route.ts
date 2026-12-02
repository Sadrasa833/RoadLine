import { cookies } from "next/headers";

import {
  API_BASE,
  REFRESH_COOKIE,
  apiError,
  backendRequestHeaders,
  clearSessionCookies,
  isSameOrigin,
} from "@/lib/bff";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return apiError(403, "This sign-out request was rejected.", "FORBIDDEN");
  }

  const store = await cookies();
  const refresh = store.get(REFRESH_COOKIE)?.value;

  if (refresh) {
    try {
      await fetch(`${API_BASE}/auth/logout/`, {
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
    } catch {
      // Local cookies are cleared regardless of backend availability.
    }
  }

  clearSessionCookies(store);
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
