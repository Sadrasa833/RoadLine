import Link from "next/link";
import {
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
  title: "Contact Dispatch",
  description:
    "Contact the dispatch team about a towing or transport request, coverage question, or active roadside situation.",
};

export default async function ContactPage() {
  const settings = await getSettings();

  const contactCards = [
    {
      icon: Phone,
      label: "Call dispatch",
      value: settings.primary_phone,
      href: `tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`,
      note: "Best for active or time-sensitive situations.",
    },
    {
      icon: Mail,
      label: "Email",
      value: settings.email,
      href: `mailto:${settings.email}`,
      note: "Include the vehicle, location, and timing.",
    },
    {
      icon: MapPin,
      label: "Service region",
      value: settings.service_region,
      note: "Availability is confirmed for each request.",
    },
    {
      icon: Clock3,
      label: "Dispatch intake",
      value: settings.hours.monday || "Contact dispatch for hours",
      note: settings.hours.note || "Hours may vary by region.",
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
            <span className="text-orange">who plan the job.</span>
          </>
        }
        description="Use the form for questions and non-emergency coordination. For an active roadside issue, call the dispatch line so the situation can be triaged in real time."
        image="/images/service-recovery.jpg"
        imageAlt="Vehicle recovery operation"
        crumbs={[{ href: "/contact", label: "Contact" }]}
      >
        <div className="flex flex-wrap gap-3">
          <a
            href={`tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`}
            className="btn btn-primary clip-corner"
          >
            <Phone className="h-4 w-4" />
            {settings.primary_phone}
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
                <span className="grid h-9 w-9 shrink-0 place-items-center bg-mist text-orange">
                  <card.icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                    {card.label}
                  </p>
                  {card.href ? (
                    <a
                      href={card.href}
                      className="mt-1 block break-all text-sm font-semibold text-navy hover:text-orange"
                    >
                      {card.value}
                    </a>
                  ) : (
                    <p className="mt-1 text-sm font-semibold text-navy">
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
              For quotes, coverage questions, commercial coordination, or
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
                <MessageSquare className="h-7 w-7 text-orange" />
                <h3 className="mt-4 font-display text-2xl font-bold uppercase">
                  Before you write
                </h3>
                <ul className="mt-4 space-y-3">
                  {[
                    "Vehicle type, make, and model",
                    "Pickup location, including access notes",
                    "Destination, if known",
                    "Preferred timing and flexibility",
                    "The best number to reach you",
                  ].map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-[0.75rem] leading-5 text-white/55"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 bg-orange" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/request"
                  className="btn btn-primary mt-6 w-full clip-corner"
                >
                  Use the service request form
                </Link>
              </div>
            </div>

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
                  className="font-semibold text-navy underline decoration-slate-300 underline-offset-2 hover:text-orange"
                >
                  Privacy Policy
                </Link>{" "}
                for the sample terms.
              </p>
            </div>

            <div className="border border-amber-200 bg-amber-50 p-5 text-[0.7rem] leading-5 text-amber-800">
              Contact details and hours shown here are demonstration content.
              Replace them with verified operational information before launch.
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
