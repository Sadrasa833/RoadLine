"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Download,
  Info,
  MapPin,
  Printer,
  Receipt,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { MetricCard } from "@/components/admin/executive/metric-card";
import { RevenueChart } from "@/components/admin/executive/revenue-chart";
import { StatusBadge } from "@/components/admin/status-badge";
import { ApiError, adminDownload, adminFetch } from "@/lib/client-api";
import type {
  ExecutiveAtRiskGroup,
  ExecutiveDashboard,
  ExecutiveDurationMetric,
  ExecutiveMetric,
  ExecutiveReportPage,
  ExecutiveReportRow,
} from "@/lib/types";
import { cn, humanizeStatus } from "@/lib/utils";

type FilterValues = {
  preset: string;
  service: string;
  city: string;
  startDate: string;
  endDate: string;
};

const PRESETS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "month", label: "Month" },
  { value: "ytd", label: "Year to date" },
];

const REQUEST_STATUSES = [
  { value: "", label: "All statuses" },
  { value: "new", label: "New" },
  { value: "pending_review", label: "Pending review" },
  { value: "quoted", label: "Quoted" },
  { value: "confirmed", label: "Confirmed" },
  { value: "driver_assigned", label: "Driver assigned" },
  { value: "en_route", label: "En route" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const STATUS_ORDER = [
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

const DEFAULT_FILTERS: FilterValues = {
  preset: "30d",
  service: "",
  city: "",
  startDate: "",
  endDate: "",
};

function toQuery(filters: FilterValues): string {
  const params = new URLSearchParams();
  if (filters.preset === "custom") {
    if (filters.startDate) params.set("start_date", filters.startDate);
    if (filters.endDate) params.set("end_date", filters.endDate);
  } else {
    params.set("preset", filters.preset);
  }
  if (filters.service) params.set("service", filters.service);
  if (filters.city) params.set("city", filters.city);
  return params.toString();
}

function formatMoney(
  value: string | number | null | undefined,
  currency = "CAD",
  compact = false,
): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 2,
    minimumFractionDigits: compact ? 0 : 2,
  }).format(amount);
}

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-CA").format(value);
}

function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${value.toFixed(1)}%`;
}

function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${value.toFixed(1)}h`;
}

function formatShortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value.length <= 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function todayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

function percentChange(metric: ExecutiveMetric): number | null {
  if (metric.current === null) return null;
  return metric.change_pct ?? null;
}

function rateChange(metric: ExecutiveMetric): number | null {
  if (metric.current === null) return null;
  return metric.change_pp ?? null;
}

function durationChange(metric: ExecutiveDurationMetric): number | null {
  if (metric.current_hours === null) return null;
  return metric.change_pct ?? null;
}

