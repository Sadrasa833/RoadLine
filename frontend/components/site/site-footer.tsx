import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";

import { CATEGORY_DEFINITIONS, SERVICE_CATALOG } from "@/lib/catalog";
import type { CompanySettings } from "@/lib/types";

import { Logo } from "./logo";

const FALLBACK_PHONE = "647-581-0088";
const FALLBACK_ADDRESS = "642 Sheppard Ave East, Toronto, ON M2K 1B9";

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

function mapHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function SiteFooter({ settings }: { settings: CompanySettings }) {
  const year = new Date().getFullYear();
  const phone = settings.primary_phone || FALLBACK_PHONE;
  const address = settings.full_address || FALLBACK_ADDRESS;
  const email = settings.email.trim();
  const hourEntries = Object.entries(settings.hours || {}).filter(
    ([, value]) => Boolean(value && String(value).trim()),
  );
  const footerServices = SERVICE_CATALOG.filter((service) =>
    [
      "fuel-delivery",
      "tire-services",
      "battery-services",
      "lockouts",
      "car-medium-duty-towing-flatbed",
      "boats-jet-skis-towing",
      "motorcycle-towing",
      "forklift",
      "box-sea-containers",
    ].includes(service.slug),
  ).slice(0, 6);

  return (
    <footer className="bg-ink text-white">
      <div className="hazard-line" />
      <div className="container-shell grid gap-12 py-16 lg:grid-cols-[1.35fr_0.85fr_0.65fr_1fr] lg:py-20">
        <div>
          <Logo inverted />
          <p className="mt-6 max-w-sm text-sm leading-7 text-white/55">
            {settings.tagline ||
              "Roadside assistance, towing, and transportation."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/request" className="btn btn-primary clip-corner">
              Request Service
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <a href={telHref(phone)} className="btn btn-outline">
              <Phone className="h-4 w-4" />
              Call {phone}
            </a>
          </div>
          {settings.demo_notice && (
            <p className="mt-7 inline-flex items-start gap-2 border border-white/10 bg-white/[0.035] p-3 text-[0.68rem] leading-5 text-white/40">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-soft" />
              {settings.demo_notice}
            </p>
          )}
        </div>

        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.2em] text-blue-soft">
            Services
          </p>
          <ul className="mt-5 space-y-3 text-sm">
            {CATEGORY_DEFINITIONS.map((category) => (
              <li key={category.key}>
                <Link
                  href={`/services?category=${category.key}`}
                  className="text-white/60 transition hover:text-white"
                >
                  {category.label}
                </Link>
              </li>
            ))}
            {footerServices.slice(0, 3).map((service) => (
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
                className="inline-flex items-center gap-1 font-semibold text-white transition hover:text-blue-soft"
              >
                All services
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.2em] text-blue-soft">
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
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.2em] text-blue-soft">
            Contact
          </p>
          <ul className="mt-5 space-y-4 text-sm">
            <li>
              <a
                href={telHref(phone)}
                className="group flex items-start gap-3"
              >
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-blue-soft" />
                <span>
                  <span className="block text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                    Phone
                  </span>
                  <span className="mt-0.5 block font-semibold text-white group-hover:text-blue-soft">
                    {phone}
                  </span>
                </span>
              </a>
            </li>
            {email && (
              <li>
                <a
                  href={`mailto:${email}`}
                  className="group flex items-start gap-3"
                >
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-soft" />
                  <span>
                    <span className="block text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                      Email
                    </span>
                    <span className="mt-0.5 block break-all text-white/75 group-hover:text-white">
                      {email}
                    </span>
                  </span>
                </a>
              </li>
            )}
            <li>
              <a
                href={mapHref(address)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-soft" />
                <span>
                  <span className="block text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                    Address
                  </span>
                  <span className="mt-0.5 block text-white/75 hover:text-white">
                    {address}
                  </span>
                </span>
              </a>
            </li>
            {hourEntries.length > 0 && (
              <li className="flex items-start gap-3">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-blue-soft" />
                <span>
                  <span className="block text-[0.62rem] uppercase tracking-[0.12em] text-white/40">
                    Hours
                  </span>
                  <span className="mt-0.5 block text-white/75">
                    {hourEntries.map(([day, value]) => (
                      <span key={day} className="block">
                        {day}: {value}
                      </span>
                    ))}
                  </span>
                </span>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-shell flex flex-col gap-4 py-6 text-[0.7rem] text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {year} {settings.company_name || "SAM Services Group"}.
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
