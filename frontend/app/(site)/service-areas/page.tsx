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
    "Service coverage is confirmed per request by SAM Services Group. Send the pickup location and destination so dispatch can review availability.",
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
            <span className="text-blue">Confirmed per request.</span>
          </>
        }
        description="Coverage is confirmed for each request based on the pickup location, timing, and equipment required. A city or region is listed here only when it is published as a service area."
        image="/images/fleet-tow-unit.jpg"
        imageAlt="Tow truck on a regional route"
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
            <Compass className="h-4 w-4 text-blue" />
            Service region:{" "}
            <strong className="text-navy">
              {settings.service_region || "Toronto, Ontario"}
            </strong>
          </span>
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue" />
            Availability confirmed by dispatch for each request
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
                Published service areas appear below when available. If your
                city is not listed, that does not automatically mean it is out
                of range. Send the pickup location and let dispatch confirm.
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
                <MapPinned className="h-7 w-7 text-blue-soft" />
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
                <Phone className="h-4 w-4 text-blue" />
                {settings.primary_phone}
              </a>
            </div>

            <div className="border border-line bg-white p-6">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
                What helps confirm coverage
              </p>
              <ul className="mt-3 space-y-2.5">
                {[
                  "Exact pickup address or location details",
                  "Service needed and vehicle, item, or equipment details",
                  "Site access and clearance notes",
                  "Destination city or facility, where relevant",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-[0.74rem] leading-5 text-slate-500"
                  >
                    <span className="mt-1.5 h-1 w-1 shrink-0 bg-blue" />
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
