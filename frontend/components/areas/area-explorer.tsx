"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, MapPin, Search } from "lucide-react";

import type { ServiceArea } from "@/lib/types";

export function AreaExplorer({ areas }: { areas: ServiceArea[] }) {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const visible = areas.filter(
    (area) =>
      !normalized ||
      area.city.toLowerCase().includes(normalized) ||
      area.region.toLowerCase().includes(normalized),
  );

  return (
    <div>
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a city or region"
          aria-label="Search service areas"
          className="field-input pl-11"
        />
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((area) => (
          <article
            key={area.id}
            className="group flex flex-col border border-line bg-white p-5 transition hover:border-slate-300 hover:shadow-card"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="grid h-10 w-10 place-items-center bg-mist text-blue transition group-hover:bg-blue group-hover:text-white">
                <MapPin className="h-4 w-4" />
              </span>
              {area.is_sample && (
                <span className="bg-amber-50 px-2 py-1 text-[0.52rem] font-bold uppercase tracking-[0.1em] text-amber-700">
                  Sample listing
                </span>
              )}
            </div>
            <h3 className="mt-5 font-display text-2xl font-bold uppercase text-navy">
              {area.city}
            </h3>
            <p className="mt-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-slate-400">
              {area.region}, {area.country}
            </p>
            <p className="mt-3 flex-1 text-[0.8rem] leading-6 text-slate-500">
              {area.description}
            </p>
            <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
              <span className="text-[0.62rem] text-slate-400">
                Confirm availability
              </span>
              <Link
                href={`/request?area=${encodeURIComponent(area.city)}`}
                className="inline-flex items-center gap-1 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-navy transition hover:text-blue"
              >
                Request
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      {visible.length === 0 && (
        <div className="mt-7 border border-line bg-white p-10 text-center">
          <MapPin className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-navy">
            {areas.length === 0
              ? "No service areas are published yet."
              : "No matching service area found."}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">
            Coverage is confirmed per request and may extend beyond any
            published list. Submit a request with the pickup location or
            contact dispatch directly.
          </p>
          <Link href="/contact" className="btn btn-outline-dark mt-5">
            Ask about coverage
          </Link>
        </div>
      )}
    </div>
  );
}
