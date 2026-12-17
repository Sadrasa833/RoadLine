"use client";

import { useState } from "react";

import { CATEGORY_DEFINITIONS } from "@/lib/catalog";
import type { ServiceSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ServiceCard } from "@/components/ui/service-card";

const filters = [
  { value: "all", label: "All services" },
  ...CATEGORY_DEFINITIONS.map((category) => ({
    value: category.key,
    label: category.label,
  })),
];

export function ServicesExplorer({
  services,
  initialCategory = "all",
}: {
  services: ServiceSummary[];
  initialCategory?: string;
}) {
  const [active, setActive] = useState(
    filters.some((filter) => filter.value === initialCategory)
      ? initialCategory
      : "all",
  );
  const visible =
    active === "all"
      ? services
      : services.filter((service) => service.category === active);

  return (
    <div>
      <div className="flex flex-wrap gap-2 border-b border-line pb-5">
        {filters.map((filter) => {
          const count =
            filter.value === "all"
              ? services.length
              : services.filter((service) => service.category === filter.value)
                  .length;
          return (
            <button
              key={filter.value}
              type="button"
              onClick={() => setActive(filter.value)}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] transition",
                active === filter.value
                  ? "bg-navy text-white"
                  : "border border-line bg-white text-slate-500 hover:border-slate-300 hover:text-navy",
              )}
            >
              {filter.label}
              <span
                className={cn(
                  "font-display text-xs",
                  active === filter.value ? "text-white/45" : "text-slate-300",
                )}
              >
                {String(count).padStart(2, "0")}
              </span>
            </button>
          );
        })}
      </div>

      {active !== "all" && (
        <p className="mt-5 max-w-3xl text-sm leading-6 text-slate-500">
          {
            CATEGORY_DEFINITIONS.find((item) => item.key === active)
              ?.description
          }
        </p>
      )}

      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((service, index) => (
          <ServiceCard
            key={service.slug}
            service={service}
            priority={index < 3}
          />
        ))}
      </div>
      {visible.length === 0 && (
        <div className="mt-8 border border-line p-10 text-center text-sm text-slate-500">
          No services are listed in this category yet.
        </div>
      )}
    </div>
  );
}
