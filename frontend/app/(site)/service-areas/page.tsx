import Link from "next/link";
import {
  ArrowRight,
  Compass,
  MapPinned,
  Phone,
  ShieldCheck,
} from "lucide-react";

import { AreaExplorer } from "@/components/areas/area-explorer";
import { CtaBand } from "@/components/ui/cta-band";
import { PageHero } from "@/components/ui/page-hero";
import { getServiceAreas, getSettings } from "@/lib/server-api";

export const metadata = {
  title: "Service Areas",
  description:
    "Review configured service areas across the Greater Toronto Area and surrounding regions. Confirm availability with dispatch for time-sensitive jobs.",
};

export default async function ServiceAreasPage() {
  const [areas, settings] = await Promise.all([
    getServiceAreas(),
    getSettings(),
  ]);

  return (
    <>
      <PageHero
        eyebrow="Coverage"
        title={
          <>
            Local dispatch.
            <br />
            <span className="text-orange">Regional reach.</span>
          </>
        }
        description="Coverage is configured by area and confirmed for each request. A city on this list means the location is part of the sample coverage setup, not a guarantee of immediate availability."
        image="/images/fleet-heavy.jpg"
        imageAlt="Heavy recovery truck on a regional route"
        crumbs={[{ href: "/service-areas", label: "Service areas" }]}
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/request" className="btn btn-primary clip-corner">
            Check my location
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href={`tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`}
            className="btn btn-outline"
          >
            <Phone className="h-4 w-4" />
            Call dispatch
          </a>
        </div>
      </PageHero>

      <section className="border-b border-line bg-white py-6">
        <div className="container-shell flex flex-wrap items-center justify-between gap-4 text-[0.68rem] text-slate-500">
          <span className="inline-flex items-center gap-2">
            <Compass className="h-4 w-4 text-orange" />
            Primary region: <strong className="text-navy">{settings.service_region}</strong>
          </span>
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-orange" />
            All listed areas are demonstration records pending verification
          </span>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-shell grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16">
          <div>
            <div className="max-w-2xl">
              <span className="eyebrow">Coverage directory</span>
              <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
                Find your starting point.
              </h2>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Search the configured sample areas. If your city is missing,
                that does not automatically mean it is out of range. Send the
                pickup location and let dispatch confirm.
              </p>
            </div>
            <div className="mt-9">
              <AreaExplorer areas={areas} />
            </div>
          </div>

          <aside className="space-y-4">
            <div className="relative overflow-hidden bg-navy p-6 text-white">
              <div className="absolute inset-0 blueprint-grid opacity-40" />
              <div className="relative">
                <MapPinned className="h-7 w-7 text-orange" />
                <h3 className="mt-5 font-display text-2xl font-bold uppercase">
                  Outside the list?
                </h3>
                <p className="mt-3 text-[0.8rem] leading-6 text-white/50">
                  Submit the pickup city and destination. Dispatch will review
                  whether the request can be served and what coordination is
                  required.
                </p>
                <Link
                  href="/request"
                  className="btn btn-primary mt-6 w-full clip-corner"
                >
                  Start a request
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="border border-line bg-mist p-6">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
                For time-sensitive jobs
              </p>
              <p className="mt-2 text-[0.78rem] leading-6 text-slate-500">
                Online requests are reviewed, not automatically dispatched. If
                the situation is active or unsafe, call the dispatch line.
              </p>
              <a
                href={`tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`}
                className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-navy"
              >
                <Phone className="h-4 w-4 text-orange" />
                {settings.primary_phone}
              </a>
            </div>

            <div className="border border-line bg-white p-6">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
                What helps confirm coverage
              </p>
              <ul className="mt-3 space-y-2.5">
                {[
                  "Exact pickup address or highway location",
                  "Vehicle type and condition",
                  "Site access and clearance notes",
                  "Destination city or facility",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-[0.74rem] leading-5 text-slate-500"
                  >
                    <span className="mt-1.5 h-1 w-1 shrink-0 bg-orange" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>

      <CtaBand
        settings={settings}
        title="Coverage is confirmed, not assumed."
        description="Send dispatch the real pickup and destination details. Availability is based on the job, the timing, and the equipment required."
      />
    </>
  );
}
