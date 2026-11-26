"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { FaqAccordion } from "@/components/ui/faq-accordion";
import type { Faq } from "@/lib/types";
import { cn } from "@/lib/utils";

export function FaqExplorer({ faqs }: { faqs: Faq[] }) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "general" | "service">("all");
  const normalized = query.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      faqs.filter((faq) => {
        const inScope =
          scope === "all" ||
          (scope === "general" && !faq.service_slug) ||
          (scope === "service" && Boolean(faq.service_slug));
        const matches =
          !normalized ||
          faq.question.toLowerCase().includes(normalized) ||
          faq.answer.toLowerCase().includes(normalized);
        return inScope && matches;
      }),
    [faqs, normalized, scope],
  );

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[
            { value: "all", label: "All questions" },
            { value: "general", label: "General" },
            { value: "service", label: "Service-specific" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setScope(item.value as typeof scope)}
              className={cn(
                "px-4 py-2 text-[0.66rem] font-bold uppercase tracking-[0.08em] transition",
                scope === item.value
                  ? "bg-navy text-white"
                  : "border border-line text-slate-500 hover:text-navy",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            type="search"
            placeholder="Search questions"
            aria-label="Search frequently asked questions"
            className="field-input min-h-11 pl-10 text-sm"
          />
        </div>
      </div>

      <div className="mt-2 text-[0.68rem] font-medium uppercase tracking-[0.08em] text-slate-400">
        {filtered.length} {filtered.length === 1 ? "question" : "questions"}
      </div>

      <div className="mt-3">
        {filtered.length > 0 ? (
          <FaqAccordion
            items={filtered.map((faq) => ({
              id: faq.id,
              question: faq.question,
              answer: faq.answer,
            }))}
            defaultOpen={-1}
          />
        ) : (
          <div className="border border-line p-10 text-center">
            <p className="text-sm font-semibold text-navy">
              No questions match that search.
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Try a broader term or contact dispatch with your question.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
