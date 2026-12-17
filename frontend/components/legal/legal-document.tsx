import Link from "next/link";
import { ArrowRight, FileText, ShieldCheck } from "lucide-react";

import { PageHero } from "@/components/ui/page-hero";
import type { WebsitePage } from "@/lib/types";
import { formatDate } from "@/lib/utils";

function DocumentBody({ body }: { body: string }) {
  const blocks = body.split(/\n\s*\n/).filter(Boolean);
  return (
    <div className="prose-copy">
      {blocks.map((block, index) => {
        const trimmed = block.trim();
        if (trimmed.startsWith("## ")) {
          return <h2 key={index}>{trimmed.replace(/^##\s+/, "")}</h2>;
        }
        return <p key={index}>{trimmed}</p>;
      })}
    </div>
  );
}

export function LegalDocument({
  page,
  image,
}: {
  page: WebsitePage;
  image: string;
}) {
  return (
    <>
      <PageHero
        eyebrow="Legal & privacy"
        title={page.title}
        description={page.subtitle}
        image={image}
        imageAlt="SAM Services Group legal document"
        compact
        crumbs={[{ href: `/${page.slug}`, label: page.title }]}
      />

      <section className="py-12 lg:py-20">
        <div className="container-shell grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
          <article className="border border-line bg-white p-6 sm:p-10">
            <div className="mb-8 flex flex-wrap items-center gap-3 border-b border-line pb-5">
              <span className="grid h-9 w-9 place-items-center bg-mist text-blue">
                <FileText className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[0.6rem] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Document
                </p>
                <p className="text-sm font-semibold text-navy">
                  {page.title}
                  {page.last_reviewed_at
                    ? ` · reviewed ${formatDate(page.last_reviewed_at)}`
                    : ""}
                </p>
              </div>
            </div>
            <DocumentBody body={page.body} />
          </article>

          <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            <div className="border border-amber-200 bg-amber-50 p-5">
              <ShieldCheck className="h-5 w-5 text-amber-600" />
              <p className="mt-3 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-amber-800">
                Sample legal document
              </p>
              <p className="mt-2 text-[0.72rem] leading-6 text-amber-800">
                This content is a development placeholder. It must be reviewed
                and approved by qualified legal counsel, with verified company
                details, before launch.
              </p>
            </div>

            <div className="border border-line bg-mist p-5">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.1em] text-navy">
                Questions?
              </p>
              <p className="mt-2 text-[0.74rem] leading-6 text-slate-500">
                Contact dispatch if you have a question about how request
                information is handled.
              </p>
              <Link
                href="/contact"
                className="mt-3 inline-flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.08em] text-navy transition hover:text-blue"
              >
                Contact page
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="border border-line bg-white p-5">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.1em] text-navy">
                Other document
              </p>
              <Link
                href={
                  page.slug === "privacy-policy"
                    ? "/terms-and-conditions"
                    : "/privacy-policy"
                }
                className="mt-2 inline-flex items-center gap-1.5 text-[0.74rem] font-medium text-slate-500 transition hover:text-blue"
              >
                {page.slug === "privacy-policy"
                  ? "Terms & Conditions"
                  : "Privacy Policy"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
