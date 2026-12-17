import { DEFAULT_GENERAL_FAQS, getCatalogService, SERVICE_CATALOG } from "./catalog.ts";
import type {
  CompanySettings,
  Faq,
  ServiceArea,
  ServiceDetail,
  ServiceSummary,
  Testimonial,
  Vehicle,
} from "./types";

export const SAM_PHONE = "647-581-0088";
export const SAM_ADDRESS = "642 Sheppard Ave East, Toronto, ON M2K 1B9";

export const FALLBACK_SETTINGS: CompanySettings = {
  company_name: "SAM Services Group",
  legal_name: "SAM Services Group",
  tagline: "Roadside assistance, towing, and transportation.",
  description:
    "SAM Services Group provides roadside assistance, towing, and transportation services. Submit a request online and a dispatcher will follow up to confirm availability, details, and pricing.",
  hero_eyebrow: "Toronto, Ontario",
  hero_title: "Roadside help. Towing.",
  hero_highlight: "Transportation.",
  hero_subtitle:
    "Tell us what you need and where you are. A dispatcher reviews every request before confirming availability, timing, and pricing.",
  hero_image_url: "/images/hero-tow-truck.jpg",
  primary_phone: SAM_PHONE,
  emergency_phone: "",
  email: "",
  street_address: "642 Sheppard Ave East",
  city: "Toronto",
  region: "Ontario",
  postal_code: "M2K 1B9",
  full_address: SAM_ADDRESS,
  service_region: "Toronto, Ontario",
  hours: {},
  social_links: {},
  demo_notice:
    "Development sample fleet listings are illustrative and do not represent confirmed SAM Services Group equipment.",
  is_configured: true,
};

export const FALLBACK_SERVICES: ServiceSummary[] = SERVICE_CATALOG.map(
  (spec) => ({
    id: `fallback-service-${spec.sort_order}`,
    title: spec.title,
    slug: spec.slug,
    category: spec.category,
    summary: spec.summary,
    icon: spec.icon,
    hero_image: spec.hero_image_url,
    featured: spec.featured,
  }),
);

const defaultBenefits = [
  "Details reviewed by a person before equipment is committed",
  "Equipment and access matched to the actual job",
  "Clear communication from request through completion",
  "No automatic pricing or dispatch promises",
];

const defaultSteps = [
  {
    title: "Tell us what happened",
    description:
      "Share the service details, vehicle or equipment information, and pickup location.",
  },
  {
    title: "Dispatch reviews the details",
    description:
      "We check access, equipment needs, and timing before confirming the job.",
  },
  {
    title: "Confirm details by phone",
    description:
      "A dispatcher contacts you to confirm availability, timing, and pricing.",
  },
  {
    title: "Service coordinated",
    description:
      "Once confirmed, the service is arranged as agreed with you.",
  },
];

export function fallbackServiceDetail(slug: string): ServiceDetail | null {
  const spec = getCatalogService(slug);
  const service = FALLBACK_SERVICES.find((item) => item.slug === slug);
  if (!spec || !service) return null;
  const related = spec.related
    .map((relatedSlug) => FALLBACK_SERVICES.find((item) => item.slug === relatedSlug))
    .filter((item): item is ServiceSummary => Boolean(item))
    .map(({ id, title, slug: relatedSlug, summary, icon, hero_image }) => ({
      id,
      title,
      slug: relatedSlug,
      summary,
      icon,
      hero_image,
    }));
  return {
    ...service,
    description:
      `${spec.summary} Submit the details for your situation and a dispatcher will review the request before confirming availability, timing, and pricing.\n\n` +
      "Submitting an online request is an intake step. It does not lock in pricing, guarantee immediate dispatch, or confirm a booking. A dispatcher will discuss availability and terms with you directly.",
    benefits: defaultBenefits,
    process_steps: defaultSteps,
    price_note:
      "Contact SAM Services Group at 647-581-0088 to confirm availability and pricing.",
    related_services: related,
    faqs: [
      {
        id: `fallback-faq-${spec.slug}-1`,
        question: "Is the online request a confirmed booking?",
        answer:
          "No. Dispatch reviews every request before confirming availability, pricing, and scheduling.",
      },
      {
        id: `fallback-faq-${spec.slug}-2`,
        question: "What details help dispatch respond?",
        answer:
          "Provide the service-specific details requested in the form, your pickup location, destination where required, and a reachable phone number.",
      },
    ],
    seo_title: `${service.title} | SAM Services Group`,
    seo_description: service.summary,
  };
}

export const FALLBACK_VEHICLES: Vehicle[] = [
  {
    id: "fallback-vehicle-1",
    name: "Flatbed Sample Unit",
    unit_number: "DEMO-FLATBED-01",
    category: "Flatbed",
    category_slug: "flatbed",
    description:
      "Development sample record only. Not a confirmed SAM Services Group vehicle.",
    image: "/images/service-flatbed.jpg",
    capacity_kg: 3500,
    deck_length_m: "5.5",
    specs: [
      { label: "Record type", value: "Development sample" },
      { label: "Details", value: "Confirmed at booking" },
    ],
    availability: "available",
    is_featured: true,
    is_demo: true,
  },
  {
    id: "fallback-vehicle-2",
    name: "Roadside Support Sample Unit",
    unit_number: "DEMO-ROADSIDE-01",
    category: "Roadside Support",
    category_slug: "roadside-support",
    description:
      "Development sample record only. Not a confirmed SAM Services Group vehicle.",
    image: "/images/service-roadside.jpg",
    capacity_kg: null,
    deck_length_m: null,
    specs: [
      { label: "Record type", value: "Development sample" },
      { label: "Details", value: "Confirmed at booking" },
    ],
    availability: "available",
    is_featured: false,
    is_demo: true,
  },
  {
    id: "fallback-vehicle-3",
    name: "Transport Sample Unit",
    unit_number: "DEMO-TRANSPORT-01",
    category: "Transport",
    category_slug: "transport",
    description:
      "Development sample record only. Not a confirmed SAM Services Group vehicle.",
    image: "/images/service-equipment.jpg",
    capacity_kg: 5443,
    deck_length_m: "6.5",
    specs: [
      { label: "Record type", value: "Development sample" },
      { label: "Details", value: "Confirmed at booking" },
    ],
    availability: "available",
    is_featured: true,
    is_demo: true,
  },
];

// Coverage was not supplied by the business. Do not invent service areas.
export const FALLBACK_AREAS: ServiceArea[] = [];

export const FALLBACK_FAQS: Faq[] = DEFAULT_GENERAL_FAQS.map((item, index) => ({
  id: `fallback-faq-${index + 1}`,
  question: item.question,
  answer: item.answer,
  category: "general",
  service_slug: null,
  sort_order: (index + 1) * 10,
}));

// No verified testimonials or ratings were supplied.
export const FALLBACK_TESTIMONIALS: Testimonial[] = [];
