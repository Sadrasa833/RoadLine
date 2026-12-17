import { NextResponse, type NextRequest } from "next/server";

const ACCESS_COOKIE = "sam_access";
const REFRESH_COOKIE = "sam_refresh";
const USER_COOKIE = "sam_user";

function sessionRole(request: NextRequest): string | null {
  const raw = request.cookies.get(USER_COOKIE)?.value;
  if (!raw) return null;
  try {
    const user = JSON.parse(raw) as { role?: unknown };
    return typeof user.role === "string" ? user.role : null;
  } catch {
    return null;
  }
}

function landingPath(role: string | null): string {
  return role === "executive" ? "/admin/executive" : "/admin";
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession =
    request.cookies.has(ACCESS_COOKIE) || request.cookies.has(REFRESH_COOKIE);
  const role = sessionRole(request);

  if (pathname === "/admin/login") {
    if (hasSession) {
      return NextResponse.redirect(new URL(landingPath(role), request.url));
    }
    return NextResponse.next();
  }

  if (!hasSession) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  if (role === "executive" && !pathname.startsWith("/admin/executive")) {
    return NextResponse.redirect(new URL("/admin/executive", request.url));
  }

  if (
    role &&
    role !== "admin" &&
    role !== "executive" &&
    pathname.startsWith("/admin/executive")
  ) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
