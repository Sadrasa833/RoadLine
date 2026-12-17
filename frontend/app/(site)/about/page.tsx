import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  Handshake,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  Truck,
} from "lucide-react";

import { CtaBand } from "@/components/ui/cta-band";
import { PageHero } from "@/components/ui/page-hero";
import { getSettings } from "@/lib/server-api";

export const metadata = {
  title: "About",
  description:
    "SAM Services Group provides roadside assistance, towing, and transportation in Toronto, Ontario. Call 647-581-0088 or submit a service request online.",
};

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

function mapHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export default async function AboutPage() {
  const settings = await getSettings();
  const phone = settings.primary_phone || "647-581-0088";
  const address =
    settings.full_address ||
    "642 Sheppard Ave East, Toronto, ON M2K 1B9";

  return (
    <>
      <PageHero
        eyebrow="About SAM Services Group"
        title={
          <>
            Roadside help.
            <br />
            <span className="text-blue">Towing. Transportation.</span>
          </>
        }
        description="SAM Services Group provides roadside assistance, towing, and transportation services up to 12,000 lb. Every online request is reviewed by a dispatcher before availability, timing, and pricing are confirmed."
        image="/images/about-crew.jpg"
        imageAlt="SAM Services Group roadside assistance and towing"
        crumbs={[{ href: "/about", label: "About" }]}
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/request" className="btn btn-primary clip-corner">
            Start a request
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/contact" className="btn btn-outline">
            <MessageSquare className="h-4 w-4" />
            Contact the team
          </Link>
        </div>
      </PageHero>

      <section className="py-16 lg:py-24">
        <div className="container-shell grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-20">
          <div className="lg:sticky lg:top-28">
            <span className="eyebrow">The operating idea</span>
            <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
              Ask first.
              <br />
              Then move.
            </h2>
            <div className="mt-7 aspect-[4/3] overflow-hidden border border-line bg-mist p-3">
              <div className="relative h-full overflow-hidden">
                <Image
                  src="/images/fleet-tow-unit.jpg"
                  alt="Flatbed tow truck prepared for a job"
                  fill
                  sizes="(max-width: 1024px) 100vw, 45vw"
                  className="object-cover"
                />
              </div>
            </div>
            <div className="mt-4 grid gap-3 border border-line bg-mist p-4 text-[0.75rem] leading-6 text-slate-600">
              <a
                href={telHref(phone)}
                className="flex items-start gap-3 text-navy transition hover:text-blue"
              >
                <Phone className="mt-1 h-4 w-4 shrink-0 text-blue" />
                <span className="font-semibold">{phone}</span>
              </a>
              <a
                href={mapHref(address)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 text-navy transition hover:text-blue"
              >
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-blue" />
                <span>{address}</span>
              </a>
            </div>
          </div>

          <div>
            <p className="text-xl font-medium leading-9 text-slate-700">
              A roadside problem is rarely just one thing. It involves the
              vehicle or item, the location, access, timing, and the right
              equipment at the same time.
            </p>
            <div className="mt-6 space-y-5 text-[0.95rem] leading-8 text-slate-600">
              <p>
                SAM Services Group covers three broad categories: roadside
                assistance, towing services, and transportation up to 12,000 lb.
                The request form collects the details that matter for the
                selected service, including where applicable the fuel type,
                tire or battery issue, lockout details, dimensions, weight, or
                cargo information.
              </p>
              <p>
                Every request is an invitation for dispatch to review the job.
                The website does not pretend to know availability or pricing
                before the details are in. A request is confirmed only after
                availability and terms are discussed with a person.
              </p>
              <p>
                The result is not a promise that every job is simple. It is a
                clear intake and a next step that starts with the right
                information.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {[
                {
                  icon: ClipboardCheck,
                  title: "Structured intake",
                  body: "One request captures the service-specific details, location, and contact information.",
                },
                {
                  icon: Truck,
                  title: "Service fit",
                  body: "The request is matched to one of the three service categories and the appropriate equipment.",
                },
                {
                  icon: ShieldCheck,
                  title: "Safety-led",
                  body: "Unsafe scenes, unclear access, or mismatched conditions are addressed before work continues.",
                },
                {
                  icon: Handshake,
                  title: "Human confirmation",
                  body: "A dispatcher confirms availability, pricing, and terms before a job is committed.",
                },
              ].map((value) => (
                <div key={value.title} className="border border-line bg-white p-5">
                  <value.icon className="h-5 w-5 text-blue" />
                  <h3 className="mt-4 font-display text-xl font-bold uppercase text-navy">
                    {value.title}
                  </h3>
                  <p className="mt-2 text-[0.78rem] leading-6 text-slate-500">
                    {value.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy py-16 text-white lg:py-24">
        <div className="absolute inset-0 blueprint-grid opacity-35" />
        <div className="container-shell relative z-10">
          <div className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr] lg:gap-20">
            <div>
              <span className="eyebrow">How requests are handled</span>
              <h2 className="display-title mt-4 text-4xl sm:text-5xl">
                Six working
                <br />
                principles.
              </h2>
              <p className="mt-5 max-w-sm text-sm leading-7 text-white/50">
                These principles describe how the website and request process
                are designed to work.
              </p>
            </div>
            <div className="grid gap-x-10 gap-y-0 sm:grid-cols-2">
              {[
                {
                  title: "Clarity before speed",
                  body: "A form submission is reviewed before anything is confirmed.",
                },
                {
                  title: "No mystery pricing",
                  body: "Pricing is discussed before work is confirmed. The website does not collect card details.",
                },
                {
                  title: "Access is part of the job",
                  body: "Pickup location, clearance, and site access notes help dispatch understand the situation.",
                },
                {
                  title: "Respect the scene",
                  body: "Emergency services and authorities take priority over towing or transport plans.",
                },
                {
                  title: "Say what is known",
                  body: "The website does not promise response times or availability before review.",
                },
                {
                  title: "Clear next steps",
                  body: "Dispatch contacts you with questions, availability, timing, and terms.",
                },
              ].map((item, index) => (
                <div
                  key={item.title}
                  className="border-t border-white/15 py-6"
                >
                  <div className="flex items-start gap-4">
                    <span className="font-display text-lg font-semibold text-blue">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h3 className="font-display text-xl font-bold uppercase tracking-wide">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-[0.8rem] leading-6 text-white/45">
                        {item.body}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-shell grid gap-12 lg:grid-cols-2 lg:items-center">
          <div className="relative order-2 aspect-[5/4] overflow-hidden lg:order-1">
            <Image
              src="/images/service-medium-duty.jpg"
              alt="Flatbed towing and transportation equipment"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/65 via-transparent to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6">
              <p className="font-display text-2xl font-bold uppercase text-white">
                Different equipment. One standard of care.
              </p>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <span className="eyebrow">What to expect</span>
            <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
              You should always know
              <br />
              <span className="text-blue">what happens next.</span>
            </h2>
            <div className="mt-7 space-y-4">
              {[
                "What information dispatch still needs",
                "Whether the request is being reviewed or confirmed",
                "What equipment has been assigned, if any",
                "What the pricing and terms are before work begins",
              ].map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-blue/10">
                    <Check className="h-3 w-3 text-blue" />
                  </span>
                  <span className="text-sm leading-6 text-slate-600">{item}</span>
                </div>
              ))}
            </div>
            <Link href="/request" className="btn btn-dark mt-8">
              Start with the details
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <CtaBand settings={settings} />
    </>
  );
}
