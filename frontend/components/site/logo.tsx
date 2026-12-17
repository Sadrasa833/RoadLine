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
      aria-label="SAM Services Group home"
      className={cn("group inline-flex items-center gap-3", className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex h-11 shrink-0 items-center justify-center border-l-4 px-2.5 font-display text-xl font-bold leading-none tracking-[0.04em]",
          inverted
            ? "border-blue-soft bg-white/5 text-white"
            : "border-blue bg-blue-tint text-navy",
        )}
      >
        SAM
      </span>
      <span className="flex flex-col">
        <span
          className={cn(
            "font-display text-[1.35rem] font-bold uppercase leading-none tracking-[0.04em]",
            inverted ? "text-white" : "text-navy",
          )}
        >
          Services Group
        </span>
        <span
          className={cn(
            "mt-1 text-[0.5rem] font-semibold uppercase tracking-[0.16em]",
            inverted ? "text-white/55" : "text-muted",
          )}
        >
          Roadside &middot; Towing &middot; Transportation
        </span>
      </span>
    </Link>
  );
}
