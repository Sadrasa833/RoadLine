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
  title: "Request a Tow or Transport Service",
  description:
    "Submit a towing, recovery, roadside, or transport request. Dispatch reviews every request before confirming availability and pricing.",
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
            <span className="text-orange">details.</span>
          </>
        }
        description="A structured intake helps dispatch understand the vehicle, access, and destination before a plan is confirmed. Submitting is free and does not commit you to service."
        image="/images/service-light-duty.jpg"
        imageAlt="Light-duty tow truck responding to a vehicle"
        compact
        crumbs={[{ href: "/request", label: "Request service" }]}
      >
        <div className="flex flex-wrap items-center gap-4 text-[0.68rem] text-white/55">
          <span className="inline-flex items-center gap-2">
            <Check className="h-3.5 w-3.5 text-orange" />
            No payment collected online
          </span>
          <span className="inline-flex items-center gap-2">
            <Check className="h-3.5 w-3.5 text-orange" />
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
                <span className="grid h-10 w-10 place-items-center bg-orange">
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
                  className="mt-5 flex items-center justify-center gap-2 bg-white px-4 py-3 text-sm font-bold text-navy transition hover:bg-orange hover:text-white"
                >
                  <Phone className="h-4 w-4" />
                  {settings.primary_phone}
                </a>
              </div>
            </div>

            <div className="border border-line bg-white p-6">
              <p className="flex items-center gap-2 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
                <Truck className="h-4 w-4 text-orange" />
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
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line font-display text-[0.65rem] font-bold text-orange">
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
                Have the vehicle details, exact location, destination, and a
                reachable phone number ready. Photos are not requested by this
                form but may be useful when dispatch calls.
              </p>
              <Link
                href="/contact"
                className="mt-4 inline-flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-navy transition hover:text-orange"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Ask a question first
              </Link>
            </div>

            <div className="border border-amber-200 bg-amber-50 p-4 text-[0.68rem] leading-5 text-amber-800">
              Demonstration form. Request handling, pricing, and service
              availability must be validated by the operating company before
              launch.
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
