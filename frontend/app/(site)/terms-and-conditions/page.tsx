import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LegalDocument } from "@/components/legal/legal-document";
import { getPage } from "@/lib/server-api";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("terms-and-conditions");
  return {
    title: page?.seo_title || page?.title || "Terms and Conditions",
    description:
      page?.seo_description ||
      "Terms for using this website and submitting a service request.",
    alternates: { canonical: "/terms-and-conditions" },
  };
}

export default async function TermsPage() {
  const page = await getPage("terms-and-conditions");
  if (!page) notFound();
  return <LegalDocument page={page} image="/images/fleet-heavy.jpg" />;
}
