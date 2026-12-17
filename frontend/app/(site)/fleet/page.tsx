import Link from "next/link";
import { ArrowRight, ClipboardCheck, ShieldCheck, Truck } from "lucide-react";

import { FleetExplorer } from "@/components/fleet/fleet-explorer";
import { CtaBand } from "@/components/ui/cta-band";
import { PageHero } from "@/components/ui/page-hero";
import { getSettings, getVehicles } from "@/lib/server-api";

export const metadata = {
  title: "Fleet & Equipment",
  description:
    "Review SAM Services Group fleet records for flatbed, roadside support, and transport units. Availability is confirmed by dispatch for each request.",
};

export default async function FleetPage() {
  const [vehicles, settings] = await Promise.all([
    getVehicles(),
    getSettings(),
  ]);

  return (
    <>
      <PageHero
        eyebrow="Fleet & equipment"
        title={
          <>
            The right unit
            <br />
            <span className="text-blue">for the actual job.</span>
          </>
        }
        description="Equipment records help dispatch plan. They do not reserve a truck automatically. Availability, suitability, and terms are confirmed before an assignment."
        image="/images/fleet-tow-unit.jpg"
        imageAlt="Flatbed tow truck fleet"
        crumbs={[{ href: "/fleet", label: "Fleet" }]}
      >
        <Link href="/request" className="btn btn-primary clip-corner">
          Request service
          <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHero>

      <section className="border-b border-line bg-mist py-8">
        <div className="container-shell grid gap-4 text-[0.7rem] text-slate-500 sm:grid-cols-3">
          <span className="inline-flex items-center gap-2.5">
            <Truck className="h-4 w-4 text-blue" />
            {vehicles.length} fleet records listed
          </span>
          <span className="inline-flex items-center gap-2.5">
            <ClipboardCheck className="h-4 w-4 text-blue" />
            Assignments confirmed by dispatch
          </span>
          <span className="inline-flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-blue" />
            Capacity is a reference, not an automatic approval
          </span>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-shell">
          <div className="mb-10 max-w-2xl">
            <span className="eyebrow">Fleet records</span>
            <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
              Built for different kinds of jobs.
            </h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">
              Flatbed, roadside support, and transport units each serve a
              different need. The request details determine which unit class is
              appropriate and whether it is available.
            </p>
          </div>
          <FleetExplorer vehicles={vehicles} />
          {vehicles.some((vehicle) => vehicle.is_demo) && (
            <div className="mt-8 flex items-start gap-3 border border-amber-200 bg-amber-50 p-4 text-[0.75rem] leading-6 text-amber-800">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              Fleet records shown with a sample badge are development
              demonstration data. Confirm real specifications and availability
              with dispatch.
            </div>
          )}
        </div>
      </section>

      <section className="bg-navy py-16 text-white lg:py-20">
        <div className="container-shell grid gap-10 lg:grid-cols-3">
          {[
            {
              title: "Equipment review",
              body: "Dispatch matches the service, dimensions, weight, condition, and access to a suitable unit.",
            },
            {
              title: "Availability check",
              body: "A listed unit is not automatically reserved. Timing and location are confirmed directly.",
            },
            {
              title: "Assignment & communication",
              body: "Once confirmed, the driver and equipment details are coordinated with you.",
            },
          ].map((item, index) => (
            <div key={item.title} className="border-t border-white/15 pt-6">
              <span className="font-display text-2xl font-semibold text-blue-soft">
                0{index + 1}
              </span>
              <h3 className="mt-3 font-display text-2xl font-bold uppercase">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-white/50">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <CtaBand
        settings={settings}
        title="Not sure which unit you need?"
        description="Describe the vehicle, item, load, and site access. Dispatch will determine the equipment class and confirm what is available."
      />
    </>
  );
}
