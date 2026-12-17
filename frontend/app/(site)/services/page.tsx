import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ClipboardList,
  MessageSquareText,
  PhoneCall,
  Truck,
} from "lucide-react";

import { ServicesExplorer } from "@/components/services/services-explorer";
import { CtaBand } from "@/components/ui/cta-band";
import { PageHero } from "@/components/ui/page-hero";
import { CATEGORY_DEFINITIONS } from "@/lib/catalog";
import { getServices, getSettings } from "@/lib/server-api";

export const metadata = {
  title: "Roadside Assistance, Towing & Transportation Services",
  description:
    "Explore SAM Services Group roadside assistance, towing services, and transportation up to 12,000 lb, including fuel delivery, tires, batteries, lockouts, flatbed towing, boats, containers, motorcycles, forklifts, machinery, and more.",
};

type PageProps = {
  searchParams: Promise<{ category?: string }>;
};

export default async function ServicesPage({ searchParams }: PageProps) {
  const [services, settings, query] = await Promise.all([
    getServices(),
    getSettings(),
    searchParams,
  ]);
  const initialCategory = CATEGORY_DEFINITIONS.some(
    (category) => category.key === query.category,
  )
    ? (query.category as string)
    : "all";

  return (
    <>
      <PageHero
        eyebrow="Services"
        title={
          <>
            One team.
            <br />
            <span className="text-blue">The right service.</span>
          </>
        }
        description="Roadside assistance, towing services, and transportation up to 12,000 lb. Choose the closest fit; dispatch reviews the details and confirms availability, timing, and pricing."
        image="/images/service-flatbed.jpg"
        imageAlt="Flatbed tow truck prepared for vehicle transport"
        crumbs={[{ href: "/services", label: "Services" }]}
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/request" className="btn btn-primary clip-corner">
            Start a request
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href={`tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`}
            className="btn btn-outline"
          >
            <PhoneCall className="h-4 w-4" />
            Call dispatch
          </a>
        </div>
      </PageHero>

      <section className="border-b border-line bg-mist py-10">
        <div className="container-shell grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: ClipboardList,
              title: "Tell us the situation",
              body: "Service-specific details, pickup location, and destination where relevant.",
            },
            {
              icon: MessageSquareText,
              title: "A person reviews it",
              body: "Dispatch clarifies what affects equipment, timing, or access.",
            },
            {
              icon: Truck,
              title: "Work is confirmed",
              body: "Availability and pricing are agreed before dispatch.",
            },
          ].map((item, index) => (
            <div
              key={item.title}
              className="flex gap-4 border-line bg-white p-5 sm:border-r sm:last:border-r-0"
            >
              <span className="font-display text-2xl font-semibold text-blue/60">
                0{index + 1}
              </span>
              <div>
                <p className="flex items-center gap-2 text-sm font-bold text-navy">
                  <item.icon className="h-4 w-4 text-blue" />
                  {item.title}
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {item.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-shell">
          <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <span className="eyebrow">Service directory</span>
              <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
                Match the job to the service.
              </h2>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Use the three categories as a starting point, then tell dispatch
                what you are actually dealing with.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Check className="h-4 w-4 text-blue" />
              {services.length} services across {CATEGORY_DEFINITIONS.length}{" "}
              categories
            </div>
          </div>

          <ServicesExplorer
            services={services}
            initialCategory={initialCategory}
          />
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy py-20 text-white lg:py-24">
        <div className="absolute inset-0 blueprint-grid opacity-30" />
        <div className="container-shell relative z-10 grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="eyebrow">Not sure what to choose?</span>
            <h2 className="display-title mt-4 text-4xl sm:text-5xl">
              Start with what
              <br />
              you can see.
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-white/55">
              You do not need to diagnose the problem or know the equipment
              class. Tell us what the vehicle, item, or equipment is doing, where
              it is, and what access looks like. Dispatch will work out the right
              service.
            </p>
            <Link href="/request" className="btn btn-primary mt-8 clip-corner">
              Describe the situation
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="relative aspect-[16/10] overflow-hidden border border-white/10">
            <Image
              src="/images/about-crew.jpg"
              alt="Tow operator preparing equipment"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-transparent to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6">
              <p className="max-w-md font-display text-2xl font-semibold uppercase leading-tight text-white">
                Better questions lead to better outcomes.
              </p>
            </div>
          </div>
        </div>
      </section>

      <CtaBand settings={settings} />
    </>
  );
}
