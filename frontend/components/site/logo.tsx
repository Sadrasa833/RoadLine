import Link from "next/link";

import { cn } from "@/lib/utils";

export function Logo({
  className,
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <Link
      href="/"
      aria-label="Roadline Towing & Transport home"
      className={cn("group inline-flex items-center gap-3", className)}
    >
      <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden bg-navy">
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <path d="M9 48 24 15h11L20 48H9Z" fill="#F97316" />
          <path d="M33 48 48 15h11L44 48H33Z" fill="#fff" />
        </svg>
      </span>
      <span className="flex flex-col">
        <span
          className={cn(
            "font-display text-[1.6rem] font-bold uppercase leading-none tracking-[0.03em]",
            inverted ? "text-white" : "text-navy",
          )}
        >
          Roadline
        </span>
        <span
          className={cn(
            "mt-1 text-[0.52rem] font-semibold uppercase tracking-[0.24em]",
            inverted ? "text-white/55" : "text-muted",
          )}
        >
          Towing &amp; Transport
        </span>
      </span>
    </Link>
  );
}
