"use client";

import { useState } from "react";

import { SERVICE_CATEGORY_LABELS } from "@/lib/content";
import type { ServiceSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ServiceCard } from "@/components/ui/service-card";

const filters = [
  { value: "all", label: "All services" },
  { value: "towing", label: "Towing" },
  { value: "roadside", label: "Roadside" },
  { value: "recovery", label: "Recovery" },
  { value: "transport", label: "Transport" },
];

export function ServicesExplorer({ services }: { services: ServiceSummary[] }) {
  const [active, setActive] = useState("all");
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
              {SERVICE_CATEGORY_LABELS[filter.value] || filter.label}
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
