import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ClipboardCheck,
  Clock3,
  MapPin,
  Phone,
  Route,
  ShieldCheck,
  Truck,
  UserCheck,
} from "lucide-react";

import { FaqAccordion } from "@/components/ui/faq-accordion";
import { SectionHeading } from "@/components/ui/section-heading";
import { ServiceCard } from "@/components/ui/service-card";
import { ServiceIcon } from "@/components/ui/service-icon";
import { CtaBand } from "@/components/ui/cta-band";
import { CATEGORY_DEFINITIONS, servicesByCategory } from "@/lib/catalog";
import {
  getFaqs,
  getFeaturedServices,
  getServiceAreas,
  getSettings,
  getTestimonials,
  getVehicles,
} from "@/lib/server-api";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Roadside Assistance, Towing & Transportation",
  description:
    "SAM Services Group provides roadside assistance, towing, and transportation in Toronto, Ontario. Call 647-581-0088 or submit a service request online.",
};

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

const CATEGORY_ICONS: Record<string, string> = {
  roadside_assistance: "fuel",
  towing: "truck",
  transportation: "forklift",
};

export default async function HomePage() {
  const [settings, services, vehicles, areas, faqs, testimonials] =
    await Promise.all([
      getSettings(),
      getFeaturedServices(),
      getVehicles(),
      getServiceAreas(),
      getFaqs(),
      getTestimonials(),
    ]);

  const groupedServices = servicesByCategory(services);
  const featuredFleet = vehicles
    .filter((vehicle) => vehicle.is_featured)
    .slice(0, 3);
  const fleetPreview = featuredFleet.length
    ? featuredFleet
    : vehicles.slice(0, 3);
  const homeFaqs = faqs.filter((faq) => !faq.service_slug).slice(0, 5);
  const coverage = areas.filter((area) => area.featured).slice(0, 8);
  const publishedAreas = coverage.length ? coverage : areas.slice(0, 8);

  return (
    <>
      <section className="relative overflow-hidden bg-ink">
        <div className="absolute inset-0">
          <Image
            src={settings.hero_image_url || "/images/hero-tow-truck.jpg"}
            alt="SAM Services Group roadside assistance and towing"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="hero-mask absolute inset-0" />
          <div className="blueprint-grid absolute inset-0 opacity-35" />
        </div>

        <div className="container-shell relative z-10 flex min-h-[620px] flex-col justify-center pb-12 pt-20 sm:min-h-[720px] sm:pb-16 sm:pt-24 lg:min-h-[800px] lg:pb-40">
          <div className="grid items-end gap-12 lg:grid-cols-[1fr_300px]">
            <div className="max-w-[780px]">
              <div className="animate-rise flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.15em] text-white/75 backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue" />
                  {settings.hero_eyebrow}
                </span>
              </div>

              <h1 className="display-title animate-rise delay-1 mt-7 text-[3.65rem] text-white sm:text-[5rem] lg:text-[6.1rem]">
                {settings.hero_title}
                <span className="relative mt-1 block text-blue">
                  {settings.hero_highlight}
                </span>
              </h1>

              <p className="animate-rise delay-2 mt-6 max-w-xl text-[0.98rem] leading-7 text-white/65 sm:text-base">
                {settings.hero_subtitle}
              </p>

              <div className="animate-rise delay-3 mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/request" className="btn btn-primary clip-corner">
                  Request service
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={telHref(settings.primary_phone)}
                  className="btn btn-outline"
                >
                  <Phone className="h-4 w-4" />
                  {settings.primary_phone}
                </a>
              </div>

              <div className="animate-rise delay-3 mt-9 flex flex-wrap gap-x-6 gap-y-3 border-t border-white/10 pt-5">
                {[
                  "Three service categories",
                  "Reviewed by a dispatcher",
                  "No payment collected online",
                ].map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-2 text-[0.68rem] font-medium text-white/45"
                  >
                    <Check className="h-3.5 w-3.5 text-blue" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <aside className="animate-rise delay-2 hidden border border-white/15 bg-ink/55 p-5 backdrop-blur-md lg:block">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-white/50">
                  Request brief
                </span>
                <span className="relative flex h-2 w-2">
                  <span className="status-pulse relative inline-flex h-2 w-2 rounded-full bg-blue" />
                </span>
              </div>
              <div className="mt-4 space-y-4">
                {[
                  { icon: Truck, label: "Service", value: "Roadside, towing, transport" },
                  { icon: MapPin, label: "Location", value: "Pickup & access" },
                  { icon: Route, label: "Next step", value: "Dispatcher review" },
                ].map((row) => (
                  <div key={row.label} className="flex items-start gap-3">
                    <row.icon className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                    <div>
                      <p className="text-[0.56rem] font-bold uppercase tracking-[0.14em] text-white/35">
                        {row.label}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-white/80">
                        {row.value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-[0.66rem] leading-5 text-white/35">
                  A request is reviewed before availability or pricing is
                  confirmed. For an active emergency, call dispatch.
                </p>
              </div>
            </aside>
          </div>
        </div>

        <div className="relative z-20 border-t border-white/10 bg-white lg:absolute lg:inset-x-0 lg:bottom-0">
          <div className="container-shell grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            {CATEGORY_DEFINITIONS.map((category) => (
              <Link
                key={category.key}
                href={`/services?category=${category.key}`}
                className="group flex items-center gap-3 px-1 py-4 sm:px-5 lg:py-5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center bg-mist text-navy transition group-hover:bg-blue group-hover:text-white">
                  <ServiceIcon
                    name={CATEGORY_ICONS[category.key]}
                    className="h-4 w-4"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                    Service category
                  </span>
                  <span className="mt-0.5 block truncate text-xs font-semibold text-navy">
                    {category.label}
                  </span>
                </span>
                <ArrowUpRight className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-blue" />
              </Link>
            ))}
            <Link
              href="/services"
              className="group flex items-center gap-3 px-1 py-4 sm:px-5 lg:py-5"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center bg-navy text-white transition group-hover:bg-blue">
                <ArrowRight className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Service directory
                </span>
                <span className="mt-0.5 block truncate text-xs font-semibold text-navy">
                  All {services.length} services
                </span>
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden py-20 lg:py-28">
        <div className="absolute -right-28 top-10 hidden h-80 w-80 dot-grid opacity-50 lg:block" />
        <div className="container-shell">
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <div>
              <span className="eyebrow">A straightforward intake</span>
              <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl lg:text-[3.65rem]">
                One request.
                <br />
                <span className="text-blue">The right next step.</span>
              </h2>
              <p className="mt-6 max-w-lg text-[0.95rem] leading-7 text-slate-600">
                SAM Services Group handles roadside assistance, towing, and
                transportation. Tell us what you need and where you are; a
                dispatcher reviews the details before confirming availability,
                timing, and pricing.
              </p>
              <Link
                href="/about"
                className="mt-7 inline-flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-navy transition hover:text-blue"
              >
                About SAM Services Group
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {[
                {
                  icon: ClipboardCheck,
                  number: "01",
                  title: "Details first",
                  body: "The request captures the service, vehicle or item details, pickup location, and any relevant destination.",
                },
                {
                  icon: UserCheck,
                  number: "02",
                  title: "Dispatcher review",
                  body: "A person reviews the request and asks about anything that changes the plan.",
                },
                {
                  icon: Truck,
                  number: "03",
                  title: "Equipment fit",
                  body: "Dispatch determines what service and equipment the job requires before anything is committed.",
                },
                {
                  icon: ShieldCheck,
                  number: "04",
                  title: "Clear confirmation",
                  body: "Availability, timing, and pricing are discussed with you before work is confirmed.",
                },
              ].map((item) => (
                <div
                  key={item.number}
                  className="group border border-line bg-white p-6 transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-card"
                >
                  <div className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center bg-mist text-navy transition group-hover:bg-blue group-hover:text-white">
                      <item.icon className="h-5 w-5" />
                    </span>
                    <span className="font-display text-2xl font-semibold text-slate-200">
                      {item.number}
                    </span>
                  </div>
                  <h3 className="mt-6 font-display text-xl font-bold uppercase tracking-wide text-navy">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[0.82rem] leading-6 text-slate-500">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-mist py-20 lg:py-28">
        <div className="container-shell">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              eyebrow="Service catalogue"
              title={
                <>
                  Three categories.
                  <br />
                  Fourteen services.
                </>
              }
              description="Choose the closest fit for your situation. Every service has its own short set of relevant detail questions so dispatch gets what it needs without irrelevant fields."
            />
            <Link
              href="/services"
              className="btn btn-outline-dark shrink-0"
            >
              Explore all services
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 space-y-14">
            {groupedServices.map((group) => (
              <div key={group.category.key}>
                <div className="flex flex-col gap-4 border-b border-line pb-5 md:flex-row md:items-end md:justify-between">
                  <div className="max-w-2xl">
                    <span className="eyebrow">{group.category.label}</span>
                    <p className="mt-2 text-sm leading-7 text-slate-600">
                      {group.category.description}
                    </p>
                  </div>
                  <Link
                    href={`/services?category=${group.category.key}`}
                    className="inline-flex shrink-0 items-center gap-2 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-navy transition hover:text-blue"
                  >
                    View {group.category.label}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {group.services.map((service) => (
                    <ServiceCard key={service.slug} service={service} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy py-20 text-white lg:py-28">
        <div className="absolute inset-0 blueprint-grid opacity-45" />
        <div className="absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-blue/20 blur-3xl" />
        <div className="container-shell relative z-10 grid gap-14 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <span className="eyebrow">From request to completion</span>
            <h2 className="display-title mt-4 text-4xl sm:text-5xl lg:text-[3.65rem]">
              A clear path
              <br />
              through the
              <br />
              <span className="text-blue">next steps.</span>
            </h2>
            <p className="mt-6 max-w-md text-sm leading-7 text-white/55">
              Here is the sequence dispatch follows after you submit a request,
              with a person reviewing the details along the way.
            </p>
            <div className="mt-8 inline-flex items-center gap-3 border border-white/10 bg-white/[0.04] px-4 py-3">
              <Clock3 className="h-4 w-4 text-blue" />
              <span className="text-[0.68rem] font-medium text-white/60">
                Online intake is available for non-emergency requests.
              </span>
            </div>
          </div>

          <div className="space-y-0">
            {[
              {
                number: "01",
                title: "Submit the details",
                body: "Select a service and share the vehicle, item, or equipment details, pickup location, destination where relevant, and how to reach you.",
              },
              {
                number: "02",
                title: "Dispatch reviews the request",
                body: "We check the service details, access, equipment needs, and timing. If something is unclear, we contact you.",
              },
              {
                number: "03",
                title: "Availability and terms are confirmed",
                body: "A request is not a booking. Dispatch confirms what can be done, when, and at what price before work is committed.",
              },
              {
                number: "04",
                title: "The assignment is coordinated",
                body: "Driver and equipment are matched to the job. You receive the relevant next-step information.",
              },
              {
                number: "05",
                title: "Completion and follow-through",
                body: "The job is documented, delivery is confirmed, and any remaining questions are directed to the right person.",
              },
            ].map((step, index, all) => (
              <div
                key={step.number}
                className={cn(
                  "relative grid grid-cols-[52px_1fr] gap-5 pb-9",
                  index !== all.length - 1 && "border-b border-white/10",
                  index !== 0 && "pt-9",
                )}
              >
                <div className="flex flex-col items-center">
                  <span className="grid h-11 w-11 place-items-center border border-blue/40 bg-blue/10 font-display text-sm font-semibold text-blue">
                    {step.number}
                  </span>
                  {index !== all.length - 1 && (
                    <span className="mt-3 h-full w-px bg-gradient-to-b from-blue/30 to-transparent" />
                  )}
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-xl text-[0.86rem] leading-7 text-white/50">
                    {step.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {fleetPreview.length > 0 && (
        <section className="py-20 lg:py-28">
          <div className="container-shell">
            <div className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
              <SectionHeading
                eyebrow="Fleet records"
                title="Equipment matched to the job."
                description="Fleet records are maintained for planning. Availability is always confirmed by dispatch; the website does not reserve a unit automatically."
              />
              <Link href="/fleet" className="btn btn-outline-dark shrink-0">
                Explore the fleet
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {fleetPreview.map((vehicle, index) => (
                <article
                  key={vehicle.id}
                  className="group overflow-hidden border border-line bg-white"
                >
                  <div className="relative aspect-[16/11] overflow-hidden bg-navy">
                    <Image
                      src={
                        vehicle.image ||
                        (index === 0
                          ? "/images/fleet-tow-unit.jpg"
                          : index === 1
                            ? "/images/service-flatbed.jpg"
                            : "/images/service-equipment.jpg")
                      }
                      alt={vehicle.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-transparent" />
                    <span className="absolute left-4 top-4 bg-white px-2.5 py-1 text-[0.56rem] font-bold uppercase tracking-[0.12em] text-navy">
                      {vehicle.category}
                    </span>
                    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
                      <div>
                        <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-blue-soft">
                          Unit {vehicle.unit_number}
                        </p>
                        <h3 className="mt-1 font-display text-2xl font-bold uppercase text-white">
                          {vehicle.name}
                        </h3>
                      </div>
                      <span className="font-display text-3xl font-semibold text-white/20">
                        0{index + 1}
                      </span>
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-[0.82rem] leading-6 text-slate-500">
                      {vehicle.description}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-4 border-t border-line pt-4">
                      <span className="text-[0.64rem] font-medium text-slate-500">
                        <strong className="text-navy">
                          {vehicle.capacity_kg
                            ? `${vehicle.capacity_kg.toLocaleString()} kg`
                            : "Assessed"}
                        </strong>{" "}
                        capacity
                      </span>
                      <span className="text-[0.64rem] font-medium text-slate-500">
                        <strong className="text-navy">
                          {vehicle.deck_length_m
                            ? `${vehicle.deck_length_m} m`
                            : "Job-specific"}
                        </strong>{" "}
                        deck
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {publishedAreas.length > 0 && (
        <section className="border-y border-line bg-mist py-20 lg:py-24">
          <div className="container-shell grid gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:gap-20">
            <div>
              <span className="eyebrow">Service areas</span>
              <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
                Local dispatch.
                <br />
                Confirmed per request.
              </h2>
              <p className="mt-5 max-w-md text-sm leading-7 text-slate-600">
                Service region: {settings.service_region}. Availability is
                confirmed for each request based on the pickup location, timing,
                and equipment required.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/service-areas" className="btn btn-dark">
                  All service areas
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/contact" className="btn btn-outline-dark">
                  Ask about your area
                </Link>
              </div>
            </div>
            <div className="relative overflow-hidden border border-line bg-white p-6 sm:p-8">
              <div className="flex items-center justify-between border-b border-line pb-5">
                <div>
                  <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Published areas
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold uppercase text-navy">
                    {settings.region}
                  </p>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {publishedAreas.map((area) => (
                  <div
                    key={area.slug}
                    className="group border border-line bg-mist/60 p-3 transition hover:border-blue/30 hover:bg-white"
                  >
                    <MapPin className="h-4 w-4 text-blue" />
                    <p className="mt-4 text-sm font-semibold text-navy">
                      {area.city}
                    </p>
                    <p className="mt-0.5 text-[0.62rem] uppercase tracking-wider text-slate-400">
                      {area.region}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex items-start gap-2 border-t border-line pt-4 text-[0.65rem] leading-5 text-slate-400">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue" />
                {areas[0]?.coverage_note ||
                  "Confirm availability with dispatch before booking."}
              </div>
            </div>
          </div>
        </section>
      )}

      {testimonials.length > 0 && (
        <section className="relative overflow-hidden bg-navy py-20 text-white lg:py-24">
          <div className="absolute inset-0 blueprint-grid opacity-30" />
          <div className="container-shell relative z-10">
            <SectionHeading
              eyebrow="Customer feedback"
              title="Feedback from the people we serve."
              description="Published feedback from SAM Services Group customers."
              light
            />
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {testimonials.slice(0, 3).map((testimonial) => (
                <figure
                  key={testimonial.id}
                  className="relative flex flex-col border border-white/10 bg-white/[0.035] p-6"
                >
                  <blockquote className="mt-2 flex-1 text-[0.95rem] leading-7 text-white/75">
                    &ldquo;{testimonial.quote}&rdquo;
                  </blockquote>
                  <figcaption className="mt-7 border-t border-white/10 pt-5">
                    <p className="text-sm font-semibold text-white">
                      {testimonial.author_name}
                    </p>
                    <p className="mt-1 text-[0.68rem] text-white/40">
                      {[testimonial.company, testimonial.city]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {homeFaqs.length > 0 && (
        <section className="py-20 lg:py-28">
          <div className="container-shell grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <span className="eyebrow">Before you call</span>
              <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
                Straight answers
                <br />
                to common questions.
              </h2>
              <p className="mt-5 max-w-sm text-sm leading-7 text-slate-600">
                A request starts a conversation, not an automatic contract. These
                are the questions people ask most often before dispatch gets
                involved.
              </p>
              <Link
                href="/faq"
                className="mt-7 inline-flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-navy transition hover:text-blue"
              >
                Read the full FAQ
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <FaqAccordion items={homeFaqs} />
          </div>
        </section>
      )}

      <CtaBand settings={settings} />
    </>
  );
}
