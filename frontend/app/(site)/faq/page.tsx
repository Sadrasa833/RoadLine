import Link from "next/link";
import { ArrowRight, HelpCircle, Phone, Search } from "lucide-react";

import { FaqExplorer } from "@/components/faq/faq-explorer";
import { CtaBand } from "@/components/ui/cta-band";
import { PageHero } from "@/components/ui/page-hero";
import { getFaqs, getServices, getSettings } from "@/lib/server-api";

export const metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers about service requests, dispatch review, pricing, equipment, coverage, and what happens after you submit a towing request.",
};

export default async function FaqPage() {
  const [faqs, services, settings] = await Promise.all([
    getFaqs(),
    getServices(),
    getSettings(),
  ]);

  return (
    <>
      <PageHero
        eyebrow="Questions & answers"
        title={
          <>
            Clarity before
            <br />
            <span className="text-orange">the call.</span>
          </>
        }
        description="How requests work, what dispatch reviews, and what the website does not promise. If your question is not here, call or send us a message."
        image="/images/service-roadside.jpg"
        imageAlt="Roadside assistance scene"
        crumbs={[{ href: "/faq", label: "FAQ" }]}
      />

      <section className="py-16 lg:py-24">
        <div className="container-shell grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16">
          <div>
            <div className="mb-8 max-w-2xl">
              <span className="eyebrow">Answer library</span>
              <h2 className="display-title mt-4 text-4xl text-navy sm:text-5xl">
                Straight answers, no runaround.
              </h2>
            </div>
            <FaqExplorer faqs={faqs} />
          </div>

          <aside className="space-y-4">
            <div className="bg-navy p-6 text-white">
              <HelpCircle className="h-7 w-7 text-orange" />
              <h3 className="mt-4 font-display text-2xl font-bold uppercase">
                Still unsure?
              </h3>
              <p className="mt-2 text-sm leading-6 text-white/50">
                Describe the vehicle and situation. Dispatch will answer based
                on the actual details, not a generic script.
              </p>
              <a
                href={`tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`}
                className="btn btn-primary mt-5 w-full clip-corner"
              >
                <Phone className="h-4 w-4" />
                {settings.primary_phone}
              </a>
              <Link
                href="/contact"
                className="mt-3 flex items-center justify-center gap-2 border border-white/15 py-3 text-xs font-semibold text-white/75 transition hover:border-white/35 hover:text-white"
              >
                Send a message
              </Link>
            </div>

            <div className="border border-line bg-mist p-6">
              <p className="flex items-center gap-2 text-[0.64rem] font-bold uppercase tracking-[0.1em] text-navy">
                <Search className="h-3.5 w-3.5 text-orange" />
                Browse by service
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {services.slice(0, 8).map((service) => (
                  <Link
                    key={service.slug}
                    href={`/services/${service.slug}`}
                    className="border border-line bg-white px-2.5 py-1.5 text-[0.65rem] font-medium text-slate-600 transition hover:border-navy hover:text-navy"
                  >
                    {service.title}
                  </Link>
                ))}
              </div>
              <Link
                href="/services"
                className="mt-5 inline-flex items-center gap-1 text-[0.66rem] font-bold uppercase tracking-[0.08em] text-navy hover:text-orange"
              >
                All services
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="border border-amber-200 bg-amber-50 p-5 text-[0.7rem] leading-5 text-amber-800">
              These FAQs are editable demonstration content. Replace them with
              answers reviewed by the operating company before launch.
            </div>
          </aside>
        </div>
      </section>

      <CtaBand settings={settings} />
    </>
  );
}
