"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Plus,
  RefreshCw,
  Truck,
} from "lucide-react";

import { StatusBadge } from "@/components/admin/status-badge";
import { ApiError, adminFetch } from "@/lib/client-api";
import { SERVICE_CATEGORY_LABELS } from "@/lib/content";
import type { DashboardData } from "@/lib/types";
import { formatDate, formatDateTime, humanizeStatus } from "@/lib/utils";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const result = await adminFetch<DashboardData>("/admin/dashboard/");
      setData(result);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/admin/login");
        return;
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "The dashboard could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-32 animate-pulse border border-slate-200 bg-white"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="border border-red-200 bg-white p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
        <h2 className="mt-4 font-display text-2xl font-bold uppercase text-navy">
          Dashboard unavailable
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{error}</p>
        <button type="button" onClick={load} className="btn btn-dark mt-5">
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      </div>
    );
  }

  const cards = [
    {
      label: "Total requests",
      value: data.totals.all,
      icon: ClipboardList,
      color: "bg-blue/10 text-blue",
      detail: `${data.today.new} received today`,
    },
    {
      label: "Needs review",
      value: data.totals.new + data.totals.pending,
      icon: Clock3,
      color: "bg-amber-50 text-amber-600",
      detail: `${data.totals.new} new · ${data.totals.pending} pending`,
    },
    {
      label: "Active jobs",
      value: data.totals.active,
      icon: Truck,
      color: "bg-blue/10 text-blue",
      detail: "Confirmed through in progress",
    },
    {
      label: "Completed",
      value: data.totals.completed,
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-600",
      detail: `${data.totals.cancelled} cancelled overall`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-slate-400">
            {formatDateTime(data.generated_at)}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            A live view of request intake and current workload.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={load}
            className="btn btn-outline-dark min-h-10 px-3 py-2"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <Link href="/admin/requests" className="btn btn-dark min-h-10 px-4 py-2">
            Open requests
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="relative overflow-hidden border border-slate-200 bg-white p-5"
          >
            <div className="flex items-start justify-between">
              <span className={`grid h-10 w-10 place-items-center ${card.color}`}>
                <card.icon className="h-5 w-5" />
              </span>
              <span className="font-display text-4xl font-bold text-slate-100">
                {String(card.value).padStart(2, "0")}
              </span>
            </div>
            <p className="mt-5 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              {card.label}
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-navy">
              {card.value}
            </p>
            <p className="mt-1 text-[0.66rem] text-slate-400">{card.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
        <section className="overflow-hidden border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-navy">Recent requests</h2>
              <p className="mt-0.5 text-[0.64rem] text-slate-400">
                Newest intake across all services
              </p>
            </div>
            <Link
              href="/admin/requests"
              className="inline-flex items-center gap-1 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-blue hover:text-blue"
            >
              View all
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[0.56rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Service</th>
                  <th className="px-3 py-3">Pickup</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recent_requests.map((request) => (
                  <tr
                    key={request.id}
                    className="group transition hover:bg-slate-50"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/admin/requests/${request.id}`}
                        className="font-mono text-[0.7rem] font-semibold text-blue hover:text-blue"
                      >
                        {request.reference}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="text-[0.76rem] font-semibold text-navy">
                        {request.customer_name}
                      </p>
                      <p className="mt-0.5 text-[0.62rem] text-slate-400">
                        {request.customer_phone}
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="text-[0.72rem] text-slate-600">
                        {request.service}
                      </p>
                      <p className="mt-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.06em] text-slate-400">
                        {request.service_category_label ||
                          SERVICE_CATEGORY_LABELS[
                            request.service_category || ""
                          ] ||
                          ""}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-[0.72rem] text-slate-600">
                      {request.pickup_city}
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge status={request.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right text-[0.66rem] text-slate-400">
                      {formatDate(request.created_at)}
                    </td>
                  </tr>
                ))}
                {data.recent_requests.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <ClipboardList className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-3 text-sm font-medium text-slate-500">
                        No requests have been submitted yet.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-bold text-navy">Today</h2>
            </div>
            <div className="grid grid-cols-2 divide-x divide-slate-200">
              <div className="p-5">
                <CalendarDays className="h-5 w-5 text-blue" />
                <p className="mt-4 font-display text-3xl font-bold text-navy">
                  {data.today.scheduled}
                </p>
                <p className="mt-1 text-[0.62rem] uppercase tracking-wider text-slate-400">
                  Scheduled
                </p>
              </div>
              <div className="p-5">
                <Plus className="h-5 w-5 text-blue" />
                <p className="mt-4 font-display text-3xl font-bold text-navy">
                  {data.today.new}
                </p>
                <p className="mt-1 text-[0.62rem] uppercase tracking-wider text-slate-400">
                  New intake
                </p>
              </div>
            </div>
            <div className="border-t border-slate-200 px-5 py-4">
              <div className="flex items-center justify-between text-[0.68rem]">
                <span className="text-slate-400">Unread notifications</span>
                <span className="font-bold text-navy">
                  {data.unread_notifications}
                </span>
              </div>
            </div>
          </section>

          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-bold text-navy">Latest activity</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {data.recent_notifications.map((notification) => (
                <div key={notification.id} className="px-5 py-4">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        notification.is_read ? "bg-slate-300" : "bg-blue"
                      }`}
                    />
                    <div>
                      <p className="text-[0.72rem] font-semibold leading-5 text-navy">
                        {notification.title}
                      </p>
                      <p className="mt-1 text-[0.66rem] leading-5 text-slate-400">
                        {humanizeStatus(notification.kind)} ·{" "}
                        {formatDateTime(notification.created_at)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              {data.recent_notifications.length === 0 && (
                <p className="px-5 py-8 text-center text-xs text-slate-400">
                  No recent notifications.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      <section className="grid gap-3 border border-slate-200 bg-white p-5 sm:grid-cols-3">
        {[
          {
            href: "/admin/requests?status=new",
            label: "Review new requests",
            detail: `${data.totals.new} waiting`,
          },
          {
            href: "/admin/fleet",
            label: "Check fleet availability",
            detail: "Units & categories",
          },
          {
            href: "/admin/drivers",
            label: "Review driver status",
            detail: "Assignments & availability",
          },
        ].map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="group flex items-center justify-between border border-slate-200 p-4 transition hover:border-blue/30 hover:bg-slate-50"
          >
            <div>
              <p className="text-[0.72rem] font-semibold text-navy">
                {action.label}
              </p>
              <p className="mt-0.5 text-[0.62rem] text-slate-400">
                {action.detail}
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-blue" />
          </Link>
        ))}
      </section>
    </div>
  );
}
