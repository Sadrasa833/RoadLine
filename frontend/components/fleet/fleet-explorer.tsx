"use client";

import Image from "next/image";
import { useState } from "react";
import { CheckCircle2, Gauge, Ruler, Truck } from "lucide-react";

import type { Vehicle } from "@/lib/types";
import { cn } from "@/lib/utils";

const categoryLabels: Record<string, string> = {
  all: "All units",
  flatbed: "Flatbed",
  "roadside-support": "Roadside support",
  transport: "Transport",
};

function vehicleImage(vehicle: Vehicle): string {
  if (vehicle.image) return vehicle.image;
  const fallbacks: Record<string, string> = {
    flatbed: "/images/service-flatbed.jpg",
    "roadside-support": "/images/service-roadside.jpg",
    transport: "/images/service-equipment.jpg",
  };
  return fallbacks[vehicle.category_slug] || "/images/fleet-tow-unit.jpg";
}

export function FleetExplorer({ vehicles }: { vehicles: Vehicle[] }) {
  const categories = [
    "all",
    ...Array.from(new Set(vehicles.map((vehicle) => vehicle.category_slug))),
  ];
  const [active, setActive] = useState("all");
  const visible =
    active === "all"
      ? vehicles
      : vehicles.filter((vehicle) => vehicle.category_slug === active);

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setActive(category)}
            className={cn(
              "px-4 py-2.5 text-[0.68rem] font-bold uppercase tracking-[0.08em] transition",
              active === category
                ? "bg-navy text-white"
                : "border border-line bg-white text-slate-500 hover:border-slate-300 hover:text-navy",
            )}
          >
            {categoryLabels[category] || category}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {visible.map((vehicle) => (
          <article
            key={vehicle.id}
            className="group overflow-hidden border border-line bg-white"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-navy">
              <Image
                src={vehicleImage(vehicle)}
                alt={vehicle.name}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover transition duration-700 group-hover:scale-[1.035]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/15 to-transparent" />
              <span className="absolute left-4 top-4 bg-white/95 px-2.5 py-1 text-[0.56rem] font-bold uppercase tracking-[0.12em] text-navy">
                {vehicle.category}
              </span>
              {vehicle.is_demo && (
                <span className="absolute right-4 top-4 bg-amber-50/95 px-2.5 py-1 text-[0.52rem] font-bold uppercase tracking-[0.1em] text-amber-800">
                  Sample record
                </span>
              )}
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-blue-soft">
                    {vehicle.unit_number}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold uppercase text-white">
                    {vehicle.name}
                  </h3>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 bg-blue/70 px-2 py-1 text-[0.54rem] font-bold uppercase tracking-wider text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  {vehicle.availability.replace("_", " ")}
                </span>
              </div>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[0.84rem] leading-6 text-slate-500">
                {vehicle.description}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
                <div className="flex items-start gap-2.5">
                  <Gauge className="mt-0.5 h-4 w-4 text-blue" />
                  <div>
                    <p className="text-[0.56rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                      Capacity reference
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-navy">
                      {vehicle.capacity_kg
                        ? `${vehicle.capacity_kg.toLocaleString()} kg`
                        : "Job-specific assessment"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Ruler className="mt-0.5 h-4 w-4 text-blue" />
                  <div>
                    <p className="text-[0.56rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                      Deck length
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-navy">
                      {vehicle.deck_length_m
                        ? `${vehicle.deck_length_m} m`
                        : "Assigned by job"}
                    </p>
                  </div>
                </div>
              </div>
              {vehicle.specs.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
                  {vehicle.specs.map((spec) => (
                    <span
                      key={`${spec.label}-${spec.value}`}
                      className="text-[0.62rem] text-slate-400"
                    >
                      <span className="font-semibold text-slate-500">
                        {spec.label}:
                      </span>{" "}
                      {spec.value}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      {visible.length === 0 && (
        <div className="mt-8 border border-line p-10 text-center text-sm text-slate-500">
          <Truck className="mx-auto mb-3 h-7 w-7 text-slate-300" />
          No units are listed in this category.
        </div>
      )}
    </div>
  );
}
