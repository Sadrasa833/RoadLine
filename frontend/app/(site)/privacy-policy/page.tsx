import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LegalDocument } from "@/components/legal/legal-document";
import { getPage } from "@/lib/server-api";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("privacy-policy");
  return {
    title: page?.seo_title || page?.title || "Privacy Policy",
    description:
      page?.seo_description ||
      "How service request and contact information is collected, used, and protected.",
    alternates: { canonical: "/privacy-policy" },
  };
}

export default async function PrivacyPolicyPage() {
  const page = await getPage("privacy-policy");
  if (!page) notFound();
  return <LegalDocument page={page} image="/images/about-crew.jpg" />;
}
