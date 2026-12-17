import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

export function PageHero({
  eyebrow,
  title,
  description,
  image = "/images/hero-tow-truck.jpg",
  imageAlt = "SAM Services Group",
  crumbs = [],
  compact = false,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: string;
  image?: string;
  imageAlt?: string;
  crumbs?: { href: string; label: string }[];
  compact?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "relative overflow-hidden bg-ink text-white",
        compact ? "min-h-[390px]" : "min-h-[500px]",
      )}
    >
      <Image
        src={image}
        alt={imageAlt}
        fill
        priority
        className="object-cover"
        sizes="100vw"
      />
      <div className="inner-hero-mask absolute inset-0" />
      <div className="blueprint-grid absolute inset-0 opacity-40" />
      <div className="absolute right-0 top-0 hidden h-full w-1/3 border-l border-white/10 lg:block">
        <div className="absolute left-0 top-24 h-px w-20 bg-blue" />
        <div className="absolute bottom-16 right-10 font-display text-[7rem] font-bold leading-none text-white/[0.05]">
          SAM
        </div>
      </div>

      <div
        className={cn(
          "container-shell relative z-10 flex flex-col justify-end pb-14 pt-28 sm:pt-36",
          compact ? "min-h-[390px]" : "min-h-[500px]",
        )}
      >
        <nav
          aria-label="Breadcrumb"
          className="mb-8 flex flex-wrap items-center gap-1.5 text-[0.68rem] font-medium uppercase tracking-[0.1em] text-white/45"
        >
          <Link href="/" className="transition hover:text-white">
            Home
          </Link>
          {crumbs.map((crumb) => (
            <span key={crumb.href} className="inline-flex items-center gap-1.5">
              <ChevronRight className="h-3 w-3 text-white/25" />
              <Link href={crumb.href} className="transition hover:text-white">
                {crumb.label}
              </Link>
            </span>
          ))}
        </nav>
        <span className="eyebrow animate-rise">{eyebrow}</span>
        <h1 className="display-title animate-rise delay-1 mt-4 max-w-4xl text-5xl sm:text-6xl lg:text-[5.1rem]">
          {title}
        </h1>
        <p className="animate-rise delay-2 mt-6 max-w-2xl text-base leading-7 text-white/65">
          {description}
        </p>
        {children && (
          <div className="animate-rise delay-3 mt-8">{children}</div>
        )}
      </div>
    </section>
  );
}
