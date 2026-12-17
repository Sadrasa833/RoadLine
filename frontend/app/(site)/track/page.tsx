import Link from "next/link";
import { ArrowRight, Phone, ShieldCheck } from "lucide-react";

import { TrackRequest } from "@/components/forms/track-request";
import { PageHero } from "@/components/ui/page-hero";
import { getSettings } from "@/lib/server-api";

export const metadata = {
  title: "Track a Service Request",
  description:
    "Look up the status of an existing SAM Services Group roadside assistance, towing, or transportation request using the reference number provided at submission.",
};

type PageProps = {
  searchParams: Promise<{ reference?: string }>;
};

export default async function TrackPage({ searchParams }: PageProps) {
  const [settings, query] = await Promise.all([getSettings(), searchParams]);

  return (
    <>
      <PageHero
        eyebrow="Request tracking"
        title={
          <>
            Know where
            <br />
            <span className="text-blue">things stand.</span>
          </>
        }
        description="Use the reference number from your submitted request plus the phone number or email on the request to view its current status. Contact details are masked on this public page."
        image="/images/service-accident.jpg"
        imageAlt="Roadside assistance vehicle at the side of the road"
        compact
        crumbs={[{ href: "/track", label: "Track request" }]}
      />

      <section className="py-12 lg:py-20">
        <div className="container-shell grid gap-8 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-start lg:gap-10">
          <TrackRequest
            initialReference={query.reference || ""}
            phone={settings.primary_phone}
          />

          <aside className="space-y-4 lg:sticky lg:top-28">
            <div className="bg-navy p-6 text-white">
              <ShieldCheck className="h-6 w-6 text-blue-soft" />
              <h2 className="mt-4 font-display text-2xl font-bold uppercase">
                A status is not a dispatch promise.
              </h2>
              <p className="mt-3 text-[0.78rem] leading-6 text-white/50">
                The page shows the latest recorded workflow status. If
                conditions change, dispatch may need to contact you before
                updating the request.
              </p>
              <a
                href={`tel:${settings.primary_phone.replace(/[^\d+]/g, "")}`}
                className="btn btn-primary mt-5 w-full clip-corner"
              >
                <Phone className="h-4 w-4" />
                {settings.primary_phone}
              </a>
            </div>

            <div className="border border-line bg-mist p-6">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-navy">
                Don&apos;t have a reference?
              </p>
              <p className="mt-2 text-[0.75rem] leading-6 text-slate-500">
                Check the confirmation screen or message provided at submission.
                If you still cannot find it, call dispatch.
              </p>
              <Link
                href="/request"
                className="mt-4 inline-flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.08em] text-navy transition hover:text-blue"
              >
                Start a new request
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
