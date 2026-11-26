import type {
  CompanySettings,
  Faq,
  ServiceArea,
  ServiceDetail,
  ServiceSummary,
  Testimonial,
  Vehicle,
} from "./types";

export const FALLBACK_SETTINGS: CompanySettings = {
  company_name: "Roadline Towing & Transport",
  legal_name: "Roadline Towing & Transport (demonstration)",
  tagline: "Capable equipment. Careful operators. Clear communication.",
  description:
    "Demonstration towing, recovery, and transportation content for an Ontario-based operation. Replace every operational detail with verified company information before launch.",
  hero_eyebrow: "24/7 dispatch intake · Ontario, Canada",
  hero_title: "When the road stops,",
  hero_highlight: "we keep you moving.",
  hero_subtitle:
    "Light-duty towing, heavy recovery, roadside support, and specialized transport — coordinated by real people who ask the right questions before equipment is dispatched.",
  hero_image_url: "/images/hero-tow-truck.jpg",
  primary_phone: "(416) 555-0147",
  emergency_phone: "1-800-555-0199",
  email: "dispatch@roadline.example",
  city: "Toronto",
  region: "Ontario",
  service_region: "Greater Toronto Area & surrounding regions",
  hours: {
    note: "Sample schedule. Confirm real dispatch hours before launch.",
    monday: "24-hour dispatch intake",
    tuesday: "24-hour dispatch intake",
    wednesday: "24-hour dispatch intake",
    thursday: "24-hour dispatch intake",
    friday: "24-hour dispatch intake",
    saturday: "24-hour dispatch intake",
    sunday: "24-hour dispatch intake",
  },
  social_links: {},
  demo_notice:
    "Demonstration website. Contact details, coverage, fleet records, and testimonials are editable sample content, not verified company facts.",
  is_configured: false,
};

const serviceSeed: Array<
  Pick<ServiceSummary, "title" | "slug" | "summary" | "category" | "icon" | "hero_image" | "featured">
> = [
  {
    title: "Light-Duty Towing",
    slug: "light-duty-towing",
    summary:
      "Safe, damage-conscious towing for cars, SUVs, crossovers, and light trucks.",
    category: "towing",
    icon: "car-front",
    hero_image: "/images/service-light-duty.jpg",
    featured: true,
  },
  {
    title: "Medium-Duty Towing",
    slug: "medium-duty-towing",
    summary:
      "Towing and transport for cube vans, box trucks, step vans, and commercial fleets.",
    category: "towing",
    icon: "truck",
    hero_image: "/images/service-medium-duty.jpg",
    featured: true,
  },
  {
    title: "Heavy-Duty Towing",
    slug: "heavy-duty-towing",
    summary:
      "Recovery planning and heavy towing support for tractors, trailers, buses, and commercial vehicles.",
    category: "towing",
    icon: "truck",
    hero_image: "/images/service-heavy-duty.jpg",
    featured: true,
  },
  {
    title: "Roadside Assistance",
    slug: "roadside-assistance",
    summary:
      "Practical help for flat tires, dead batteries, lockouts, and unexpected roadside problems.",
    category: "roadside",
    icon: "wrench",
    hero_image: "/images/service-roadside.jpg",
    featured: true,
  },
  {
    title: "Accident Recovery",
    slug: "accident-recovery",
    summary:
      "Careful vehicle recovery after a collision, with scene safety and clear communication.",
    category: "recovery",
    icon: "triangle-alert",
    hero_image: "/images/service-accident.jpg",
    featured: false,
  },
  {
    title: "Vehicle Recovery",
    slug: "vehicle-recovery",
    summary:
      "Winching and recovery support for vehicles stuck in ditches, mud, snow, or difficult positions.",
    category: "recovery",
    icon: "anchor",
    hero_image: "/images/service-recovery.jpg",
    featured: false,
  },
  {
    title: "Flatbed Towing",
    slug: "flatbed-towing",
    summary:
      "Flatbed transport for low-clearance, all-wheel-drive, electric, damaged, and non-running vehicles.",
    category: "towing",
    icon: "truck",
    hero_image: "/images/service-flatbed.jpg",
    featured: true,
  },
  {
    title: "Motorcycle Transportation",
    slug: "motorcycle-transportation",
    summary:
      "Secure motorcycle transport with proper chocks, soft straps, and route planning.",
    category: "transport",
    icon: "bike",
    hero_image: "/images/service-motorcycle.jpg",
    featured: false,
  },
  {
    title: "RV Transportation",
    slug: "rv-transportation",
    summary:
      "Planned recreational vehicle transport based on verified dimensions, weight, and access.",
    category: "transport",
    icon: "caravan",
    hero_image: "/images/service-rv.jpg",
    featured: false,
  },
  {
    title: "Equipment Transportation",
    slug: "equipment-transportation",
    summary:
      "Secure transport for compact equipment, attachments, and job-site machinery.",
    category: "transport",
    icon: "forklift",
    hero_image: "/images/service-equipment.jpg",
    featured: false,
  },
  {
    title: "Heavy Equipment Transportation",
    slug: "heavy-equipment-transportation",
    summary:
      "Coordinated transport planning for heavy machinery, oversize loads, and complex sites.",
    category: "transport",
    icon: "construction",
    hero_image: "/images/service-heavy-equipment.jpg",
    featured: false,
  },
  {
    title: "Container Transportation",
    slug: "container-transportation",
    summary:
      "Container movement reviewed for weight, condition, lifting, and placement requirements.",
    category: "transport",
    icon: "container",
    hero_image: "/images/service-container.jpg",
    featured: false,
  },
];

