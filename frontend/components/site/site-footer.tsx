import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";

import { FALLBACK_SERVICES } from "@/lib/fallback";
import type { CompanySettings } from "@/lib/types";

import { Logo } from "./logo";

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

export function SiteFooter({ settings }: { settings: CompanySettings }) {
  const year = new Date().getFullYear();
  const footerServices = FALLBACK_SERVICES.filter((service) =>
    [
      "light-duty-towing",
      "heavy-duty-towing",
      "flatbed-towing",
      "roadside-assistance",
      "vehicle-recovery",
      "equipment-transportation",
    ].includes(service.slug),
  );

  return (
    <footer className="bg-ink text-white">
      <div className="hazard-line" />
      <div className="container-shell grid gap-12 py-16 lg:grid-cols-[1.35fr_0.8fr_0.65fr_1fr] lg:py-20">
        <div>
          <Logo inverted />
          <p className="mt-6 max-w-sm text-sm leading-7 text-white/55">
            {settings.tagline} One coordinated intake for towing, recovery,
            roadside support, and specialized transport.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/request" className="btn btn-primary clip-corner">
              Request service
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <a
              href={telHref(settings.primary_phone)}
              className="btn btn-outline"
            >
              <Phone className="h-4 w-4" />
              Call dispatch
            </a>
          </div>
          <p className="mt-7 inline-flex items-start gap-2 border border-white/10 bg-white/[0.035] p-3 text-[0.68rem] leading-5 text-white/40">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
            {settings.demo_notice}
          </p>
        </div>

        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.2em] text-orange">
            Services
          </p>
          <ul className="mt-5 space-y-3 text-sm">
            {footerServices.map((service) => (
              <li key={service.slug}>
                <Link
                  href={`/services/${service.slug}`}
                  className="text-white/60 transition hover:text-white"
                >
                  {service.title}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/services"
                className="inline-flex items-center gap-1 font-semibold text-white transition hover:text-orange"
              >
                All services
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.2em] text-orange">
            Company
          </p>
          <ul className="mt-5 space-y-3 text-sm">
            {[
              { href: "/about", label: "About" },
              { href: "/fleet", label: "Fleet" },
              { href: "/service-areas", label: "Service areas" },
              { href: "/faq", label: "FAQ" },
              { href: "/track", label: "Track request" },
              { href: "/contact", label: "Contact" },
              { href: "/admin/login", label: "Staff portal" },
            ].map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-white/60 transition hover:text-white"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.2em] text-orange">
            Dispatch
          </p>
          <ul className="mt-5 space-y-4 text-sm">
            <li>
              <a
                href={telHref(settings.primary_phone)}
                className="group flex items-start gap-3"
              >
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
                <span>
                  <span className="block text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                    Primary
                  </span>
                  <span className="mt-0.5 block font-semibold text-white group-hover:text-orange">
                    {settings.primary_phone}
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a
                href={`mailto:${settings.email}`}
                className="group flex items-start gap-3"
              >
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
                <span>
                  <span className="block text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                    Email
                  </span>
                  <span className="mt-0.5 block break-all text-white/75 group-hover:text-white">
                    {settings.email}
                  </span>
                </span>
              </a>
            </li>
            <li className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
              <span>
                <span className="block text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                  Service region
                </span>
                <span className="mt-0.5 block text-white/75">
                  {settings.service_region}
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
              <span>
                <span className="block text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                  Dispatch intake
                </span>
                <span className="mt-0.5 block text-white/75">
                  {settings.hours.monday || "Contact dispatch for hours"}
                </span>
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-shell flex flex-col gap-4 py-6 text-[0.7rem] text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {settings.company_name}. Demonstration content only.
          </p>
          <div className="flex flex-wrap gap-5">
            <Link
              href="/privacy-policy"
              className="transition hover:text-white"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-and-conditions"
              className="transition hover:text-white"
            >
              Terms &amp; Conditions
            </Link>
            <Link href="/sitemap.xml" className="transition hover:text-white">
              Sitemap
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
