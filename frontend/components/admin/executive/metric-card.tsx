import type { LucideIcon } from "lucide-react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/utils";

type MetricCardProps = {
  label: string;
  value: string;
  icon: LucideIcon;
  detail?: string;
  change?: number | null;
  changeSuffix?: string;
  comparisonLabel?: string;
  invertTone?: boolean;
  loading?: boolean;
};

function changeTone(change: number, invertTone: boolean): string {
  if (change === 0) return "text-slate-400";
  const positive = invertTone ? change < 0 : change > 0;
  return positive ? "text-emerald-600" : "text-red-600";
}

export function MetricCard({
  label,
  value,
  icon: Icon,
  detail,
  change,
  changeSuffix = "%",
  comparisonLabel,
  invertTone = false,
  loading = false,
}: MetricCardProps) {
  const hasChange = change !== null && change !== undefined;
  const ChangeIcon = !hasChange
    ? Minus
    : change === 0
      ? Minus
      : change > 0
        ? TrendingUp
        : TrendingDown;

  return (
    <article className="group relative overflow-hidden border border-slate-200 bg-white p-5">
      {loading ? (
        <div className="space-y-4">
          <div className="h-10 w-10 animate-pulse bg-slate-100" />
          <div className="h-8 w-2/3 animate-pulse bg-slate-100" />
          <div className="h-3 w-1/2 animate-pulse bg-slate-100" />
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-4">
            <span className="grid h-10 w-10 place-items-center bg-navy/[0.04] text-navy">
              <Icon className="h-[18px] w-[18px]" />
            </span>
            {hasChange && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[0.66rem] font-semibold",
                  changeTone(change, invertTone),
                )}
              >
                <ChangeIcon className="h-3.5 w-3.5" />
                {change > 0 ? "+" : ""}
                {change.toFixed(1)}
                {changeSuffix}
              </span>
            )}
          </div>
          <p className="mt-5 text-[0.58rem] font-bold uppercase tracking-[0.14em] text-slate-400">
            {label}
          </p>
          <p className="mt-1.5 font-display text-[2.15rem] font-bold leading-none tracking-tight text-navy">
            {value}
          </p>
          <p className="mt-3 text-[0.65rem] leading-5 text-slate-400">
            {detail ||
              (hasChange
                ? `vs. ${comparisonLabel || "previous period"}`
                : "No comparison available")}
          </p>
        </>
      )}
      <span className="absolute inset-x-0 bottom-0 h-[3px] scale-x-0 bg-orange transition-transform duration-300 group-hover:scale-x-100" />
    </article>
  );
}