export const FALLBACK_SERVICES: ServiceSummary[] = serviceSeed.map(
  (service, index) => ({
    ...service,
    id: `fallback-service-${index + 1}`,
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
      "Share the vehicle, its condition, the pickup location, and where it needs to go.",
  },
  {
    title: "Dispatch reviews the details",
    description:
      "We check access, equipment needs, and timing before confirming the job.",
  },
  {
    title: "The work is planned",
    description:
      "A suitable approach is matched to the vehicle and the conditions on site.",
  },
  {
    title: "Delivery is confirmed",
    description:
      "You receive an update when the job is complete or the vehicle reaches its destination.",
  },
];

export function fallbackServiceDetail(slug: string): ServiceDetail | null {
  const service = FALLBACK_SERVICES.find((item) => item.slug === slug);
  if (!service) return null;
  return {
    ...service,
    description: `${service.summary}\n\nEvery request starts with a conversation about the vehicle, its condition, and the environment around it. Dispatch reviews those details before equipment is committed so the response fits the job rather than a generic script.\n\nSubmitting an online request is an intake step. It does not lock in pricing, guarantee immediate dispatch, or confirm a booking. A dispatcher will discuss availability and terms with you directly.`,
    benefits: defaultBenefits,
    process_steps: defaultSteps,
    price_note: "Contact dispatch for a quote.",
    related_services: FALLBACK_SERVICES.filter(
      (item) => item.slug !== slug,
    ).slice(0, 3),
    faqs: [
      {
        id: "fallback-1",
        question: "Is the online request a confirmed booking?",
        answer:
          "No. Dispatch reviews every request before confirming availability, pricing, and scheduling.",
      },
      {
        id: "fallback-2",
        question: "What details help dispatch respond?",
        answer:
          "The vehicle type and condition, exact pickup location, destination, access notes, and a reachable phone number.",
      },
    ],
    seo_title: `${service.title} | Roadline Towing & Transport`,
    seo_description: service.summary,
  };
}

export const FALLBACK_VEHICLES: Vehicle[] = [
  {
    id: "fallback-vehicle-1",
    name: "Light-Duty Wrecker",
    unit_number: "DEMO-LIGHT-DUTY-W",
    category: "Light-Duty",
    category_slug: "light-duty",
    description:
      "A versatile wrecker configured for passenger cars, SUVs, and light pickups. The operator confirms the vehicle and pickup environment before loading.",
    image: "/images/fleet-tow-unit.jpg",
    capacity_kg: 3500,
    deck_length_m: "5.50",
    specs: [{ label: "Dispatch", value: "Details confirmed at booking" }],
    availability: "available",
    is_featured: true,
  },
  {
    id: "fallback-vehicle-2",
    name: "Medium-Duty Flatbed",
    unit_number: "DEMO-MEDIUM-DUTY",
    category: "Medium-Duty",
    category_slug: "medium-duty",
    description:
      "Flatbed transport with a longer deck for vans, light commercial vehicles, and low-clearance passenger vehicles.",
    image: "/images/service-flatbed.jpg",
    capacity_kg: 7500,
    deck_length_m: "6.50",
    specs: [{ label: "Dispatch", value: "Details confirmed at booking" }],
    availability: "available",
    is_featured: true,
  },
  {
    id: "fallback-vehicle-3",
    name: "Heavy-Duty Wrecker",
    unit_number: "DEMO-HEAVY-DUTY-W",
    category: "Heavy-Duty",
    category_slug: "heavy-duty",
    description:
      "Heavy recovery equipment intended for commercial vehicle requests that have been assessed by dispatch.",
    image: "/images/fleet-heavy.jpg",
    capacity_kg: 25000,
    deck_length_m: null,
    specs: [{ label: "Dispatch", value: "Details confirmed at booking" }],
    availability: "available",
    is_featured: true,
  },
  {
    id: "fallback-vehicle-4",
    name: "Equipment Carrier",
    unit_number: "DEMO-EQUIPMENT-CA",
    category: "Specialty Transport",
    category_slug: "specialty-transport",
    description:
      "A trailer and securement setup for compact equipment and attachments. Load dimensions and weight must be confirmed before booking.",
    image: "/images/service-equipment.jpg",
    capacity_kg: 10000,
    deck_length_m: "7.00",
    specs: [{ label: "Dispatch", value: "Details confirmed at booking" }],
    availability: "available",
    is_featured: false,
  },
  {
    id: "fallback-vehicle-5",
    name: "Motorcycle Carrier",
    unit_number: "DEMO-MOTORCYCLE-C",
    category: "Specialty Transport",
    category_slug: "specialty-transport",
    description:
      "Dedicated motorcycle transport setup with wheel chocks and soft tie-down points.",
    image: "/images/service-motorcycle.jpg",
    capacity_kg: 500,
    deck_length_m: "3.00",
    specs: [{ label: "Dispatch", value: "Details confirmed at booking" }],
    availability: "available",
    is_featured: false,
  },
  {
    id: "fallback-vehicle-6",
    name: "RV Transport Unit",
    unit_number: "DEMO-RV-TRANSPORT",
    category: "Specialty Transport",
    category_slug: "specialty-transport",
    description:
      "Transport support for recreational vehicles after dimensions, weight, and site access have been reviewed.",
    image: "/images/service-rv.jpg",
    capacity_kg: 12000,
    deck_length_m: "9.00",
    specs: [{ label: "Dispatch", value: "Details confirmed at booking" }],
    availability: "available",
    is_featured: false,
  },
];

export const FALLBACK_AREAS: ServiceArea[] = [
  {
    id: "fallback-area-1",
    city: "Toronto",
    region: "Ontario",
    country: "Canada",
    slug: "toronto-on",
    description:
      "Toronto requests include downtown cores, arterial roads, and highway pickups. Dispatch confirms access details such as garage height and curb restrictions before equipment is assigned.",
    coverage_note: "Sample coverage area. Confirm service availability with dispatch.",
    latitude: null,
    longitude: null,
    featured: true,
    is_sample: true,
  },
  {
    id: "fallback-area-2",
    city: "Mississauga",
    region: "Ontario",
    country: "Canada",
    slug: "mississauga-on",
    description:
      "From industrial parks to residential streets, Mississauga pickup planning includes site access, loading conditions, and destination coordination.",
    coverage_note: "Sample coverage area. Confirm service availability with dispatch.",
    latitude: null,
    longitude: null,
    featured: true,
    is_sample: true,
  },
  {
    id: "fallback-area-3",
    city: "Brampton",
    region: "Ontario",
    country: "Canada",
    slug: "brampton-on",
    description:
      "Brampton service requests are reviewed for location safety, vehicle type, and equipment access, including commercial and fleet vehicles.",
    coverage_note: "Sample coverage area. Confirm service availability with dispatch.",
    latitude: null,
    longitude: null,
    featured: true,
    is_sample: true,
  },
  {
    id: "fallback-area-4",
    city: "Vaughan",
    region: "Ontario",
    country: "Canada",
    slug: "vaughan-on",
    description:
      "Vaughan coverage includes highway corridors and business parks. Include unit numbers, entrance details, and site contacts for commercial pickups.",
    coverage_note: "Sample coverage area. Confirm service availability with dispatch.",
    latitude: null,
    longitude: null,
    featured: true,
    is_sample: true,
  },
  {
    id: "fallback-area-5",
    city: "Markham",
    region: "Ontario",
    country: "Canada",
    slug: "markham-on",
    description:
      "Markham requests cover passenger vehicles, light commercial units, and transport coordination. Dispatch will confirm access and availability.",
    coverage_note: "Sample coverage area. Confirm service availability with dispatch.",
    latitude: null,
    longitude: null,
    featured: false,
    is_sample: true,
  },
  {
    id: "fallback-area-6",
    city: "Scarborough",
    region: "Ontario",
    country: "Canada",
    slug: "scarborough-on",
    description:
      "Scarborough service requests include residential, retail, and industrial locations. Accurate pickup notes help avoid delays at constrained sites.",
    coverage_note: "Sample coverage area. Confirm service availability with dispatch.",
    latitude: null,
    longitude: null,
    featured: false,
    is_sample: true,
  },
];

export const FALLBACK_FAQS: Faq[] = [
  {
    id: "fallback-faq-1",
    question: "Is submitting the online form a confirmed booking?",
    answer:
      "No. Submitting the request sends your details to dispatch for review. A request is only confirmed after you speak with our team and receive confirmation of availability, pricing, and scheduling.",
    category: "general",
    service_slug: null,
    sort_order: 10,
  },
  {
    id: "fallback-faq-2",
    question: "How quickly will someone respond?",
    answer:
      "Response times depend on the time of day, location, and current call volume. For an active emergency, call the dispatch number.",
    category: "general",
    service_slug: null,
    sort_order: 20,
  },
  {
    id: "fallback-faq-3",
    question: "What information helps you respond faster?",
    answer:
      "The vehicle type, condition, exact pickup location, destination, and a phone number where you can be reached. Photos and access notes are helpful when available.",
    category: "general",
    service_slug: null,
    sort_order: 30,
  },
  {
    id: "fallback-faq-4",
    question: "How is pricing determined?",
    answer:
      "Pricing considers the service, equipment, distance, access, time of day, and any special handling. Dispatch will explain the quote before the job is confirmed.",
    category: "general",
    service_slug: null,
    sort_order: 40,
  },
  {
    id: "fallback-faq-5",
    question: "Can I cancel a request?",
    answer:
      "Contact dispatch as soon as your plans change. Cancellation terms depend on the stage of the job.",
    category: "general",
    service_slug: null,
    sort_order: 50,
  },
];

export const FALLBACK_TESTIMONIALS: Testimonial[] = [
  {
    id: "fallback-testimonial-1",
    author_name: "Sample Client A",
    company: "Fleet coordinator (illustrative)",
    city: "Toronto",
    quote:
      "The dispatcher asked the right questions before sending a truck. That made the pickup much smoother than I expected.",
    rating: 5,
    source_url: "",
    is_sample: true,
    service_name: null,
  },
  {
    id: "fallback-testimonial-2",
    author_name: "Sample Client B",
    company: "Vehicle owner (illustrative)",
    city: "Mississauga",
    quote:
      "Clear updates from the first call to delivery. I knew what was happening and what it would cost.",
    rating: 5,
    source_url: "",
    is_sample: true,
    service_name: null,
  },
  {
    id: "fallback-testimonial-3",
    author_name: "Sample Client C",
    company: "Site manager (illustrative)",
    city: "Vaughan",
    quote:
      "They took the time to understand the access constraints instead of showing up with the wrong equipment.",
    rating: 5,
    source_url: "",
    is_sample: true,
    service_name: null,
  },
];
