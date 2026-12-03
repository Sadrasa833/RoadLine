"use client";

import { useId } from "react";

import type { ExecutiveTrendPoint } from "@/lib/types";

function compactMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function axisLabel(value: number, currency: string): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 0,
  }).format(value);
}

export function RevenueChart({
  points,
  currency,
}: {
  points: ExecutiveTrendPoint[];
  currency: string;
}) {
  const gradientId = useId().replace(/:/g, "");
  const width = 860;
  const height = 280;
  const left = 58;
  const right = 18;
  const top = 20;
  const bottom = 42;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const values = points.map((point) => Number(point.revenue));
  const maxValue = Math.max(...values, 1);
  const roundedMax = Math.ceil(maxValue / 100) * 100;
  const coordinates = points.map((point, index) => {
    const x =
      points.length === 1
        ? left + plotWidth / 2
        : left + (index / (points.length - 1)) * plotWidth;
    const y = top + plotHeight - (Number(point.revenue) / roundedMax) * plotHeight;
    return { x, y, point };
  });
  const baseline = top + plotHeight;
  const line = coordinates
    .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const area = coordinates.length
    ? [
        `M ${left},${baseline}`,
        ...coordinates.map(({ x, y }) => `L ${x.toFixed(1)},${y.toFixed(1)}`),
        `L ${coordinates[coordinates.length - 1].x.toFixed(1)},${baseline}`,
        "Z",
      ].join(" ")
    : "";
  const labelIndices = points.length
    ? [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])]
    : [];
  const gridLines = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.56rem] font-bold uppercase tracking-[0.16em] text-slate-400">
            Collected revenue
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-navy">
            {compactMoney(maxValue, currency)}
            <span className="ml-2 align-middle font-sans text-[0.58rem] font-medium uppercase tracking-wider text-slate-400">
              period peak
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 text-[0.62rem] text-slate-400">
          <span className="h-2 w-2 bg-orange" />
          Paid invoices by paid date
        </div>
      </div>

      {points.length ? (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Collected revenue trend"
          className="h-auto w-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#f97316" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          {gridLines.map((ratio) => {
            const y = top + plotHeight - ratio * plotHeight;
            return (
              <g key={ratio}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y}
                  y2={y}
                  stroke="#e6ebf1"
                  strokeWidth="1"
                />
                <text
                  x={left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px]"
                >
                  {axisLabel(roundedMax * ratio, currency)}
                </text>
              </g>
            );
          })}
          {area && <path d={area} fill={`url(#${gradientId})`} />}
          <polyline
            points={line}
            fill="none"
            stroke="#f97316"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {coordinates.map(({ x, y, point }, index) => (
            <g key={point.date}>
              <circle
                cx={x}
                cy={y}
                r={index === coordinates.length - 1 ? 4.5 : 2.5}
                fill={index === coordinates.length - 1 ? "#f97316" : "#fff"}
                stroke="#f97316"
                strokeWidth="2"
              >
                <title>
                  {point.label}: {compactMoney(Number(point.revenue), currency)}{" "}
                  from {point.invoices} invoice{point.invoices === 1 ? "" : "s"}
                </title>
              </circle>
              {labelIndices.includes(index) && (
                <text
                  x={x}
                  y={height - 14}
                  textAnchor={
                    index === 0
                      ? "start"
                      : index === points.length - 1
                        ? "end"
                        : "middle"
                  }
                  className="fill-slate-400 text-[10px]"
                >
                  {point.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      ) : (
        <div className="grid h-56 place-items-center border border-dashed border-slate-200">
          <p className="text-sm text-slate-400">
            No paid invoices fall in this period.
          </p>
        </div>
      )}
    </div>
  );
}
