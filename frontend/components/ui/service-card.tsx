import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { SERVICE_CATEGORY_LABELS } from "@/lib/content";
import type { ServiceSummary } from "@/lib/types";

import { ServiceIcon } from "./service-icon";

type ServiceCardItem = Pick<
  ServiceSummary,
  "slug" | "title" | "summary" | "icon" | "hero_image"
> & {
  category?: string;
};

export function ServiceCard({
  service,
  priority = false,
}: {
  service: ServiceCardItem;
  priority?: boolean;
}) {
  return (
    <Link
      href={`/services/${service.slug}`}
      className="group card-lift relative flex flex-col overflow-hidden border border-line bg-white"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-200">
        {service.hero_image ? (
          <Image
            src={service.hero_image}
            alt={service.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition duration-700 group-hover:scale-[1.045]"
          />
        ) : (
          <div className="grid h-full place-items-center bg-navy">
            <ServiceIcon
              name={service.icon}
              className="h-12 w-12 text-white/25"
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-transparent" />
        {service.category && (
          <span className="absolute left-4 top-4 bg-white/95 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.14em] text-navy backdrop-blur">
            {SERVICE_CATEGORY_LABELS[service.category] || service.category}
          </span>
        )}
        <span className="absolute bottom-4 left-4 grid h-10 w-10 place-items-center bg-blue text-white">
          <ServiceIcon name={service.icon} className="h-5 w-5" />
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-display text-[1.65rem] font-bold uppercase leading-tight tracking-tight text-navy">
            {service.title}
          </h3>
          <ArrowUpRight className="mt-1 h-5 w-5 shrink-0 text-slate-300 transition group-hover:text-blue" />
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          {service.summary}
        </p>
        <span className="mt-5 inline-flex items-center gap-2 border-t border-line pt-4 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-blue">
          View service
          <span className="h-px w-5 bg-blue transition-all group-hover:w-8" />
        </span>
      </div>
    </Link>
  );
}
