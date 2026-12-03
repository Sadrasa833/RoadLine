"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Bell,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Truck,
  UsersRound,
  X,
} from "lucide-react";

import { logout as revokeSession } from "@/lib/client-api";
import type { StaffUser } from "@/lib/types";
import { cn } from "@/lib/utils";

import { Logo } from "../site/logo";

const operationsRoles: StaffUser["role"][] = [
  "admin",
  "dispatcher",
  "editor",
];

const navigation = [
  {
    href: "/admin/executive",
    label: "Executive",
    icon: BarChart3,
    exact: true,
    roles: ["admin", "executive"] as StaffUser["role"][],
  },
  {
    href: "/admin",
    label: "Dashboard",
    icon: LayoutDashboard,
    exact: true,
    roles: operationsRoles,
  },
  {
    href: "/admin/requests",
    label: "Requests",
    icon: ClipboardList,
    exact: false,
    roles: operationsRoles,
  },
  {
    href: "/admin/fleet",
    label: "Fleet",
    icon: Truck,
    exact: false,
    roles: operationsRoles,
  },
  {
    href: "/admin/drivers",
    label: "Drivers",
    icon: UsersRound,
    exact: false,
    roles: operationsRoles,
  },
];

function titleForPath(pathname: string): string {
  if (pathname.startsWith("/admin/executive")) return "Executive command center";
  if (pathname === "/admin") return "Operations overview";
  if (pathname.startsWith("/admin/requests/")) return "Request detail";
  if (pathname.startsWith("/admin/requests")) return "Service requests";
  if (pathname.startsWith("/admin/fleet")) return "Fleet";
  if (pathname.startsWith("/admin/drivers")) return "Drivers";
  return "Staff portal";
}

export function AdminShell({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser: StaffUser | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === "/admin/login";
  const [user, setUser] = useState<StaffUser | null>(initialUser);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (isLogin) return;
    if (!initialUser) {
      router.replace("/admin/login");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(initialUser);
    if (
      initialUser.role === "executive" &&
      !pathname.startsWith("/admin/executive")
    ) {
      router.replace("/admin/executive");
    }
  }, [isLogin, initialUser, pathname, router]);

  const visibleNavigation = user
    ? navigation.filter((item) => item.roles.includes(user.role))
    : [];

  async function logout() {
    await revokeSession();
    router.replace("/admin/login");
    router.refresh();
  }

  if (isLogin) return <>{children}</>;

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f6f8]">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-orange" />
          Checking your session...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f6f8]">
      {menuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        className={cn(
          "admin-sidebar fixed inset-y-0 left-0 z-50 flex w-[262px] flex-col bg-ink text-white transition-transform duration-300 lg:translate-x-0",
          menuOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-5">
          <div onClick={() => setMenuOpen(false)}>
            <Logo inverted />
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="grid h-9 w-9 place-items-center text-white/50 hover:text-white lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-6">
          <p className="px-3 text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/25">
            {user.role === "executive" ? "Intelligence" : "Workspace"}
          </p>
          <nav className="mt-3 space-y-1">
            {visibleNavigation.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "group flex items-center gap-3 px-3 py-2.5 text-[0.78rem] font-medium transition",
                    active
                      ? "bg-white/[0.08] text-white"
                      : "text-white/45 hover:bg-white/[0.04] hover:text-white/80",
                  )}
                >
                  <item.icon
                    className={cn(
                      "h-4 w-4",
                      active ? "text-orange" : "text-white/30 group-hover:text-white/60",
                    )}
                  />
                  {item.label}
                  {active && <span className="ml-auto h-1.5 w-1.5 bg-orange" />}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto p-4">
          <div className="border border-white/10 bg-white/[0.03] p-4">
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.14em] text-orange">
              Demonstration
            </p>
            <p className="mt-2 text-[0.65rem] leading-5 text-white/35">
              Records are sample content. Verify workflows and permissions
              before production use.
            </p>
          </div>
          <Link
            href="/"
            target="_blank"
            className="mt-3 flex items-center gap-2 px-3 py-2 text-[0.7rem] text-white/40 transition hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View public website
          </Link>
        </div>
      </aside>

      <div className="admin-content lg:pl-[262px]">
        <header className="admin-header sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:h-20 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="grid h-10 w-10 place-items-center border border-slate-200 text-navy lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-[0.55rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                {user.role === "executive"
                  ? "Executive intelligence"
                  : "Dispatch console"}
              </p>
              <h1 className="mt-0.5 font-display text-xl font-bold uppercase tracking-wide text-navy lg:text-2xl">
                {titleForPath(pathname)}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            {user.role !== "executive" && (
              <Link
                href="/admin/requests?status=new"
                className="relative grid h-9 w-9 place-items-center text-slate-400 transition hover:text-navy"
                aria-label="Open new requests"
              >
                <Bell className="h-4.5 w-4.5" />
              </Link>
            )}
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="hidden items-center gap-3 sm:flex">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-xs font-bold text-white">
                {user.name
                  .split(" ")
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </span>
              <div className="hidden leading-tight md:block">
                <p className="text-xs font-semibold text-navy">{user.name}</p>
                <p className="mt-0.5 text-[0.58rem] uppercase tracking-wider text-slate-400">
                  {user.role}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="grid h-9 w-9 place-items-center text-slate-400 transition hover:text-red-600"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="admin-main p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