function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "executive-print-section border border-slate-200 bg-white",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-[0.78rem] font-bold text-navy">{title}</h2>
          {description && (
            <p className="mt-0.5 text-[0.62rem] leading-5 text-slate-400">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function MiniLegend({
  label,
  value,
  tone = "bg-navy",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 text-[0.68rem]">
      <span className="flex items-center gap-2 text-slate-500">
        <span className={cn("h-2 w-2", tone)} />
        {label}
      </span>
      <span className="font-semibold text-navy">{value}</span>
    </div>
  );
}

function BarList({
  rows,
  empty,
}: {
  rows: {
    label: string;
    value: string;
    share: number | null;
    caption?: string;
  }[];
  empty: string;
}) {
  if (!rows.length) {
    return (
      <div className="grid h-32 place-items-center border border-dashed border-slate-200">
        <p className="text-xs text-slate-400">{empty}</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="flex items-baseline justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-[0.72rem] font-semibold text-navy">
                {row.label}
              </p>
              {row.caption && (
                <p className="mt-0.5 text-[0.6rem] text-slate-400">
                  {row.caption}
                </p>
              )}
            </div>
            <p className="shrink-0 text-[0.72rem] font-bold text-navy">
              {row.value}
            </p>
          </div>
          <div className="mt-2 h-1.5 bg-slate-100">
            <div
              className="h-full bg-blue"
              style={{ width: `${Math.max(row.share || 0, 1)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function UtilizationDial({
  rate,
  label,
}: {
  rate: number | null;
  label: string;
}) {
  const value = Math.min(Math.max(rate || 0, 0), 100);
  return (
    <div className="flex items-center gap-5">
      <div
        className="relative grid h-28 w-28 shrink-0 place-items-center rounded-full"
        style={{
          background: `conic-gradient(#1D4ED8 ${value}%, #edf1f5 0)`,
        }}
      >
        <div className="grid h-[4.8rem] w-[4.8rem] place-items-center rounded-full bg-white">
          <div className="text-center">
            <p className="font-display text-2xl font-bold leading-none text-navy">
              {rate === null ? "—" : `${rate.toFixed(0)}%`}
            </p>
            <p className="mt-1 text-[0.48rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              {label}
            </p>
          </div>
        </div>
      </div>
      <div className="space-y-2 text-[0.66rem] text-slate-500">
        <p>
          Snapshot of units currently marked on a job. This is not a
          time-weighted historical utilization rate.
        </p>
      </div>
    </div>
  );
}

function CycleTime({
  label,
  metric,
}: {
  label: string;
  metric: ExecutiveDurationMetric;
}) {
  return (
    <div className="border border-slate-200 p-4">
      <p className="text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
        {label}
      </p>
      <p className="mt-2 font-display text-2xl font-bold text-navy">
        {formatHours(metric.current_hours)}
      </p>
      <p className="mt-1 text-[0.6rem] text-slate-400">
        Previous {formatHours(metric.previous_hours)}
      </p>
    </div>
  );
}

function AtRiskList({
  group,
  title,
}: {
  group: ExecutiveAtRiskGroup;
  title: string;
}) {
  if (!group.count) return null;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[0.68rem] font-semibold text-navy">{title}</p>
        <span className="bg-red-50 px-2 py-0.5 text-[0.58rem] font-bold text-red-700">
          {group.count}
        </span>
      </div>
      <div className="mt-2 space-y-2">
        {group.items.slice(0, 3).map((item) => (
          <div
            key={item.id}
            className="border border-slate-100 bg-slate-50/60 px-3 py-2"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[0.62rem] font-semibold text-blue">
                {item.reference}
              </span>
              <span className="text-[0.56rem] uppercase tracking-wider text-slate-400">
                {item.status_label}
              </span>
            </div>
            <p className="mt-1 text-[0.62rem] text-slate-500">
              {item.service} · {item.pickup_city} ·{" "}
              {item.scheduled_date
                ? `Scheduled ${formatShortDate(item.scheduled_date)}`
                : "No scheduled date"}
            </p>
            <p className="mt-1 text-[0.58rem] text-slate-400">{item.reason}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function InsightIcon({
  severity,
}: {
  severity: "positive" | "warning" | "critical" | "neutral";
}) {
  if (severity === "positive") return <TrendingUp className="h-4 w-4" />;
  if (severity === "critical") return <ShieldAlert className="h-4 w-4" />;
  if (severity === "warning") return <AlertTriangle className="h-4 w-4" />;
  return <Info className="h-4 w-4" />;
}

function insightTone(severity: string): string {
  if (severity === "positive") return "bg-emerald-50 text-emerald-700";
  if (severity === "critical") return "bg-red-50 text-red-700";
  if (severity === "warning") return "bg-amber-50 text-amber-700";
  return "bg-slate-100 text-slate-600";
}

function invoiceStateTone(state: ExecutiveReportRow["invoice_state"]): string {
  if (state === "paid") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (state === "partially_paid") {
    return "bg-blue-50 text-blue-700 ring-blue-200";
  }
  if (state === "outstanding") {
    return "bg-amber-50 text-amber-700 ring-amber-200";
  }
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function Skeleton() {
  return (
    <div className="space-y-6">
      <div className="h-24 animate-pulse border border-slate-200 bg-white" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="h-44 animate-pulse border border-slate-200 bg-white"
          />
        ))}
      </div>
      <div className="h-96 animate-pulse border border-slate-200 bg-white" />
    </div>
  );
}

function AccessDenied() {
  return (
    <div className="border border-amber-200 bg-white p-10 text-center">
      <ShieldAlert className="mx-auto h-9 w-9 text-amber-500" />
      <h2 className="mt-4 font-display text-3xl font-bold uppercase text-navy">
        Executive access required
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        This workspace is limited to executive and administrator roles. Ask an
        administrator if you need access.
      </p>
    </div>
  );
}

export default function ExecutiveDashboardPage() {
  const router = useRouter();
  const [filters, setFilters] = useState<FilterValues>(DEFAULT_FILTERS);
  const [query, setQuery] = useState("preset=30d");
  const [data, setData] = useState<ExecutiveDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [customOpen, setCustomOpen] = useState(false);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [customError, setCustomError] = useState("");

  const [report, setReport] = useState<ExecutiveReportPage | null>(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState("");
  const [reportPage, setReportPage] = useState(1);
  const [reportBasis, setReportBasis] = useState<"created" | "completed">(
    "created",
  );
  const [reportStatus, setReportStatus] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    let ignore = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError("");
    setAccessDenied(false);
    adminFetch<ExecutiveDashboard>(`/admin/executive/dashboard/?${query}`)
      .then((result) => {
        if (!ignore) setData(result);
      })
      .catch((caught) => {
        if (ignore) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/admin/login");
          return;
        }
        if (caught instanceof ApiError && caught.status === 403) {
          setAccessDenied(true);
          return;
        }
        setError(
          caught instanceof ApiError
            ? caught.message
            : "The executive dashboard could not be loaded.",
        );
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [query, reloadKey, router]);

  useEffect(() => {
    let ignore = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReportLoading(true);
    setReportError("");
    const params = new URLSearchParams({
      page: String(reportPage),
      page_size: "10",
      basis: reportBasis,
    });
    if (reportStatus) params.set("status", reportStatus);
    adminFetch<ExecutiveReportPage>(
      `/admin/executive/report/?${query}&${params.toString()}`,
    )
      .then((result) => {
        if (!ignore) setReport(result);
      })
      .catch((caught) => {
        if (ignore) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/admin/login");
          return;
        }
        setReportError(
          caught instanceof ApiError
            ? caught.message
            : "The request-level report could not be loaded.",
        );
      })
      .finally(() => {
        if (!ignore) setReportLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [query, reportPage, reportBasis, reportStatus, reloadKey, router]);

  function commit(next: Partial<FilterValues>) {
    const merged = { ...filters, ...next };
    setFilters(merged);
    setQuery(toQuery(merged));
    setReportPage(1);
    setReportStatus("");
  }

  function choosePreset(preset: string) {
    setCustomOpen(false);
    setCustomError("");
    commit({ preset, startDate: "", endDate: "" });
  }

  function openCustom() {
    setCustomOpen(true);
    setCustomError("");
    if (data) {
      if (!customStart) setCustomStart(data.period.start);
      if (!customEnd) setCustomEnd(data.period.end);
    }
  }

  function applyCustom() {
    if (!customStart || !customEnd) {
      setCustomError("Choose both a start and end date.");
      return;
    }
    if (customStart > customEnd) {
      setCustomError("The end date must be on or after the start date.");
      return;
    }
    if (customEnd > todayIso()) {
      setCustomError("The end date cannot be in the future.");
      return;
    }
    setCustomError("");
    setCustomOpen(false);
    commit({ preset: "custom", startDate: customStart, endDate: customEnd });
  }

  async function exportReport() {
    setExporting(true);
    setExportError("");
    try {
      const params = new URLSearchParams({ basis: reportBasis });
      if (reportStatus) params.set("status", reportStatus);
      const { blob, filename } = await adminDownload(
        `/admin/executive/report/export/?${query}&${params.toString()}`,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/admin/login");
        return;
      }
      setExportError(
        caught instanceof ApiError
          ? caught.message
          : "The report could not be downloaded.",
      );
    } finally {
      setExporting(false);
    }
  }

  if (loading && !data) return <Skeleton />;
  if (accessDenied) return <AccessDenied />;
  if (error && !data) {
    return (
      <div className="border border-red-200 bg-white p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
        <h2 className="mt-4 font-display text-2xl font-bold uppercase text-navy">
          Executive dashboard unavailable
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{error}</p>
        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          className="btn btn-dark mt-5"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      </div>
    );
  }
  if (!data) return null;

  const overview = data.overview;
  const financial = data.financial;
  const operations = data.operations;
  const fleet = data.fleet;
  const drivers = data.drivers;
  const customers = data.customers;
  const statusRows = STATUS_ORDER.map((status) => ({
    status,
    label: humanizeStatus(status),
    count: operations.status_pipeline[status] || 0,
  })).filter((row) => row.count > 0);
  const totalStatus = statusRows.reduce((total, row) => total + row.count, 0);
  const reportTotalPages = report
    ? Math.max(1, Math.ceil(report.count / 10))
    : 1;
  const reportFrom = report && report.count ? (reportPage - 1) * 10 + 1 : 0;
  const reportTo = report ? Math.min(reportPage * 10, report.count) : 0;
  const hasWarnings = data.data_quality.warnings.length > 0;

  return (
    <div className="executive-dashboard space-y-6">
      <div className="no-print flex flex-col gap-4 border border-slate-200 bg-white p-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 bg-blue" />
            <p className="text-[0.58rem] font-bold uppercase tracking-[0.16em] text-blue">
              Executive intelligence
            </p>
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold uppercase leading-none tracking-tight text-navy sm:text-4xl">
            Command center
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Collected cash, recorded job value, operational flow, and
            capacity in one view. Every figure is traceable to a real record.
          </p>
          <p className="mt-2 text-[0.62rem] text-slate-400">
            {data.period.label} · compared with{" "}
            {data.period.comparison_label.toLowerCase()} · generated{" "}
            {formatTimestamp(data.generated_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            disabled={loading}
            className="btn btn-outline-dark min-h-10 px-3 py-2"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-outline-dark min-h-10 px-4 py-2"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button
            type="button"
            onClick={exportReport}
            disabled={exporting}
            className="btn btn-dark min-h-10 px-4 py-2"
          >
            {exporting ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Export CSV
          </button>
        </div>
      </div>

      <div className="no-print border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-blue" />
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
              Reporting period
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => choosePreset(preset.value)}
                className={cn(
                  "border px-3 py-1.5 text-[0.62rem] font-semibold transition",
                  filters.preset === preset.value
                    ? "border-navy bg-navy text-white"
                    : "border-slate-200 text-slate-500 hover:border-navy hover:text-navy",
                )}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={openCustom}
              className={cn(
                "border px-3 py-1.5 text-[0.62rem] font-semibold transition",
                filters.preset === "custom"
                  ? "border-navy bg-navy text-white"
                  : "border-slate-200 text-slate-500 hover:border-navy hover:text-navy",
              )}
            >
              Custom
            </button>
          </div>
        </div>
        {customOpen && (
          <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-3">
            <label className="text-[0.6rem] font-bold uppercase tracking-wider text-slate-400">
              From
              <input
                type="date"
                value={customStart}
                onChange={(event) => setCustomStart(event.target.value)}
                className="field-input mt-1 min-h-9 px-2 py-1.5 text-xs"
              />
            </label>
            <label className="text-[0.6rem] font-bold uppercase tracking-wider text-slate-400">
              To
              <input
                type="date"
                value={customEnd}
                onChange={(event) => setCustomEnd(event.target.value)}
                className="field-input mt-1 min-h-9 px-2 py-1.5 text-xs"
              />
            </label>
            <button
              type="button"
              onClick={applyCustom}
              className="btn btn-dark min-h-9 px-3 py-1.5 text-[0.62rem]"
            >
              Apply range
            </button>
            {customError && (
              <p className="text-[0.62rem] text-red-600">{customError}</p>
            )}
          </div>
        )}
        <div className="grid gap-3 px-4 py-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_auto]">
          <label className="block text-[0.58rem] font-bold uppercase tracking-[0.12em] text-slate-400">
            Service
            <select
              value={filters.service}
              onChange={(event) => commit({ service: event.target.value })}
              className="field-input mt-1 min-h-9 py-1.5 text-xs"
            >
              <option value="">All services</option>
              {data.filters.services.map((service) => (
                <option key={service.slug} value={service.slug}>
                  {service.title}
                  {service.category_label
                    ? ` · ${service.category_label}`
                    : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[0.58rem] font-bold uppercase tracking-[0.12em] text-slate-400">
            Pickup city
            <select
              value={filters.city}
              onChange={(event) => commit({ city: event.target.value })}
              className="field-input mt-1 min-h-9 py-1.5 text-xs"
            >
              <option value="">All cities</option>
              {data.filters.cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <p className="pb-2 text-[0.6rem] text-slate-400">
              CAD only · {data.period.days} day
              {data.period.days === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </div>

      {error && data && (
        <div className="flex items-start gap-2 border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          label="Collected revenue"
          value={formatMoney(overview.collected_revenue.current, data.currency)}
          icon={Banknote}
          change={percentChange(overview.collected_revenue)}
          comparisonLabel={data.period.comparison_label}
          detail={`${formatNumber(financial.paid_invoice_count)} paid CAD invoice${
            financial.paid_invoice_count === 1 ? "" : "s"
          } by paid date`}
        />
        <MetricCard
          label="Completed job value"
          value={formatMoney(overview.completed_job_value.current, data.currency)}
          icon={Receipt}
          change={percentChange(overview.completed_job_value)}
          comparisonLabel={data.period.comparison_label}
          detail="Recorded final price, not necessarily collected cash"
        />
        <MetricCard
          label="Completed jobs"
          value={formatNumber(overview.completed_jobs.current as number)}
          icon={CheckCircle2}
          change={percentChange(overview.completed_jobs)}
          comparisonLabel={data.period.comparison_label}
          detail={`${formatNumber(overview.requests.current as number)} requests created in period`}
        />
        <MetricCard
          label="Average order value"
          value={formatMoney(overview.average_order_value.current, data.currency)}
          icon={Wallet}
          change={percentChange(overview.average_order_value)}
          comparisonLabel={data.period.comparison_label}
          detail="Collected revenue divided by paid invoices"
        />
        <MetricCard
          label="Request conversion"
          value={formatPercent(overview.conversion_rate.current as number | null)}
          icon={Activity}
          change={rateChange(overview.conversion_rate)}
          changeSuffix=" pp"
          comparisonLabel={data.period.comparison_label}
          detail={`${formatNumber(operations.awaiting_confirmation)} quote${
            operations.awaiting_confirmation === 1 ? "" : "s"
          } awaiting confirmation`}
        />
        <MetricCard
          label="Outstanding receivables"
          value={formatMoney(overview.outstanding_receivables.current, data.currency)}
          icon={CircleDollarSign}
          change={percentChange(overview.outstanding_receivables)}
          comparisonLabel={data.period.comparison_label}
          invertTone
          detail={`${financial.outstanding.overdue_count} overdue as of ${formatShortDate(
            financial.outstanding.as_of,
          )}`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.75fr)]">
        <Panel
          title="Revenue trajectory"
          description="Paid CAD invoices grouped by paid date. Quotes and estimates are excluded."
        >
          <RevenueChart
            points={financial.trend.points}
            currency={data.currency}
          />
        </Panel>
        <Panel
          title="Receivables"
          description="Outstanding issued invoices reconstructed as of the period end."
          action={
            <span className="bg-amber-50 px-2 py-1 text-[0.54rem] font-bold uppercase tracking-wider text-amber-700">
              Working capital
            </span>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="border border-slate-200 p-4">
              <p className="text-[0.54rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                Outstanding
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-navy">
                {formatMoney(financial.outstanding.total, data.currency)}
              </p>
              <p className="mt-1 text-[0.6rem] text-slate-400">
                {financial.outstanding.count} invoice
                {financial.outstanding.count === 1 ? "" : "s"}
              </p>
            </div>
            <div className="border border-red-100 bg-red-50/50 p-4">
              <p className="text-[0.54rem] font-bold uppercase tracking-[0.12em] text-red-500">
                Overdue
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-red-700">
                {formatMoney(financial.outstanding.overdue_total, data.currency)}
              </p>
              <p className="mt-1 text-[0.6rem] text-red-500">
                {financial.outstanding.overdue_count} past due
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {financial.invoice_aging.map((bucket) => (
              <div key={bucket.key}>
                <div className="flex items-center justify-between text-[0.62rem]">
                  <span className="text-slate-500">{bucket.label}</span>
                  <span className="font-semibold text-navy">
                    {formatMoney(bucket.total, data.currency)}
                  </span>
                </div>
                <div className="mt-1.5 h-1 bg-slate-100">
                  <div
                    className="h-full bg-navy/70"
                    style={{
                      width: `${Math.max(
                        Number(financial.outstanding.total)
                          ? (Number(bucket.total) /
                              Number(financial.outstanding.total)) *
                              100
                          : 0,
                        0,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 border-t border-slate-100 pt-4">
            <MiniLegend
              label="Previous period outstanding"
              value={formatMoney(financial.previous_outstanding.total, data.currency)}
            />
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Panel
          title="Revenue by category"
          description="Paid CAD invoices grouped by SAM service category. Historical services without an active category are grouped as legacy / uncategorized."
        >
          <BarList
            empty="No paid invoices match these filters."
            rows={financial.revenue_by_category.map((row) => ({
              label: row.category_label,
              value: formatMoney(row.revenue, data.currency),
              share: row.share,
              caption: `${row.invoices} invoice${
                row.invoices === 1 ? "" : "s"
              }${row.is_legacy ? " · legacy record" : ""}`,
            }))}
          />
        </Panel>
        <Panel
          title="Revenue by service"
          description="Paid CAD invoices attributed to the request service."
        >
          <BarList
            empty="No paid invoices match these filters."
            rows={financial.revenue_by_service.map((row) => ({
              label: row.service,
              value: formatMoney(row.revenue, data.currency),
              share: row.share,
              caption: `${row.category_label} · ${row.invoices} invoice${
                row.invoices === 1 ? "" : "s"
              }${row.is_legacy ? " · legacy record" : ""}`,
            }))}
          />
        </Panel>
        <Panel
          title="Demand by pickup city"
          description="Requests created in the selected period."
        >
          <BarList
            empty="No requests match these filters."
            rows={customers.demand_by_city.map((row) => ({
              label: row.city,
              value: formatNumber(row.requests),
              share:
                overview.requests.current && Number(overview.requests.current)
                  ? (row.requests / Number(overview.requests.current)) * 100
                  : null,
              caption: "requests created",
            }))}
          />
        </Panel>
      </div>

      <div className="grid gap-4 border border-slate-200 bg-white p-5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Active jobs",
            value: operations.active_jobs,
            detail: "Confirmed through in progress",
            tone: "text-blue",
          },
          {
            label: "Awaiting review",
            value: operations.awaiting_review,
            detail: "New or pending review",
            tone: "text-blue-600",
          },
          {
            label: "Awaiting confirmation",
            value: operations.awaiting_confirmation,
            detail: "Quotes sent to customers",
            tone: "text-violet-600",
          },
          {
            label: "Awaiting driver",
            value: operations.awaiting_driver_assignment,
            detail: "Confirmed without an assignment",
            tone: "text-amber-600",
          },
        ].map((item) => (
          <div key={item.label} className="border-l-2 border-slate-200 pl-4">
            <p className="text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              {item.label}
            </p>
            <p
              className={cn(
                "mt-1 font-display text-3xl font-bold",
                item.tone,
              )}
            >
              {formatNumber(item.value)}
            </p>
            <p className="mt-1 text-[0.6rem] text-slate-400">{item.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel
          title="Request pipeline"
          description="Current open and historical status counts across all requests, respecting selected filters."
        >
          {statusRows.length ? (
            <div className="space-y-3">
              {statusRows.map((row) => (
                <div key={row.status}>
                  <div className="flex items-center justify-between gap-3 text-[0.66rem]">
                    <span className="flex items-center gap-2">
                      <StatusBadge status={row.status} />
                    </span>
                    <span className="font-semibold text-navy">
                      {formatNumber(row.count)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-slate-100">
                    <div
                      className="h-full bg-navy"
                      style={{
                        width: `${totalStatus ? (row.count / totalStatus) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-slate-400">
              No requests in the current pipeline.
            </p>
          )}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <MiniLegend
              label="Cancelled jobs"
              value={formatNumber(operations.cancelled_jobs.current as number)}
            />
            <div className="mt-2">
              <MiniLegend
                label="Cancellation rate"
                value={formatPercent(operations.cancellation_rate.current as number | null)}
              />
            </div>
          </div>
        </Panel>

        <Panel
          title="Cycle time"
          description="Average elapsed time from recorded status timestamps."
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <CycleTime
              label="Request to confirmation"
              metric={operations.cycle_times.request_to_confirmation}
            />
            <CycleTime
              label="Confirmation to assignment"
              metric={operations.cycle_times.confirmation_to_assignment}
            />
            <CycleTime
              label="Request to completion"
              metric={operations.cycle_times.request_to_completion}
            />
          </div>
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              Change versus comparison
            </p>
            <div className="mt-3 space-y-2">
              {[
                ["Request to confirmation", operations.cycle_times.request_to_confirmation],
                ["Confirmation to assignment", operations.cycle_times.confirmation_to_assignment],
                ["Request to completion", operations.cycle_times.request_to_completion],
              ].map(([label, metric]) => {
                const typed = metric as ExecutiveDurationMetric;
                const change = durationChange(typed);
                return (
                  <MiniLegend
                    key={label as string}
                    label={label as string}
                    value={
                      change === null
                        ? "No baseline"
                        : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`
                    }
                  />
                );
              })}
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <Panel
          title="At-risk work"
          description="Current jobs that may need intervention."
          action={
            <span
              className={cn(
                "px-2 py-1 text-[0.54rem] font-bold uppercase tracking-wider",
                operations.at_risk.total
                  ? "bg-red-50 text-red-700"
                  : "bg-emerald-50 text-emerald-700",
              )}
            >
              {operations.at_risk.total} flagged
            </span>
          }
        >
          <div className="space-y-5">
            <AtRiskList
              group={operations.at_risk.overdue_scheduled}
              title="Scheduled date passed"
            />
            <AtRiskList
              group={operations.at_risk.unassigned_over_24h}
              title="Unassigned over 24 hours"
            />
            <AtRiskList
              group={operations.at_risk.review_over_24h}
              title="Review waiting over 24 hours"
            />
            {!operations.at_risk.total && (
              <div className="grid h-32 place-items-center border border-dashed border-emerald-200 bg-emerald-50/40">
                <div className="text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
                  <p className="mt-2 text-xs text-emerald-700">
                    No at-risk work under the current rules.
                  </p>
                </div>
              </div>
            )}
          </div>
        </Panel>

        <Panel
          title="Alerts"
          description="Actionable exceptions derived from the current data."
        >
          <div className="space-y-3">
            {data.alerts.map((alert) => (
              <div
                key={alert.id}
                className={cn(
                  "flex items-start gap-3 border p-3",
                  alert.severity === "critical"
                    ? "border-red-200 bg-red-50/50"
                    : "border-amber-200 bg-amber-50/50",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center",
                    insightTone(alert.severity),
                  )}
                >
                  <InsightIcon severity={alert.severity} />
                </span>
                <div>
                  <p className="text-[0.7rem] font-semibold text-navy">
                    {alert.title}
                  </p>
                  <p className="mt-1 text-[0.62rem] leading-5 text-slate-500">
                    {alert.detail}
                  </p>
                </div>
              </div>
            ))}
            {!data.alerts.length && (
              <div className="grid h-32 place-items-center border border-dashed border-slate-200">
                <div className="text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
                  <p className="mt-2 text-xs text-slate-400">
                    No active alerts.
                  </p>
                </div>
              </div>
            )}
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          title="Fleet capacity"
          description="Current availability snapshot and completed work by vehicle."
        >
          <UtilizationDial
            rate={fleet.utilization_rate}
            label="On job"
          />
          <div className="mt-5 grid grid-cols-3 gap-2">
            {Object.entries(fleet.availability).map(([key, value]) => (
              <div key={key} className="border border-slate-200 p-3">
                <p className="font-display text-xl font-bold text-navy">
                  {formatNumber(value)}
                </p>
                <p className="mt-1 text-[0.54rem] uppercase tracking-wider text-slate-400">
                  {humanizeStatus(key)}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[0.58rem] leading-4 text-slate-400">
            {fleet.availability_note}
          </p>
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              Category availability
            </p>
            <div className="mt-3 space-y-2">
              {fleet.categories.slice(0, 5).map((category) => (
                <MiniLegend
                  key={category.name}
                  label={category.name}
                  value={`${category.available}/${category.total} available`}
                />
              ))}
              {!fleet.categories.length && (
                <p className="text-xs text-slate-400">
                  No active fleet categories.
                </p>
              )}
            </div>
          </div>
        </Panel>

        <Panel
          title="Driver workload"
          description="Assignment-based workload. Shift hours and distance are not recorded."
        >
          <UtilizationDial
            rate={drivers.utilization_rate}
            label="On job"
          />
          <div className="mt-5 grid grid-cols-3 gap-2">
            {Object.entries(drivers.availability).map(([key, value]) => (
              <div key={key} className="border border-slate-200 p-3">
                <p className="font-display text-xl font-bold text-navy">
                  {formatNumber(value)}
                </p>
                <p className="mt-1 text-[0.54rem] uppercase tracking-wider text-slate-400">
                  {humanizeStatus(key)}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[0.58rem] leading-4 text-slate-400">
            {drivers.availability_note}
          </p>
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              Top completed workload
            </p>
            <div className="mt-3 space-y-2">
              {[...drivers.workload]
                .sort((a, b) => b.completed_jobs - a.completed_jobs)
                .slice(0, 5)
                .map((driver) => (
                  <MiniLegend
                    key={driver.id}
                    label={driver.name}
                    value={`${driver.completed_jobs} completed · ${driver.active_jobs} active`}
                  />
                ))}
              {!drivers.workload.length && (
                <p className="text-xs text-slate-400">
                  No active drivers.
                </p>
              )}
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Panel
          title="Customer intelligence"
          description="Linked customer profiles only. Identity is masked in top-customer reporting."
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="border border-slate-200 p-4">
              <p className="text-[0.54rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                Active customers
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-navy">
                {formatNumber(customers.active_in_period)}
              </p>
              <p className="mt-1 text-[0.6rem] text-slate-400">
                {formatNumber(customers.new_in_period)} new ·{" "}
                {formatNumber(customers.returning_in_period)} returning
              </p>
            </div>
            <div className="border border-slate-200 p-4">
              <p className="text-[0.54rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                Retention
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-navy">
                {formatPercent(customers.retention_rate)}
              </p>
              <p className="mt-1 text-[0.6rem] text-slate-400">
                Prior-period customers retained
              </p>
            </div>
            <div className="border border-slate-200 p-4">
              <p className="text-[0.54rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                Repeat booking
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-navy">
                {formatPercent(customers.repeat_booking_rate)}
              </p>
              <p className="mt-1 text-[0.6rem] text-slate-400">
                2+ requests in period
              </p>
            </div>
          </div>
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              Top customers by collected revenue
            </p>
            <div className="mt-3 space-y-2">
              {customers.top_customers.map((customer) => (
                <MiniLegend
                  key={customer.label}
                  label={customer.label}
                  value={`${formatMoney(customer.revenue, data.currency)} · ${customer.completed_jobs} job${
                    customer.completed_jobs === 1 ? "" : "s"
                  }`}
                  tone="bg-blue"
                />
              ))}
              {!customers.top_customers.length && (
                <p className="text-xs text-slate-400">
                  No paid customer revenue in this period.
                </p>
              )}
            </div>
          </div>
        </Panel>

        <Panel
          title="Commercial context"
          description="Indicative values shown separately from collected revenue."
          action={
            <span className="bg-slate-100 px-2 py-1 text-[0.54rem] font-bold uppercase tracking-wider text-slate-500">
              Not cash
            </span>
          }
        >
          <div className="space-y-3">
            <MiniLegend
              label="Accepted quote value"
              value={formatMoney(financial.accepted_quote_value, data.currency)}
            />
            <MiniLegend
              label="Open quote value"
              value={formatMoney(financial.open_quote_value, data.currency)}
            />
            <MiniLegend
              label="Estimated open pipeline"
              value={formatMoney(financial.estimated_open_pipeline_value, data.currency)}
            />
            <MiniLegend
              label="Completed job value"
              value={formatMoney(financial.completed_job_value.current, data.currency)}
            />
          </div>
          <div className="mt-5 border border-slate-200 bg-slate-50/60 p-3">
            <p className="text-[0.62rem] leading-5 text-slate-500">
              Quotes and estimates are pipeline indicators. They are never
              added to collected revenue or outstanding receivables.
            </p>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          title="Signals"
          description="Rule-based observations against the comparison period."
        >
          <div className="space-y-3">
            {data.insights.map((insight) => (
              <div
                key={insight.id}
                className="flex items-start gap-3 border border-slate-200 p-3"
              >
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center",
                    insightTone(insight.severity),
                  )}
                >
                  <InsightIcon severity={insight.severity} />
                </span>
                <div>
                  <p className="text-[0.7rem] font-semibold text-navy">
                    {insight.title}
                  </p>
                  <p className="mt-1 text-[0.62rem] leading-5 text-slate-500">
                    {insight.detail}
                  </p>
                </div>
              </div>
            ))}
            {!data.insights.length && (
              <p className="py-8 text-center text-xs text-slate-400">
                No signal crossed its reporting threshold.
              </p>
            )}
          </div>
        </Panel>

        <Panel
          title="Data integrity"
          description="Coverage and limitations for this reporting period."
          action={
            <span
              className={cn(
                "px-2 py-1 text-[0.54rem] font-bold uppercase tracking-wider",
                hasWarnings
                  ? "bg-amber-50 text-amber-700"
                  : "bg-emerald-50 text-emerald-700",
              )}
            >
              {hasWarnings ? `${data.data_quality.warnings.length} warning${
                data.data_quality.warnings.length === 1 ? "" : "s"
              }` : "Coverage complete"}
            </span>
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="border border-slate-200 p-3">
              <p className="text-[0.54rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                Invoice coverage
              </p>
              <p className="mt-1 font-display text-xl font-bold text-navy">
                {formatPercent(data.data_quality.coverage.invoice_coverage_pct)}
              </p>
              <p className="mt-1 text-[0.58rem] text-slate-400">
                {data.data_quality.coverage.completed_jobs_with_invoice}/
                {data.data_quality.coverage.completed_jobs} completed jobs
              </p>
            </div>
            <div className="border border-slate-200 p-3">
              <p className="text-[0.54rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                Customer linkage
              </p>
              <p className="mt-1 font-display text-xl font-bold text-navy">
                {formatPercent(data.data_quality.coverage.requests_with_customer_pct)}
              </p>
              <p className="mt-1 text-[0.58rem] text-slate-400">
                requests linked to a profile
              </p>
            </div>
            <div className="border border-slate-200 p-3">
              <p className="text-[0.54rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                Missing paid date
              </p>
              <p className="mt-1 font-display text-xl font-bold text-navy">
                {formatNumber(
                  data.data_quality.coverage.paid_invoices_missing_paid_date,
                )}
              </p>
              <p className="mt-1 text-[0.58rem] text-slate-400">
                {formatMoney(
                  data.data_quality.coverage.paid_invoices_missing_paid_date_value,
                  data.currency,
                )}{" "}
                excluded
              </p>
            </div>
          </div>

          {hasWarnings && (
            <div className="mt-4 space-y-2">
              {data.data_quality.warnings.map((warning) => (
                <div
                  key={warning.code}
                  className="flex items-start gap-2 border border-amber-200 bg-amber-50/50 px-3 py-2 text-[0.62rem] leading-5 text-amber-800"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {warning.message}
                </div>
              ))}
            </div>
          )}

          <details className="mt-4 border border-slate-200">
            <summary className="cursor-pointer px-3 py-2 text-[0.62rem] font-semibold text-navy">
              Metrics not supported by current records
            </summary>
            <div className="space-y-2 border-t border-slate-200 px-3 py-3">
              {data.data_quality.unavailable.map((item) => (
                <div key={item.metric}>
                  <p className="text-[0.62rem] font-semibold text-slate-600">
                    {item.metric}
                  </p>
                  <p className="mt-0.5 text-[0.58rem] leading-5 text-slate-400">
                    {item.reason}
                  </p>
                </div>
              ))}
            </div>
          </details>
        </Panel>
      </div>

      <section className="executive-print-section border border-slate-200 bg-white">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-[0.78rem] font-bold text-navy">
              Request-level report
            </h2>
            <p className="mt-0.5 text-[0.62rem] leading-5 text-slate-400">
              Detailed rows exclude customer names, email addresses, phone
              numbers, and internal notes.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              value={reportBasis}
              onChange={(event) => {
                setReportBasis(event.target.value as "created" | "completed");
                setReportPage(1);
              }}
              className="field-input min-h-9 w-auto py-1.5 text-xs"
              aria-label="Report basis"
            >
              <option value="created">Created in period</option>
              <option value="completed">Completed in period</option>
            </select>
            <select
              value={reportStatus}
              onChange={(event) => {
                setReportStatus(event.target.value);
                setReportPage(1);
              }}
              className="field-input min-h-9 w-auto py-1.5 text-xs"
              aria-label="Report status"
            >
              {REQUEST_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={exportReport}
              disabled={exporting}
              className="btn btn-outline-dark min-h-9 px-3 py-1.5 text-[0.62rem]"
            >
              {exporting ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              CSV
            </button>
          </div>
        </div>

        {exportError && (
          <div className="no-print border-b border-red-200 bg-red-50 px-5 py-3 text-[0.62rem] text-red-700">
            {exportError}
          </div>
        )}

        {reportError ? (
          <div className="px-5 py-10 text-center">
            <AlertCircle className="mx-auto h-7 w-7 text-red-500" />
            <p className="mt-2 text-sm text-slate-500">{reportError}</p>
          </div>
        ) : reportLoading ? (
          <div className="space-y-2 p-5">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-9 animate-pulse bg-slate-100"
              />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[0.54rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-3 py-3">Created</th>
                  <th className="px-3 py-3">Service</th>
                  <th className="px-3 py-3">City</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Final price</th>
                  <th className="px-3 py-3 text-right">Paid</th>
                  <th className="px-3 py-3 text-right">Outstanding</th>
                  <th className="px-5 py-3">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report?.results.map((row) => (
                  <tr key={row.id} className="transition hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-[0.64rem] font-semibold text-blue">
                      {row.reference}
                    </td>
                    <td className="px-3 py-3 text-[0.64rem] text-slate-500">
                      {formatShortDate(row.created_at)}
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-[0.66rem] font-semibold text-navy">
                        {row.service}
                      </p>
                      <p className="mt-0.5 text-[0.56rem] text-slate-400">
                        {row.category_label}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-[0.64rem] text-slate-500">
                      {row.pickup_city}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-3 py-3 text-right text-[0.64rem] text-slate-600">
                      {formatMoney(row.final_price, row.currency)}
                    </td>
                    <td className="px-3 py-3 text-right text-[0.64rem] font-semibold text-emerald-700">
                      {formatMoney(row.paid_total, row.currency)}
                    </td>
                    <td className="px-3 py-3 text-right text-[0.64rem] font-semibold text-amber-700">
                      {formatMoney(row.outstanding_total, row.currency)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          "inline-flex px-2 py-0.5 text-[0.54rem] font-bold uppercase tracking-wider ring-1 ring-inset",
                          invoiceStateTone(row.invoice_state),
                        )}
                      >
                        {humanizeStatus(row.invoice_state)}
                      </span>
                    </td>
                  </tr>
                ))}
                {report && report.results.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-5 py-12 text-center">
                      <Receipt className="mx-auto h-7 w-7 text-slate-300" />
                      <p className="mt-2 text-sm text-slate-500">
                        No requests match this report.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
          <p className="text-[0.6rem] text-slate-400">
            {report
              ? `${reportFrom}-${reportTo} of ${report.count} rows`
              : "Loading report"}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReportPage((page) => Math.max(1, page - 1))}
              disabled={reportPage <= 1 || reportLoading}
              className="grid h-8 w-8 place-items-center border border-slate-200 text-slate-500 transition hover:border-navy hover:text-navy disabled:opacity-40"
              aria-label="Previous report page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-[0.62rem] font-semibold text-navy">
              {reportPage} / {reportTotalPages}
            </span>
            <button
              type="button"
              onClick={() =>
                setReportPage((page) => Math.min(reportTotalPages, page + 1))
              }
              disabled={reportPage >= reportTotalPages || reportLoading}
              className="grid h-8 w-8 place-items-center border border-slate-200 text-slate-500 transition hover:border-navy hover:text-navy disabled:opacity-40"
              aria-label="Next report page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <div className="border border-slate-200 bg-white p-4 text-[0.6rem] leading-5 text-slate-400">
        <p>{data.data_quality.revenue_source}</p>
        <p className="mt-1">{data.data_quality.completed_job_value_source}</p>
        <p className="mt-1">{data.data_quality.receivables_source}</p>
        <p className="mt-1">{data.data_quality.invoice_aging_basis}</p>
        <p className="mt-1">
          Snapshot generated {formatTimestamp(data.data_quality.as_of)}.
          Dashboard access is protected by staff authentication; CSV exports
          are recorded in the executive audit log.
        </p>
      </div>

      <div className="no-print flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white px-4 py-3 text-[0.6rem] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" />
          Reporting timezone follows the operations company setting.
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock3 className="h-3.5 w-3.5" />
          Times use request and invoice timestamps, not live tracking.
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TrendingDown className="h-3.5 w-3.5" />
          Comparison uses the immediately preceding equal-length period.
        </span>
      </div>
    </div>
  );
}
