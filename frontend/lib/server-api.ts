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

const INTERNAL_API_URL = (
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000/api/v1"
).replace(/\/$/, "");

async function request<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${INTERNAL_API_URL}${path}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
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
  return data ?? FALLBACK_SETTINGS;
}

export async function getServices(): Promise<ServiceSummary[]> {
  const data = await request<Paginated<ServiceSummary>>(
    "/services/?page_size=100",
  );
  const services = results(data);
  return services.length ? services : FALLBACK_SERVICES;
}

export async function getService(slug: string): Promise<ServiceDetail | null> {
  const data = await request<ServiceDetail>(`/services/${slug}/`);
  return data ?? fallbackServiceDetail(slug);
}

export async function getFeaturedServices(): Promise<ServiceSummary[]> {
  const services = await getServices();
  return services.filter((service) => service.featured).slice(0, 6);
}

export async function getVehicles(): Promise<Vehicle[]> {
  const data = await request<Paginated<Vehicle>>("/fleet/?page_size=100");
  const vehicles = results(data);
  return vehicles.length ? vehicles : FALLBACK_VEHICLES;
}

export async function getServiceAreas(): Promise<ServiceArea[]> {
  const data = await request<Paginated<ServiceArea>>(
    "/service-areas/?page_size=100",
  );
  const areas = results(data);
  return areas.length ? areas : FALLBACK_AREAS;
}

export async function getFaqs(serviceSlug?: string): Promise<Faq[]> {
  const query = serviceSlug
    ? `?service__slug=${encodeURIComponent(serviceSlug)}&page_size=100`
    : "?page_size=100";
  const data = await request<Paginated<Faq>>(`/faqs/${query}`);
  const faqs = results(data);
  if (faqs.length) return faqs;
  return serviceSlug
    ? FALLBACK_FAQS.map((faq) => ({ ...faq, service_slug: serviceSlug }))
    : FALLBACK_FAQS;
}

export async function getTestimonials(): Promise<Testimonial[]> {
  const data = await request<Paginated<Testimonial>>(
    "/testimonials/?page_size=100",
  );
  const testimonials = results(data);
  return testimonials.length ? testimonials : FALLBACK_TESTIMONIALS;
}

export async function getPage(slug: string): Promise<WebsitePage | null> {
  return request<WebsitePage>(`/pages/${slug}/`);
}
