"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  MapPin,
  Menu,
  Phone,
  X,
} from "lucide-react";

import { NAV_LINKS } from "@/lib/content";
import type { CompanySettings } from "@/lib/types";
import { cn } from "@/lib/utils";

import { Logo } from "./logo";

const FALLBACK_PHONE = "647-581-0088";
const FALLBACK_ADDRESS = "642 Sheppard Ave East, Toronto, ON M2K 1B9";

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

function mapHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function SiteHeader({ settings }: { settings: CompanySettings }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const phone = settings.primary_phone || FALLBACK_PHONE;
  const address = settings.full_address || FALLBACK_ADDRESS;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      <div className="hidden bg-ink text-white lg:block">
        <div className="container-shell flex h-9 items-center justify-between gap-6 text-[0.68rem] font-medium tracking-wide">
          <div className="flex min-w-0 items-center gap-6">
            <a
              href={mapHref(address)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-w-0 items-center gap-1.5 text-white/70 transition hover:text-white"
            >
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{address}</span>
            </a>
          </div>
          <div className="flex shrink-0 items-center gap-6">
            <Link
              href="/track"
              className="text-white/70 transition hover:text-white"
            >
              Track a request
            </Link>
            <a
              href={telHref(phone)}
              className="inline-flex items-center gap-1.5 font-semibold text-blue-soft transition hover:text-white"
            >
              <Phone className="h-3 w-3" />
              {phone}
            </a>
          </div>
        </div>
      </div>

      <header
        className={cn(
          "sticky top-0 z-50 border-b border-line bg-white/95 backdrop-blur-md transition-shadow",
          scrolled && "shadow-[0_12px_35px_-25px_rgba(10,25,48,0.45)]",
        )}
      >
        <div className="container-shell flex h-[82px] items-center justify-between gap-6">
          <Logo />

          <nav className="hidden items-center gap-1 xl:flex" aria-label="Main">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative px-3 py-2 text-[0.78rem] font-semibold uppercase tracking-[0.07em] transition",
                  isActive(link.href)
                    ? "text-navy"
                    : "text-slate-500 hover:text-navy",
                )}
              >
                {link.label}
                <span
                  className={cn(
                    "absolute inset-x-3 -bottom-0.5 h-0.5 bg-blue transition-transform",
                    isActive(link.href) ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-4 md:flex">
            <a
              href={telHref(phone)}
              className="group flex items-center gap-2.5"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-blue-tint text-blue transition group-hover:bg-blue group-hover:text-white">
                <Phone className="h-4 w-4" />
              </span>
              <span className="hidden flex-col leading-tight lg:flex">
                <span className="text-[0.58rem] font-bold uppercase tracking-[0.15em] text-muted">
                  Call
                </span>
                <span className="text-sm font-bold text-navy">{phone}</span>
              </span>
            </a>
            <Link href="/request" className="btn btn-primary clip-corner">
              Request Service
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="grid h-11 w-11 place-items-center border border-line text-navy md:hidden"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div
            id="mobile-navigation"
            className="absolute inset-x-0 top-full h-[calc(100dvh-82px)] overflow-y-auto border-t border-line bg-white md:hidden"
          >
            <div className="container-shell py-6">
              <div className="mb-6 border-b border-line pb-4">
                <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-muted">
                  Call SAM Services Group
                </p>
                <a
                  href={telHref(phone)}
                  className="mt-1 flex items-center gap-2 text-xl font-bold text-navy"
                >
                  <Phone className="h-4 w-4 text-blue" />
                  {phone}
                </a>
                <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-slate-500">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue" />
                  {address}
                </p>
              </div>

              <nav className="grid" aria-label="Mobile">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center justify-between border-b border-line py-4 font-display text-2xl font-semibold uppercase tracking-wide",
                      isActive(link.href) ? "text-blue" : "text-navy",
                    )}
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight className="h-4 w-4 text-slate-300" />
                  </Link>
                ))}
                <Link
                  href="/track"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between border-b border-line py-4 font-display text-2xl font-semibold uppercase tracking-wide text-navy"
                >
                  <span>Track a request</span>
                  <ArrowUpRight className="h-4 w-4 text-blue" />
                </Link>
              </nav>

              <p className="mt-4 text-center text-xs leading-relaxed text-muted">
                Online submission is an intake request, not a confirmed booking.
              </p>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
