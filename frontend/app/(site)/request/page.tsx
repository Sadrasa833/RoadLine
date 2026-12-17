import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  MessageSquare,
  Phone,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { RequestWizard } from "@/components/forms/request-wizard";
import { PageHero } from "@/components/ui/page-hero";
import { getServices, getSettings } from "@/lib/server-api";

export const metadata = {
  title: "Request Service",
  description:
    "Submit a roadside assistance, towing, or transportation request to SAM Services Group. Dispatch reviews every request before confirming availability and pricing.",
};

type PageProps = {
  searchParams: Promise<{ service?: string; area?: string }>;
};

export default async function RequestPage({ searchParams }: PageProps) {
  const [services, settings, query] = await Promise.all([
    getServices(),
    getSettings(),
    searchParams,
  ]);

  return (
    <>
      <PageHero
        eyebrow="Service request"
        title={
          <>
            Start with the
            <br />
            <span className="text-blue">details.</span>
          </>
        }
        description="A structured intake helps dispatch understand the service, vehicle or item, access, and destination before a plan is confirmed. Submitting is free and does not commit you to service."
        image="/images/service-flatbed.jpg"
        imageAlt="Flatbed tow truck prepared for a service request"
        compact
        crumbs={[{ href: "/request", label: "Request service" }]}
      >
        <div className="flex flex-wrap items-center gap-4 text-[0.68rem] text-white/55">
          <span className="inline-flex items-center gap-2">
            <Check className="h-3.5 w-3.5 text-blue-soft" />
            No payment collected online
          </span>
          <span className="inline-flex items-center gap-2">
            <Check className="h-3.5 w-3.5 text-blue-soft" />
            Not a confirmed booking
          </span>
          <Link
            href="/track"
            className="inline-flex items-center gap-1 text-white/80 underline decoration-white/20 underline-offset-4 transition hover:text-white"
          >
            Track an existing request
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </PageHero>

      <section className="bg-mist py-10 lg:py-16">
        <div className="container-shell grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-10">
          <RequestWizard
            services={services}
            initialService={query.service || ""}
            initialCity={query.area || ""}
            phone={settings.primary_phone}
          />

          <aside className="space-y-4 lg:sticky lg:top-28">
            <div className="relative overflow-hidden bg-navy p-6 text-white">
              <div className="absolute inset-0 blueprint-grid opacity-40" />
              <div className="relative">
                <span className="grid h-10 w-10 place-items-center bg-blue">
                  <Phone className="h-4 w-4" />
                </span>
                <h2 className="mt-5 font-display text-2xl font-bold uppercase leading-tight">
                  Need help right now?
                </h2>
                <p className="mt-2 text-[0.8rem] leading-6 text-white/50">
                  For an active emergency or an unsafe roadside situation, call
                  dispatch rather than waiting for a form review.
                </p>
                <a
                  href={`tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`}
                  className="mt-5 flex items-center justify-center gap-2 bg-white px-4 py-3 text-sm font-bold text-navy transition hover:bg-blue hover:text-white"
                >
                  <Phone className="h-4 w-4" />
                  {settings.primary_phone}
                </a>
              </div>
            </div>

            <div className="border border-line bg-white p-6">
              <p className="flex items-center gap-2 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
                <Truck className="h-4 w-4 text-blue" />
                What happens next
              </p>
              <ol className="mt-5 space-y-4">
                {[
                  "Dispatch receives and reviews the request.",
                  "We contact you if anything is unclear.",
                  "Availability and pricing are discussed.",
                  "Equipment is assigned only after confirmation.",
                ].map((item, index) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line font-display text-[0.65rem] font-bold text-blue">
                      {index + 1}
                    </span>
                    <span className="text-[0.75rem] leading-5 text-slate-500">
                      {item}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="border border-line bg-white p-6">
              <p className="flex items-center gap-2 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
                <ShieldCheck className="h-4 w-4 text-blue" />
                Before you submit
              </p>
              <p className="mt-3 text-[0.75rem] leading-6 text-slate-500">
                The form asks only for details relevant to the selected service,
                plus your pickup location and a reachable phone number. Have
                vehicle, equipment, or load details ready where they apply.
              </p>
              <Link
                href="/contact"
                className="mt-4 inline-flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-navy transition hover:text-blue"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Ask a question first
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
