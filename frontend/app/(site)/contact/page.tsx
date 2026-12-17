import Link from "next/link";
import {
  ArrowRight,
  Clock3,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
} from "lucide-react";

import { ContactForm } from "@/components/forms/contact-form";
import { PageHero } from "@/components/ui/page-hero";
import { getSettings } from "@/lib/server-api";

export const metadata = {
  title: "Contact",
  description:
    "Contact SAM Services Group at 647-581-0088 or 642 Sheppard Ave East, Toronto, ON M2K 1B9 about a roadside assistance, towing, or transportation request.",
};

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

function mapHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

type ContactCard = {
  icon: typeof Phone;
  label: string;
  value: string;
  note: string;
  href?: string;
  external?: boolean;
};

export default async function ContactPage() {
  const settings = await getSettings();
  const phone = settings.primary_phone || "647-581-0088";
  const address =
    settings.full_address ||
    [
      settings.street_address,
      [settings.city, settings.region].filter(Boolean).join(", "),
      settings.postal_code,
    ]
      .filter(Boolean)
      .join(", ") ||
    "642 Sheppard Ave East, Toronto, ON M2K 1B9";
  const email = settings.email.trim();
  const hourEntries = Object.entries(settings.hours || {}).filter(
    ([, value]) => value && value.trim(),
  );

  const contactCards: ContactCard[] = [
    {
      icon: Phone,
      label: "Call dispatch",
      value: phone,
      href: telHref(phone),
      note: "Best for active or time-sensitive situations.",
    },
    {
      icon: MapPin,
      label: "Address",
      value: address,
      href: mapHref(address),
      external: true,
      note: "Open in Google Maps.",
    },
    {
      icon: MapPin,
      label: "Service region",
      value: settings.service_region || "Toronto, Ontario",
      note: "Availability is confirmed for each request.",
    },
    email
      ? {
          icon: Mail,
          label: "Email",
          value: email,
          href: `mailto:${email}`,
          note: "Include the service, location, and timing.",
        }
      : {
          icon: MessageSquare,
          label: "Online request",
          value: "Start a request",
          href: "/request",
          note: "Reviewed by dispatch before confirmation.",
        },
  ];

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title={
          <>
            Reach the people
            <br />
            <span className="text-blue">who plan the job.</span>
          </>
        }
        description="Use the form for questions and non-emergency coordination. For an active roadside issue, call the dispatch line so the situation can be reviewed directly."
        image="/images/service-roadside.jpg"
        imageAlt="Roadside assistance for a vehicle at the side of the road"
        crumbs={[{ href: "/contact", label: "Contact" }]}
      >
        <div className="flex flex-wrap gap-3">
          <a href={telHref(phone)} className="btn btn-primary clip-corner">
            <Phone className="h-4 w-4" />
            {phone}
          </a>
          <Link href="/request" className="btn btn-outline">
            Request service online
          </Link>
        </div>
      </PageHero>

      <section className="border-b border-line bg-white">
        <div className="container-shell grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          {contactCards.map((card) => (
            <div key={card.label} className="px-0 py-6 sm:px-5 lg:py-7">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center bg-mist text-blue">
                  <card.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                    {card.label}
                  </p>
                  {card.href ? (
                    card.external ? (
                      <a
                        href={card.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 block break-words text-sm font-semibold text-navy hover:text-blue"
                      >
                        {card.value}
                      </a>
                    ) : card.href.startsWith("/") ? (
                      <Link
                        href={card.href}
                        className="mt-1 block break-words text-sm font-semibold text-navy hover:text-blue"
                      >
                        {card.value}
                      </Link>
                    ) : (
                      <a
                        href={card.href}
                        className="mt-1 block break-all text-sm font-semibold text-navy hover:text-blue"
                      >
                        {card.value}
                      </a>
                    )
                  ) : (
                    <p className="mt-1 break-words text-sm font-semibold text-navy">
                      {card.value}
                    </p>
                  )}
                  <p className="mt-1 text-[0.66rem] leading-5 text-slate-400">
                    {card.note}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container-shell grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <div>
            <span className="eyebrow">Send a message</span>
            <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
              Tell us what you need.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-600">
              For questions, coverage checks, commercial coordination, or
              general enquiries. Please do not use this form for an active
              emergency.
            </p>
            <div className="mt-8 border border-line bg-white p-6 sm:p-8">
              <ContactForm />
            </div>
          </div>

          <aside className="space-y-4">
            <div className="relative overflow-hidden bg-navy p-6 text-white">
              <div className="absolute inset-0 blueprint-grid opacity-40" />
              <div className="relative">
                <MessageSquare className="h-7 w-7 text-blue-soft" />
                <h3 className="mt-4 font-display text-2xl font-bold uppercase">
                  Before you write
                </h3>
                <ul className="mt-4 space-y-3">
                  {[
                    "Service needed and vehicle, item, or equipment details",
                    "Pickup location, including access notes",
                    "Destination, if known or relevant",
                    "Preferred timing and flexibility",
                    "The best number to reach you",
                  ].map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-[0.75rem] leading-5 text-white/55"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 bg-blue-soft" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/request"
                  className="btn btn-primary mt-6 w-full clip-corner"
                >
                  Use the service request form
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {hourEntries.length > 0 && (
              <div className="border border-line bg-white p-6">
                <p className="flex items-center gap-2 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
                  <Clock3 className="h-4 w-4 text-blue" />
                  Hours
                </p>
                <dl className="mt-4 space-y-2 text-[0.75rem]">
                  {hourEntries.map(([day, value]) => (
                    <div key={day} className="flex justify-between gap-4">
                      <dt className="capitalize text-slate-500">{day}</dt>
                      <dd className="text-right font-medium text-navy">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="border border-line bg-mist p-6">
              <ShieldCheck className="h-5 w-5 text-blue" />
              <h3 className="mt-3 font-display text-xl font-bold uppercase text-navy">
                Privacy
              </h3>
              <p className="mt-2 text-[0.75rem] leading-6 text-slate-500">
                Information submitted through this site is used to review and
                coordinate your enquiry. Read the{" "}
                <Link
                  href="/privacy-policy"
                  className="font-semibold text-navy underline decoration-slate-300 underline-offset-2 hover:text-blue"
                >
                  Privacy Policy
                </Link>{" "}
                for how information is handled.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
