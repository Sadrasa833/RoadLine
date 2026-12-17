import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FileText,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";

import { FaqAccordion } from "@/components/ui/faq-accordion";
import { CtaBand } from "@/components/ui/cta-band";
import { PageHero } from "@/components/ui/page-hero";
import { ServiceCard } from "@/components/ui/service-card";
import { getCatalogService } from "@/lib/catalog";
import { SERVICE_CATEGORY_LABELS } from "@/lib/content";
import { getService, getSettings } from "@/lib/server-api";
import { cn, paragraphs, siteUrl } from "@/lib/utils";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = await getService(slug);
  if (!service) {
    return { title: "Service not found" };
  }
  const title = service.title;
  const description = service.seo_description || service.summary;
  return {
    title,
    description,
    alternates: { canonical: `/services/${service.slug}` },
    openGraph: {
      title: `${title} | SAM Services Group`,
      description,
      images: service.hero_image ? [service.hero_image] : undefined,
    },
  };
}

export default async function ServiceDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const [service, settings] = await Promise.all([
    getService(slug),
    getSettings(),
  ]);

  if (!service) notFound();

  const description = paragraphs(service.description);
  const image = service.hero_image || "/images/hero-tow-truck.jpg";
  const phoneHref = `tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`;
  const spec = getCatalogService(service.slug);
  const detailLabels = spec
    ? Object.values(spec.detail_fields).map((definition) => definition.label)
    : [];
  const helpfulDetails = [
    ...(spec?.requires_vehicle_type
      ? ["Vehicle type (and make, model, or condition if known)"]
      : []),
    ...detailLabels.slice(0, 4),
    "Exact pickup location and access notes",
    ...(spec?.requires_destination ? ["Destination details, if known"] : []),
    "A phone number where you can be reached",
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: settings.company_name,
    description: service.summary,
    telephone: settings.primary_phone,
    url: siteUrl(),
    address: {
      "@type": "PostalAddress",
      streetAddress: settings.street_address,
      addressLocality: settings.city,
      addressRegion: settings.region,
      postalCode: settings.postal_code,
      addressCountry: "CA",
    },
    areaServed: settings.service_region
      ? {
          "@type": "AdministrativeArea",
          name: settings.service_region,
        }
      : undefined,
    makesOffer: {
      "@type": "Offer",
      itemOffered: {
        "@type": "Service",
        name: service.title,
        description: service.summary,
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        eyebrow={`${SERVICE_CATEGORY_LABELS[service.category] || "Service"} · Dispatch reviewed`}
        title={service.title}
        description={service.summary}
        image={image}
        imageAlt={`${service.title} service`}
        crumbs={[
          { href: "/services", label: "Services" },
          { href: `/services/${service.slug}`, label: service.title },
        ]}
      >
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/request?service=${service.slug}`}
            className="btn btn-primary clip-corner"
          >
            Request this service
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a href={phoneHref} className="btn btn-outline">
            <Phone className="h-4 w-4" />
            {settings.primary_phone}
          </a>
        </div>
      </PageHero>

      <div className="border-b border-line bg-white">
        <div className="container-shell flex flex-wrap items-center justify-between gap-4 py-4 text-[0.65rem] font-medium uppercase tracking-[0.1em] text-slate-400">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue" />
            Intake reviewed by a person
          </span>
          <span className="inline-flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-blue" />
            Online request · not an automatic booking
          </span>
          <Link
            href="/track"
            className="inline-flex items-center gap-1.5 text-navy transition hover:text-blue"
          >
            Already requested? Track it
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <section className="py-16 lg:py-24">
        <div className="container-shell grid gap-12 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-16">
          <div>
            <span className="eyebrow">The service</span>
            <h2 className="display-title mt-4 max-w-2xl text-4xl text-navy sm:text-5xl">
              Planned around the details.
            </h2>
            <div className="mt-8 max-w-3xl space-y-5">
              {description.map((paragraph, index) => (
                <p
                  key={index}
                  className="text-[0.96rem] leading-8 text-slate-600 first:text-lg first:leading-8 first:text-slate-700"
                >
                  {paragraph}
                </p>
              ))}
            </div>

            {service.benefits.length > 0 && (
              <div className="mt-12">
                <div className="flex items-center gap-3">
                  <span className="h-px w-8 bg-blue" />
                  <h3 className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-navy">
                    What this approach protects
                  </h3>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {service.benefits.map((benefit) => (
                    <div
                      key={benefit}
                      className="flex items-start gap-3 border border-line bg-mist/50 p-4"
                    >
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center bg-white">
                        <Check className="h-3 w-3 text-blue" />
                      </span>
                      <span className="text-[0.83rem] leading-6 text-slate-600">
                        {benefit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {service.process_steps.length > 0 && (
              <div className="mt-14">
                <span className="eyebrow">How it moves forward</span>
                <h3 className="display-title mt-3 text-3xl text-navy sm:text-4xl">
                  The dispatch sequence.
                </h3>
                <div className="mt-8 grid gap-0 border-l border-line">
                  {service.process_steps.map((step, index) => (
                    <div
                      key={`${step.title}-${index}`}
                      className="relative border-b border-line pb-7 pl-8 last:border-0 last:pb-0 [&:not(:first-child)]:pt-7"
                    >
                      <span
                        className={cn(
                          "absolute -left-[17px] grid h-8 w-8 place-items-center rounded-full border border-line bg-white font-display text-xs font-bold text-blue",
                          index === 0 ? "top-0" : "top-7",
                        )}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h4 className="font-display text-xl font-bold uppercase tracking-wide text-navy">
                        {step.title}
                      </h4>
                      <p className="mt-2 max-w-xl text-[0.84rem] leading-6 text-slate-500">
                        {step.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {service.faqs.length > 0 && (
              <div className="mt-16">
                <span className="eyebrow">Service questions</span>
                <h3 className="display-title mt-3 text-3xl text-navy sm:text-4xl">
                  Before dispatch calls.
                </h3>
                <div className="mt-7">
                  <FaqAccordion items={service.faqs} defaultOpen={-1} />
                </div>
              </div>
            )}
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="relative overflow-hidden bg-navy p-6 text-white shadow-float">
              <div className="absolute right-0 top-0 h-20 w-20 stripe-accent opacity-60" />
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-blue-soft">
                Request intake
              </p>
              <h3 className="mt-3 font-display text-2xl font-bold uppercase leading-tight">
                Tell us what you are dealing with.
              </h3>
              <p className="mt-3 text-[0.8rem] leading-6 text-white/50">
                The form collects the details dispatch needs to review
                availability and the right equipment.
              </p>
              <Link
                href={`/request?service=${service.slug}`}
                className="btn btn-primary mt-6 w-full clip-corner"
              >
                Start a request
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={phoneHref}
                className="mt-3 flex items-center justify-center gap-2 border border-white/15 py-3 text-xs font-semibold text-white/75 transition hover:border-white/35 hover:text-white"
              >
                <Phone className="h-4 w-4 text-blue-soft" />
                {settings.primary_phone}
              </a>
              <div className="mt-5 flex items-start gap-2 border-t border-white/10 pt-4 text-[0.65rem] leading-5 text-white/35">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-soft" />
                Submitting this request does not charge a card or confirm
                immediate dispatch.
              </div>
            </div>

            <div className="mt-4 border border-line bg-mist p-6">
              <div className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-navy">
                <ClipboardCheck className="h-4 w-4 text-blue" />
                Helpful details
              </div>
              <ul className="mt-4 space-y-3">
                {helpfulDetails.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[0.75rem] leading-5 text-slate-500"
                  >
                    <span className="mt-1.5 h-1 w-1 shrink-0 bg-blue" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-5 border-t border-line pt-4">
                <p className="flex items-center gap-2 text-[0.62rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  <FileText className="h-3.5 w-3.5" />
                  Pricing note
                </p>
                <p className="mt-2 text-[0.75rem] leading-5 text-slate-500">
                  {service.price_note}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-3 border border-line bg-white p-5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
              <div>
                <p className="text-[0.64rem] font-bold uppercase tracking-[0.1em] text-navy">
                  Service region
                </p>
                <p className="mt-1 text-[0.76rem] leading-5 text-slate-500">
                  {settings.service_region
                    ? `${settings.service_region}. `
                    : ""}
                  Confirm availability for your specific location with
                  dispatch.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {service.related_services.length > 0 && (
        <section className="border-y border-line bg-mist py-16 lg:py-20">
          <div className="container-shell">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <span className="eyebrow">Related services</span>
                <h2 className="display-title mt-3 text-3xl text-navy sm:text-4xl">
                  Keep the response moving.
                </h2>
              </div>
              <Link
                href="/services"
                className="inline-flex items-center gap-2 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-navy transition hover:text-blue"
              >
                All services
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {service.related_services.slice(0, 3).map((related) => (
                <ServiceCard key={related.slug} service={related} />
              ))}
            </div>
          </div>
        </section>
      )}

      <CtaBand
        settings={settings}
        title={`Need ${service.title.toLowerCase()}?`}
        description="Submit the details or call dispatch. Availability, equipment, and pricing are confirmed by a person before the job is committed."
      />
    </>
  );
}
