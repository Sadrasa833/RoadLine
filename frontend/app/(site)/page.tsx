import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ClipboardCheck,
  Clock3,
  Compass,
  MapPin,
  Phone,
  Quote,
  Route,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCheck,
} from "lucide-react";

import { FaqAccordion } from "@/components/ui/faq-accordion";
import { SectionHeading } from "@/components/ui/section-heading";
import { ServiceCard } from "@/components/ui/service-card";
import { ServiceIcon } from "@/components/ui/service-icon";
import { CtaBand } from "@/components/ui/cta-band";
import {
  getFaqs,
  getFeaturedServices,
  getServiceAreas,
  getSettings,
  getTestimonials,
  getVehicles,
} from "@/lib/server-api";
import { SERVICE_CATEGORY_LABELS } from "@/lib/content";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Towing, Recovery & Transport",
  description:
    "Request light-duty towing, heavy recovery, roadside assistance, flatbed transport, and specialized equipment movement from one coordinated dispatch team.",
};

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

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

  const featuredFleet = vehicles.filter((vehicle) => vehicle.is_featured).slice(0, 3);
  const fleetPreview = featuredFleet.length ? featuredFleet : vehicles.slice(0, 3);
  const homeFaqs = faqs.filter((faq) => !faq.service_slug).slice(0, 5);
  const coverage = areas.filter((area) => area.featured).slice(0, 8);

  return (
    <>
      <section className="relative overflow-hidden bg-ink">
        <div className="absolute inset-0">
          <Image
            src={settings.hero_image_url || "/images/hero-tow-truck.jpg"}
            alt="Tow truck on the road at dusk"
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
                  <span className="h-1.5 w-1.5 rounded-full bg-orange" />
                  {settings.hero_eyebrow}
                </span>
              </div>

              <h1 className="display-title animate-rise delay-1 mt-7 text-[3.65rem] text-white sm:text-[5rem] lg:text-[6.1rem]">
                {settings.hero_title}
                <span className="relative mt-1 block text-orange">
                  {settings.hero_highlight}
                </span>
              </h1>

              <p className="animate-rise delay-2 mt-6 max-w-xl text-[0.98rem] leading-7 text-white/65 sm:text-base">
                {settings.hero_subtitle}
              </p>

              <div className="animate-rise delay-3 mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/request" className="btn btn-primary clip-corner">
                  Request a tow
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
                  "Person-reviewed intake",
                  "Equipment matched to the job",
                  "Clear confirmation before dispatch",
                ].map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-2 text-[0.68rem] font-medium text-white/45"
                  >
                    <Check className="h-3.5 w-3.5 text-orange" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <aside className="animate-rise delay-2 hidden border border-white/15 bg-ink/55 p-5 backdrop-blur-md lg:block">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-white/50">
                  Dispatch brief
                </span>
                <span className="relative flex h-2 w-2">
                  <span className="status-pulse relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                </span>
              </div>
              <div className="mt-4 space-y-4">
                {[
                  { icon: Truck, label: "Vehicle", value: "Type & condition" },
                  { icon: MapPin, label: "Location", value: "Pickup & access" },
                  { icon: Route, label: "Next step", value: "Human review" },
                ].map((row) => (
                  <div key={row.label} className="flex items-start gap-3">
                    <row.icon className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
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
            {services.slice(0, 4).map((service) => (
              <Link
                key={service.slug}
                href={`/services/${service.slug}`}
                className="group flex items-center gap-3 px-1 py-4 sm:px-5 lg:py-5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center bg-mist text-navy transition group-hover:bg-orange group-hover:text-white">
                  <ServiceIcon name={service.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.56rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                    {SERVICE_CATEGORY_LABELS[service.category] || "Service"}
                  </span>
                  <span className="mt-0.5 block truncate text-xs font-semibold text-navy">
                    {service.title}
                  </span>
                </span>
                <ArrowUpRight className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-orange" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden py-20 lg:py-28">
        <div className="absolute -right-28 top-10 hidden h-80 w-80 dot-grid opacity-50 lg:block" />
        <div className="container-shell">
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <div>
              <span className="eyebrow">One call. The right plan.</span>
              <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl lg:text-[3.65rem]">
                More than a truck.
                <br />
                <span className="text-blue">A coordinated response.</span>
              </h2>
              <p className="mt-6 max-w-lg text-[0.95rem] leading-7 text-slate-600">
                The hardest part of a roadside problem is often figuring out who
                to call and what information matters. We turn that into one
                structured intake, reviewed by people who understand equipment,
                access, and the difference between a simple tow and a recovery.
              </p>
              <Link
                href="/about"
                className="mt-7 inline-flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-navy transition hover:text-orange"
              >
                How we approach the work
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {[
                {
                  icon: ClipboardCheck,
                  number: "01",
                  title: "Details first",
                  body: "Vehicle, condition, location, access, and destination are captured before a job is assessed.",
                },
                {
                  icon: UserCheck,
                  number: "02",
                  title: "People, not scripts",
                  body: "A dispatcher reviews the request and asks the questions that change the plan.",
                },
                {
                  icon: Truck,
                  number: "03",
                  title: "Matched equipment",
                  body: "Wheel-lift, flatbed, wrecker, or specialized transport is selected for the actual job.",
                },
                {
                  icon: ShieldCheck,
                  number: "04",
                  title: "Clear terms",
                  body: "Availability and pricing are discussed before work is confirmed. No automatic charges.",
                },
              ].map((item) => (
                <div
                  key={item.number}
                  className="group border border-line bg-white p-6 transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-card"
                >
                  <div className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center bg-mist text-navy transition group-hover:bg-orange group-hover:text-white">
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
              eyebrow="What we coordinate"
              title={
                <>
                  The right response
                  <br />
                  for the situation.
                </>
              }
              description="From a passenger car on a city street to a commercial unit at a job site, the intake starts the same way: understand the job before committing equipment."
            />
            <Link
              href="/services"
              className="btn btn-outline-dark shrink-0"
            >
              Explore all services
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <ServiceCard
                key={service.slug}
                service={service}
                priority={index < 3}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy py-20 text-white lg:py-28">
        <div className="absolute inset-0 blueprint-grid opacity-45" />
        <div className="absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-blue/20 blur-3xl" />
        <div className="container-shell relative z-10 grid gap-14 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <span className="eyebrow">From call to completion</span>
            <h2 className="display-title mt-4 text-4xl sm:text-5xl lg:text-[3.65rem]">
              A clear path
              <br />
              through the
              <br />
              <span className="text-orange">unexpected.</span>
            </h2>
            <p className="mt-6 max-w-md text-sm leading-7 text-white/55">
              No mystery about what happens after you hit submit. Here is the
              sequence dispatch follows, with a human decision at every point
              that matters.
            </p>
            <div className="mt-8 inline-flex items-center gap-3 border border-white/10 bg-white/[0.04] px-4 py-3">
              <Clock3 className="h-4 w-4 text-orange" />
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
                body: "Tell us the service, vehicle, pickup location, destination, and how to reach you. One form gives dispatch the full picture.",
              },
              {
                number: "02",
                title: "Dispatch reviews the request",
                body: "We check access, equipment needs, timing, and any safety considerations. If something is unclear, we contact you.",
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
                  <span className="grid h-11 w-11 place-items-center border border-orange/40 bg-orange/10 font-display text-sm font-semibold text-orange">
                    {step.number}
                  </span>
                  {index !== all.length - 1 && (
                    <span className="mt-3 h-full w-px bg-gradient-to-b from-orange/30 to-transparent" />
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

      <section className="overflow-hidden py-20 lg:py-28">
        <div className="container-shell">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div className="relative">
              <div className="relative aspect-[5/4] overflow-hidden">
                <Image
                  src="/images/fleet-heavy.jpg"
                  alt="Heavy recovery truck"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
              </div>
              <div className="absolute -bottom-6 right-5 max-w-[260px] bg-orange p-5 text-white shadow-float sm:right-10">
                <Compass className="h-6 w-6" />
                <p className="mt-3 font-display text-xl font-bold uppercase leading-tight">
                  If the scene doesn&apos;t match the plan, safety wins.
                </p>
                <p className="mt-2 text-[0.68rem] leading-5 text-white/75">
                  Equipment and approach are adjusted before work continues.
                </p>
              </div>
            </div>

            <div>
              <span className="eyebrow">Beyond light-duty</span>
              <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
                Commercial weight.
                <br />
                <span className="text-blue">Careful planning.</span>
              </h2>
              <p className="mt-6 text-[0.95rem] leading-7 text-slate-600">
                Heavy recovery, equipment movement, and specialty transport are
                not light-duty jobs with a bigger truck. They need load
                information, route awareness, site access, and an honest review
                of what can be done safely.
              </p>
              <div className="mt-7 space-y-3.5">
                {[
                  "Heavy-duty towing and recovery intake",
                  "Flatbed and specialized vehicle transport",
                  "Equipment and container movement planning",
                  "Fleet and site-contact coordination",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center bg-blue/10">
                      <Check className="h-3 w-3 text-blue" />
                    </span>
                    <span className="text-sm text-slate-600">{item}</span>
                  </div>
                ))}
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/services/heavy-duty-towing" className="btn btn-dark">
                  Heavy-duty towing
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/fleet" className="btn btn-outline-dark">
                  View the fleet
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-mist py-20 lg:py-24">
        <div className="container-shell grid gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:gap-20">
          <div>
            <span className="eyebrow">Configured coverage</span>
            <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
              Local knowledge.
              <br />
              Regional reach.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-600">
              Coverage begins with {settings.service_region}. Every listing on
              this site is sample content until confirmed by the operator, so
              time-sensitive jobs should always be verified with dispatch.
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
            <div className="absolute right-0 top-0 h-24 w-24 stripe-accent opacity-70" />
            <div className="flex items-center justify-between border-b border-line pb-5">
              <div>
                <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-slate-400">
                  Coverage board
                </p>
                <p className="mt-1 font-display text-2xl font-bold uppercase text-navy">
                  {settings.region}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 bg-amber-50 px-2.5 py-1 text-[0.58rem] font-bold uppercase tracking-wider text-amber-700">
                Sample data
              </span>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {coverage.map((area) => (
                <div
                  key={area.slug}
                  className="group border border-line bg-mist/60 p-3 transition hover:border-blue/30 hover:bg-white"
                >
                  <MapPin className="h-4 w-4 text-orange" />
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
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange" />
              {areas[0]?.coverage_note ||
                "Confirm availability with dispatch before booking."}
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className="container-shell">
          <div className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              eyebrow="The equipment"
              title="Capable units. Real assignments."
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
                          : "/images/fleet-heavy.jpg")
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
                      <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-orange">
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

      <section className="relative overflow-hidden bg-navy py-20 text-white lg:py-24">
        <div className="absolute inset-0 blueprint-grid opacity-30" />
        <div className="container-shell relative z-10">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              eyebrow="Illustrative feedback"
              title="A standard worth planning around."
              description="These quotes are sample content supplied with the demonstration site. They are clearly labelled and must be replaced with genuine, permissioned feedback before launch."
              light
            />
            <span className="shrink-0 self-start border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-[0.6rem] font-bold uppercase tracking-[0.12em] text-amber-300 sm:self-auto">
              Sample testimonials
            </span>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {testimonials.slice(0, 3).map((testimonial) => (
              <figure
                key={testimonial.id}
                className="relative flex flex-col border border-white/10 bg-white/[0.035] p-6"
              >
                <Quote className="h-7 w-7 text-orange/50" />
                <blockquote className="mt-6 flex-1 text-[0.95rem] leading-7 text-white/75">
                  “{testimonial.quote}”
                </blockquote>
                <figcaption className="mt-7 border-t border-white/10 pt-5">
                  <p className="text-sm font-semibold text-white">
                    {testimonial.author_name}
                  </p>
                  <p className="mt-1 text-[0.68rem] text-white/40">
                    {testimonial.company} · {testimonial.city}
                  </p>
                  {testimonial.is_sample && (
                    <p className="mt-3 inline-flex bg-amber-400/10 px-2 py-1 text-[0.55rem] font-bold uppercase tracking-[0.12em] text-amber-300">
                      Illustrative sample
                    </p>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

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
              are the things people ask most often before dispatch gets
              involved.
            </p>
            <Link
              href="/faq"
              className="mt-7 inline-flex items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-navy transition hover:text-orange"
            >
              Read the full FAQ
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <FaqAccordion items={homeFaqs} />
        </div>
      </section>

      <CtaBand settings={settings} />
    </>
  );
}
