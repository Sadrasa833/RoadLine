import { headers } from "next/headers";

import {
  FALLBACK_AREAS,
  FALLBACK_FAQS,
  FALLBACK_SERVICES,
  FALLBACK_SETTINGS,
  FALLBACK_TESTIMONIALS,
  FALLBACK_VEHICLES,
  fallbackServiceDetail,
} from "./fallback";
import type {
  CompanySettings,
  Faq,
  Paginated,
  ServiceArea,
  ServiceDetail,
  ServiceSummary,
  Testimonial,
  Vehicle,
  WebsitePage,
} from "./types";

const configuredApiUrl =
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000/api/v1";
const INTERNAL_API_URL = (
  configuredApiUrl.startsWith("http")
    ? configuredApiUrl
    : "http://127.0.0.1:8000/api/v1"
).replace(/\/$/, "");

// Sample/fallback content is a development convenience only. Production
// builds must never silently render demonstration data when the API is down.
const DEMO_FALLBACK_ENABLED =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

const FORWARDED_PROTO_HEADERS: Record<string, string> =
  process.env.NODE_ENV === "production" ||
  (process.env.NEXT_PUBLIC_SITE_URL || "").startsWith("https://")
    ? { "X-Forwarded-Proto": "https" }
    : {};

const UNAVAILABLE_SETTINGS: CompanySettings = {
  company_name: "SAM Services Group",
  legal_name: "SAM Services Group",
  tagline: "",
  description: "",
  hero_eyebrow: "",
  hero_title: "Roadside assistance, towing, and transportation.",
  hero_highlight: "",
  hero_subtitle: "",
  hero_image_url: "/images/hero-tow-truck.jpg",
  primary_phone: "647-581-0088",
  emergency_phone: "",
  email: "",
  street_address: "642 Sheppard Ave East",
  city: "Toronto",
  region: "Ontario",
  postal_code: "M2K 1B9",
  full_address: "642 Sheppard Ave East, Toronto, ON M2K 1B9",
  service_region: "",
  hours: {},
  social_links: {},
  demo_notice: "",
  is_configured: false,
};

async function request<T>(path: string): Promise<T | null> {
  let clientIp: string | null = null;
  try {
    const incoming = await headers();
    clientIp = incoming.get("x-forwarded-for") || incoming.get("x-real-ip");
  } catch {
    // Static generation has no request scope; no client IP to forward.
  }

  try {
    const response = await fetch(`${INTERNAL_API_URL}${path}`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...FORWARDED_PROTO_HEADERS,
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function results<T>(value: Paginated<T> | T[] | null): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : value.results;
}

export async function getSettings(): Promise<CompanySettings> {
  const data = await request<CompanySettings>("/site/");
  if (data) return data;
  return DEMO_FALLBACK_ENABLED ? FALLBACK_SETTINGS : UNAVAILABLE_SETTINGS;
}

export async function getServices(): Promise<ServiceSummary[]> {
  const data = await request<Paginated<ServiceSummary>>(
    "/services/?page_size=100",
  );
  const services = results(data);
  if (services.length) return services;
  return DEMO_FALLBACK_ENABLED ? FALLBACK_SERVICES : [];
}

export async function getService(slug: string): Promise<ServiceDetail | null> {
  const data = await request<ServiceDetail>(`/services/${slug}/`);
  if (data) return data;
  return DEMO_FALLBACK_ENABLED ? fallbackServiceDetail(slug) : null;
}

export async function getFeaturedServices(): Promise<ServiceSummary[]> {
  const services = await getServices();
  return services.filter((service) => service.featured);
}

export async function getVehicles(): Promise<Vehicle[]> {
  const data = await request<Paginated<Vehicle>>("/fleet/?page_size=100");
  const vehicles = results(data);
  if (vehicles.length) return vehicles;
  return DEMO_FALLBACK_ENABLED ? FALLBACK_VEHICLES : [];
}

export async function getServiceAreas(): Promise<ServiceArea[]> {
  const data = await request<Paginated<ServiceArea>>(
    "/service-areas/?page_size=100",
  );
  const areas = results(data);
  if (areas.length) return areas;
  return DEMO_FALLBACK_ENABLED ? FALLBACK_AREAS : [];
}

export async function getFaqs(serviceSlug?: string): Promise<Faq[]> {
  const query = serviceSlug
    ? `?service__slug=${encodeURIComponent(serviceSlug)}&page_size=100`
    : "?page_size=100";
  const data = await request<Paginated<Faq>>(`/faqs/${query}`);
  const faqs = results(data);
  if (faqs.length) return faqs;
  if (!DEMO_FALLBACK_ENABLED) return [];
  if (serviceSlug) {
    const service = await request<ServiceDetail>(`/services/${serviceSlug}/`);
    if (service?.faqs?.length) {
      return service.faqs.map((faq, index) => ({
        id: faq.id,
        question: faq.question,
        answer: faq.answer,
        category: "service",
        service_slug: serviceSlug,
        sort_order: (index + 1) * 10,
      }));
    }
    return [];
  }
  return FALLBACK_FAQS;
}

export async function getTestimonials(): Promise<Testimonial[]> {
  const data = await request<Paginated<Testimonial>>(
    "/testimonials/?page_size=100",
  );
  const testimonials = results(data);
  if (testimonials.length) return testimonials;
  return DEMO_FALLBACK_ENABLED ? FALLBACK_TESTIMONIALS : [];
}

export async function getPage(slug: string): Promise<WebsitePage | null> {
  return request<WebsitePage>(`/pages/${slug}/`);
}
