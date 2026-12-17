import type { Metadata } from "next";
import { cookies } from "next/headers";

import { AdminShell } from "@/components/admin/admin-shell";
import { USER_COOKIE } from "@/lib/bff";
import type { StaffUser } from "@/lib/types";

export const metadata: Metadata = {
  title: {
    default: "Staff Portal",
    template: "%s | SAM Services Group Staff",
  },
  robots: { index: false, follow: false, nocache: true },
};

function readUser(raw: string | undefined): StaffUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StaffUser>;
    if (
      typeof parsed.name === "string" &&
      typeof parsed.role === "string" &&
      typeof parsed.email === "string"
    ) {
      return {
        id: String(parsed.id || ""),
        email: parsed.email,
        name: parsed.name,
        role: parsed.role as StaffUser["role"],
      };
    }
  } catch {
    return null;
  }
  return null;
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const store = await cookies();
  const user = readUser(store.get(USER_COOKIE)?.value);

  return <AdminShell initialUser={user}>{children}</AdminShell>;
}
