import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";

import type { CompanySettings } from "@/lib/types";

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

export function CtaBand({
  settings,
  title = "Tell us what you need. We'll take it from there.",
  description = "A dispatcher reviews the service details, pickup location, and access before equipment is committed. Submitting a request is an intake step, not a confirmed booking.",
}: {
  settings: CompanySettings;
  title?: string;
  description?: string;
}) {
  const phone = settings.primary_phone || "647-581-0088";
  return (
    <section className="relative overflow-hidden bg-navy">
      <div className="absolute inset-0 blueprint-grid opacity-50" />
      <div className="absolute -right-20 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-blue/20 blur-3xl" />
      <div className="hazard-line absolute inset-x-0 top-0" />
      <div className="container-shell relative z-10 flex flex-col gap-9 py-16 md:flex-row md:items-center md:justify-between lg:py-20">
        <div className="max-w-2xl">
          <span className="eyebrow">Ready when you are</span>
          <h2 className="display-title mt-4 text-4xl text-white sm:text-5xl">
            {title}
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-7 text-white/55">
            {description}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <Link href="/request" className="btn btn-primary clip-corner">
            Request Service
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a href={telHref(phone)} className="btn btn-outline">
            <Phone className="h-4 w-4" />
            {phone}
          </a>
        </div>
      </div>
    </section>
  );
}
