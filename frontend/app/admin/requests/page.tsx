"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import { StatusBadge } from "@/components/admin/status-badge";
import { ApiError, adminFetch } from "@/lib/client-api";
import { SERVICE_CATEGORY_LABELS } from "@/lib/content";
import type { AdminRequest, Paginated } from "@/lib/types";
import { cn, formatDate, humanizeStatus } from "@/lib/utils";

const statuses = [
  "",
  "new",
  "pending_review",
  "quoted",
  "confirmed",
  "driver_assigned",
  "en_route",
  "in_progress",
  "completed",
  "cancelled",
];

const categories = [
  { value: "", label: "All categories" },
  { value: "roadside_assistance", label: "Roadside Assistance" },
  { value: "towing", label: "Towing Services" },
  { value: "transportation", label: "Transportation" },
  { value: "legacy", label: "Legacy / uncategorized" },
];

function AdminRequests() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "";
  const initialCategory = categories.some(
    (item) => item.value === searchParams.get("category"),
  )
    ? (searchParams.get("category") as string)
    : "";
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [category, setCategory] = useState(initialCategory);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<AdminRequest> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (category) params.set("service__category", category);
      if (page > 1) params.set("page", String(page));
      try {
        const result = await adminFetch<Paginated<AdminRequest>>(
          `/admin/requests/?${params.toString()}`,
        );
        if (!ignore) setData(result);
      } catch (caught) {
        if (ignore) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/admin/login");
          return;
        }
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Requests could not be loaded.",
        );
      } finally {
        if (!ignore) setLoading(false);
      }
    }, search ? 300 : 0);

    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [search, status, category, page, reloadKey, router]);

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 20)) : 1;
  const from = data && data.count > 0 ? (page - 1) * 20 + 1 : 0;
  const to = data ? Math.min(page * 20, data.count) : 0;

  function chooseStatus(value: string) {
    setStatus(value);
    setPage(1);
  }

  function chooseCategory(value: string) {
    setCategory(value);
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 border border-slate-200 bg-white p-4 lg:grid-cols-[1fr_200px_220px_auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search reference, customer, phone, address..."
            className="field-input min-h-10 py-2 pl-9 pr-9 text-xs"
            aria-label="Search requests"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center text-slate-400 hover:text-navy"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          value={status}
          onChange={(event) => chooseStatus(event.target.value)}
          className="field-input min-h-10 py-2 text-xs"
          aria-label="Filter by status"
        >
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item ? humanizeStatus(item) : "All statuses"}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(event) => chooseCategory(event.target.value)}
          className="field-input min-h-10 py-2 text-xs"
          aria-label="Filter by service category"
        >
          {categories.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          className="btn btn-outline-dark min-h-10 px-4 py-2"
          disabled={loading}
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          Refresh
        </button>
      </div>

      <div className="overflow-hidden border border-slate-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-[0.65rem] text-slate-400">
            <ClipboardList className="h-4 w-4" />
            {data ? (
              data.count > 0 ? (
                <span>
                  Showing <strong className="text-navy">{from}</strong>&ndash;
                  <strong className="text-navy">{to}</strong> of{" "}
                  <strong className="text-navy">{data.count}</strong> requests
                </span>
              ) : (
                <span>
                  Showing <strong className="text-navy">0</strong> requests
                </span>
              )
            ) : (
              "Loading requests..."
            )}
          </div>
          {(search || status || category) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                chooseStatus("");
                chooseCategory("");
              }}
              className="text-left text-[0.6rem] font-bold uppercase tracking-[0.08em] text-blue hover:text-blue"
            >
              Clear filters
            </button>
          )}
        </div>

        {error ? (
          <div className="p-10 text-center">
            <AlertCircle className="mx-auto h-7 w-7 text-red-500" />
            <p className="mt-3 text-sm text-slate-600">{error}</p>
          </div>
        ) : loading && !data ? (
          <div className="space-y-2 p-5">
            {[0, 1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-14 animate-pulse bg-slate-100"
              />
            ))}
          </div>
        ) : data && data.results.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[0.55rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  <th className="px-5 py-3">Request</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Service & route</th>
                  <th className="px-3 py-3">Schedule</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Assignment</th>
                  <th className="px-5 py-3 text-right">Received</th>
                </tr>
              </thead>
              <tbody
                className={cn(
                  "divide-y divide-slate-100 transition",
                  loading && "opacity-50",
                )}
              >
                {data.results.map((request) => (
                  <tr
                    key={request.id}
                    className="group transition hover:bg-slate-50"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/admin/requests/${request.id}`}
                        className="inline-flex items-center gap-1.5 font-mono text-[0.7rem] font-semibold text-blue hover:text-blue"
                      >
                        {request.reference}
                        <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                      </Link>
                      <p className="mt-1 text-[0.58rem] uppercase tracking-wider text-slate-400">
                        {humanizeStatus(request.request_type)}
                      </p>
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
                      <p className="text-[0.72rem] font-medium text-slate-700">
                        {request.service}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {(request.service_category_label ||
                          SERVICE_CATEGORY_LABELS[
                            request.service_category || ""
                          ]) && (
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[0.52rem] font-bold uppercase tracking-[0.06em] ring-1",
                              request.service_is_legacy
                                ? "bg-amber-50 text-amber-800 ring-amber-200"
                                : "bg-blue-tint text-blue ring-blue/15",
                            )}
                          >
                            {request.service_category_label ||
                              SERVICE_CATEGORY_LABELS[
                                request.service_category || ""
                              ]}
                          </span>
                        )}
                        <span className="text-[0.6rem] text-slate-400">
                          {request.destination_city
                            ? `${request.pickup_city} → ${request.destination_city}`
                            : request.pickup_city}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-[0.68rem] text-slate-600">
                      {formatDate(request.scheduled_date)}
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          "text-[0.6rem] font-bold uppercase tracking-[0.06em]",
                          request.priority === "urgent"
                            ? "text-red-600"
                            : request.priority === "high"
                              ? "text-blue"
                              : "text-slate-400",
                        )}
                      >
                        {request.priority}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge status={request.status} />
                    </td>
                    <td className="px-3 py-3.5 text-[0.66rem] text-slate-500">
                      {request.assigned_driver || "Unassigned"}
                    </td>
                    <td className="px-5 py-3.5 text-right text-[0.64rem] text-slate-400">
                      {formatDate(request.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <ClipboardList className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-4 font-display text-xl font-bold uppercase text-navy">
              No requests found
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {search || status || category
                ? "Try clearing your filters or using a different search term."
                : "New website submissions will appear here."}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3.5">
          <p className="text-[0.62rem] text-slate-400">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={page <= 1 || loading}
              className="grid h-8 w-8 place-items-center border border-slate-200 text-slate-500 transition hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              disabled={page >= totalPages || loading}
              className="grid h-8 w-8 place-items-center border border-slate-200 text-slate-500 transition hover:border-navy hover:text-navy disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-72 animate-pulse border border-slate-200 bg-white" />
      }
    >
      <AdminRequests />
    </Suspense>
  );
}
