/**
 * SAM Services Group active service catalogue.
 *
 * This mirrors ``backend/apps/services/catalog.py``, which is the single
 * source of truth for the public catalogue, category definitions, conditional
 * request fields, and validation rules. Legacy services are intentionally not
 * part of this catalogue.
 */

export type Choice = readonly [value: string, label: string];

export type FieldDefinition = {
  label: string;
  type: "text" | "choice" | "number";
  required: boolean;
  choices: readonly Choice[];
  max_length: number;
  min_value: number | null;
  max_value: number | null;
  help_text: string;
};

export type ServiceDetailFieldMap = Record<string, FieldDefinition>;

export type CategoryKey =
  | "roadside_assistance"
  | "towing"
  | "transportation"
  | "legacy";

export type ServiceCategoryKey = Exclude<CategoryKey, "legacy">;

export type CategoryDefinition = {
  key: ServiceCategoryKey;
  label: string;
  description: string;
};

export type CatalogServiceSpec = {
  slug: string;
  title: string;
  category: ServiceCategoryKey;
  summary: string;
  icon: string;
  hero_image_url: string;
  featured: boolean;
  sort_order: number;
  requires_destination: boolean;
  requires_vehicle_type: boolean;
  detail_fields: ServiceDetailFieldMap;
  related: readonly string[];
};

export const YES_NO_UNSURE: readonly Choice[] = [
  ["yes", "Yes"],
  ["no", "No"],
  ["not_sure", "Not sure"],
];

export const FUEL_TYPES: readonly Choice[] = [
  ["regular", "Regular unleaded"],
  ["midgrade", "Midgrade"],
  ["premium", "Premium"],
  ["diesel", "Diesel"],
  ["other", "Other"],
  ["not_sure", "Not sure"],
];

export const TIRE_ISSUES: readonly Choice[] = [
  ["flat_tire", "Flat tire"],
  ["spare_installation", "Need spare tire installed"],
  ["tire_change", "Tire change / swap"],
  ["other", "Other tire issue"],
];

export const TIRE_POSITIONS: readonly Choice[] = [
  ["front_left", "Front left"],
  ["front_right", "Front right"],
  ["rear_left", "Rear left"],
  ["rear_right", "Rear right"],
  ["multiple", "Multiple tires"],
  ["not_sure", "Not sure"],
];

export const BATTERY_ISSUES: readonly Choice[] = [
  ["dead_battery", "Battery appears dead"],
  ["needs_boost", "Needs a boost / jump start"],
  ["battery_replacement", "Battery replacement"],
  ["other", "Other battery issue"],
];

export const WATERCRAFT_TYPES: readonly Choice[] = [
  ["boat", "Boat"],
  ["jet_ski", "Jet ski / personal watercraft"],
  ["other", "Other watercraft"],
];

export const TRAILER_INCLUDED: readonly Choice[] = [
  ["yes", "Yes, trailer is included"],
  ["no", "No trailer"],
  ["not_sure", "Not sure"],
];

export const LOAD_TYPES: readonly Choice[] = [
  ["container", "Container"],
  ["cargo", "Cargo"],
  ["utility_trailer", "Utility trailer"],
  ["other", "Other"],
];

export const MOTORCYCLE_CONDITIONS: readonly Choice[] = [
  ["running", "Running and can roll"],
  ["not_running", "Not running"],
  ["damaged", "Damaged"],
  ["not_sure", "Not sure"],
];

export const CONTAINER_TYPES: readonly Choice[] = [
  ["box", "Box container"],
  ["sea", "Sea container"],
  ["not_sure", "Not sure"],
];

export const EQUIPMENT_RUNNING: readonly Choice[] = [
  ["yes", "Operational / can be driven or loaded"],
  ["no", "Not operational"],
  ["not_sure", "Not sure"],
];

export const STONE_PACKAGING: readonly Choice[] = [
  ["crated", "Crated"],
  ["pallets", "On pallets"],
  ["loose", "Loose / bundles"],
  ["not_sure", "Not sure"],
];

function field(
  label: string,
  type: FieldDefinition["type"] = "text",
  options: Partial<Omit<FieldDefinition, "label" | "type">> = {},
): FieldDefinition {
  return {
    label,
    type,
    required: options.required ?? false,
    choices: options.choices ?? [],
    max_length: options.max_length ?? 500,
    min_value: options.min_value ?? null,
    max_value: options.max_value ?? null,
    help_text: options.help_text ?? "",
  };
}

function equipmentFields(attachments = false): ServiceDetailFieldMap {
  const fields: ServiceDetailFieldMap = {
    equipment_dimensions: field("Equipment dimensions (L x W x H)", "text", {
      required: true,
      max_length: 200,
      help_text: "Approximate dimensions are acceptable if noted.",
    }),
    equipment_weight: field("Equipment weight", "text", {
      required: true,
      max_length: 100,
      help_text: "Include the unit (lb or kg).",
    }),
    equipment_operational: field("Is the equipment operational?", "choice", {
      required: true,
      choices: EQUIPMENT_RUNNING,
    }),
    transport_details: field("Loading / transport details", "text", {
      required: true,
      max_length: 1000,
      help_text:
        "Loading method, access limits, attachments, or special handling.",
    }),
  };
  if (attachments) {
    fields.attachment_details = field("Attachments", "text", {
      required: false,
      max_length: 500,
      help_text: "List any buckets, forks, implements, or attachments.",
    });
  }
  return fields;
}

export const CATEGORY_DEFINITIONS: readonly CategoryDefinition[] = [
  {
    key: "roadside_assistance",
    label: "Roadside Assistance",
    description: "Fuel delivery, tire services, battery services, and lockouts.",
  },
  {
    key: "towing",
    label: "Towing Services",
    description:
      "Towing for cars, medium-duty vehicles, watercraft, trailers, containers, and motorcycles.",
  },
  {
    key: "transportation",
    label: "Transportation",
    description: "Transportation services up to 12,000 lb.",
  },
];

export const LEGACY_CATEGORY_KEY = "legacy" as const;
export const LEGACY_CATEGORY_LABEL = "Legacy / uncategorized";

export const ACTIVE_CATEGORY_KEYS = CATEGORY_DEFINITIONS.map(
  (item) => item.key,
);

export const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  ...Object.fromEntries(
    CATEGORY_DEFINITIONS.map((item) => [item.key, item.label]),
  ),
  [LEGACY_CATEGORY_KEY]: LEGACY_CATEGORY_LABEL,
};

export const CATEGORY_DESCRIPTIONS: Record<string, string> =
  Object.fromEntries(
    CATEGORY_DEFINITIONS.map((item) => [item.key, item.description]),
  );

export const DEFAULT_GENERAL_FAQS: readonly { question: string; answer: string }[] = [
  {
    question: "Is submitting the online request a confirmed booking?",
    answer:
      "No. Submitting the request sends your details to dispatch for review. A request is only confirmed after a dispatcher speaks with you and confirms availability, timing, and pricing.",
  },
  {
    question: "How do I contact SAM Services Group?",
    answer:
      "Call 647-581-0088. Our address is 642 Sheppard Ave East, Toronto, ON M2K 1B9.",
  },
  {
    question: "What information helps dispatch review my request?",
    answer:
      "Select the service you need and provide the requested details, your contact information, pickup location, and destination where the service requires one.",
  },
  {
    question: "How is pricing determined?",
    answer:
      "Pricing depends on the service, equipment, location, access, and the details of the job. Dispatch explains the price by phone before the job is confirmed. The website does not generate automatic quotes or charge a card.",
  },
  {
    question: "Can I request service for a business or fleet?",
    answer:
      "Yes. Include the vehicle or equipment details, pickup and destination locations, and any access or site contact notes that apply.",
  },
  {
    question: "What if I do not know the destination yet?",
    answer:
      "For towing services that require a destination, select the destination-unknown option and tell us what you know. Dispatch can discuss the destination with you.",
  },
  {
    question:
      "What if my vehicle or equipment is in an unsafe location?",
    answer:
      "Contact emergency services or local authorities first if anyone is in danger or traffic safety is affected, and follow their directions.",
  },
  {
    question: "Can I cancel a request?",
    answer:
      "Contact SAM Services Group as soon as your plans change. Cancellation terms depend on the stage of the request and the agreed service terms.",
  },
  {
    question: "What areas does SAM Services Group serve?",
    answer:
      "Service areas are listed on this website. For time-sensitive requests, call 647-581-0088 to confirm availability for your location.",
  },
  {
    question: "Does the website show business hours?",
    answer:
      "Business hours are not published on this website yet. Call 647-581-0088 to confirm current availability.",
  },
];

export const SERVICE_CATALOG: readonly CatalogServiceSpec[] = [
  // Roadside Assistance
  {
    slug: "fuel-delivery",
    title: "Fuel Delivery",
    category: "roadside_assistance",
    summary: "Fuel delivered to your vehicle's location when you run out.",
    icon: "fuel",
    hero_image_url: "/images/service-roadside.jpg",
    featured: true,
    sort_order: 10,
    requires_destination: false,
    requires_vehicle_type: false,
    detail_fields: {
      fuel_type: field("Fuel type", "choice", {
        required: true,
        choices: FUEL_TYPES,
      }),
      fuel_amount_note: field("How much fuel do you need?", "text", {
        required: false,
        max_length: 120,
        help_text: "For example, a few litres to reach a gas station.",
      }),
    },
    related: ["battery-services", "tire-services", "lockouts"],
  },
  {
    slug: "tire-services",
    title: "Tire Services",
    category: "roadside_assistance",
    summary:
      "Roadside tire help, including flat tires and spare tire installation.",
    icon: "disc",
    hero_image_url: "/images/service-roadside.jpg",
    featured: true,
    sort_order: 20,
    requires_destination: false,
    requires_vehicle_type: false,
    detail_fields: {
      tire_issue: field("Tire issue", "choice", {
        required: true,
        choices: TIRE_ISSUES,
      }),
      tire_position: field("Which tire?", "choice", {
        required: false,
        choices: TIRE_POSITIONS,
      }),
      tire_size: field("Tire size (if known)", "text", {
        required: false,
        max_length: 80,
      }),
      spare_available: field("Is a spare tire available?", "choice", {
        required: false,
        choices: YES_NO_UNSURE,
      }),
    },
    related: ["fuel-delivery", "battery-services", "lockouts"],
  },
  {
    slug: "battery-services",
    title: "Battery Services",
    category: "roadside_assistance",
    summary:
      "Battery boosts and battery service at your vehicle's location.",
    icon: "battery-charging",
    hero_image_url: "/images/service-roadside.jpg",
    featured: true,
    sort_order: 30,
    requires_destination: false,
    requires_vehicle_type: false,
    detail_fields: {
      battery_issue: field("Battery issue", "choice", {
        required: true,
        choices: BATTERY_ISSUES,
      }),
      battery_notes: field("Battery details", "text", {
        required: false,
        max_length: 500,
        help_text:
          "Tell us what the vehicle is doing (for example, no lights or clicking).",
      }),
    },
    related: ["fuel-delivery", "tire-services", "lockouts"],
  },
  {
    slug: "lockouts",
    title: "Lockouts",
    category: "roadside_assistance",
    summary: "Lockout assistance for drivers locked out of their vehicle.",
    icon: "key-round",
    hero_image_url: "/images/service-roadside.jpg",
    featured: true,
    sort_order: 40,
    requires_destination: false,
    requires_vehicle_type: true,
    detail_fields: {
      lockout_details: field("Lockout details", "text", {
        required: false,
        max_length: 500,
        help_text:
          "Describe where the keys are and any access considerations.",
      }),
    },
    related: ["fuel-delivery", "tire-services", "battery-services"],
  },
  // Towing Services
  {
    slug: "car-medium-duty-towing-flatbed",
    title: "Car and Medium-Duty Vehicle Towing (Flatbed)",
    category: "towing",
    summary: "Flatbed towing for cars, SUVs, vans, and medium-duty vehicles.",
    icon: "truck",
    hero_image_url: "/images/service-flatbed.jpg",
    featured: true,
    sort_order: 50,
    requires_destination: true,
    requires_vehicle_type: true,
    detail_fields: {
      vehicle_dimensions: field("Vehicle dimensions or size", "text", {
        required: true,
        max_length: 200,
        help_text:
          "Approximate length, width, or vehicle class if exact dimensions are unknown.",
      }),
      vehicle_weight: field("Vehicle weight (if known)", "text", {
        required: false,
        max_length: 100,
      }),
      cargo_details: field("Cargo or vehicle details", "text", {
        required: false,
        max_length: 800,
        help_text:
          "Note any cargo, modifications, low clearance, or loading constraints.",
      }),
    },
    related: [
      "motorcycle-towing",
      "boats-jet-skis-towing",
      "battery-services",
    ],
  },
  {
    slug: "boats-jet-skis-towing",
    title: "Boats & Jet Skis Towing",
    category: "towing",
    summary: "Towing for boats, jet skis, and personal watercraft.",
    icon: "ship-wheel",
    hero_image_url: "/images/service-medium-duty.jpg",
    featured: true,
    sort_order: 60,
    requires_destination: true,
    requires_vehicle_type: false,
    detail_fields: {
      watercraft_type: field("Watercraft type", "choice", {
        required: true,
        choices: WATERCRAFT_TYPES,
      }),
      watercraft_length: field("Watercraft length", "text", {
        required: true,
        max_length: 100,
        help_text: "Include the unit (ft or m).",
      }),
      watercraft_weight: field("Watercraft weight (if known)", "text", {
        required: false,
        max_length: 100,
      }),
      trailer_included: field("Is a trailer included?", "choice", {
        required: true,
        choices: TRAILER_INCLUDED,
      }),
      cargo_details: field("Additional transport details", "text", {
        required: false,
        max_length: 800,
      }),
    },
    related: [
      "car-medium-duty-towing-flatbed",
      "containers-cargo-utility-trailer-towing",
      "motorcycle-towing",
    ],
  },
  {
    slug: "containers-cargo-utility-trailer-towing",
    title: "Containers, Cargo & Utility Trailer Towing",
    category: "towing",
    summary: "Towing for containers, cargo loads, and utility trailers.",
    icon: "container",
    hero_image_url: "/images/service-container.jpg",
    featured: true,
    sort_order: 70,
    requires_destination: true,
    requires_vehicle_type: false,
    detail_fields: {
      load_type: field("Load type", "choice", {
        required: true,
        choices: LOAD_TYPES,
      }),
      load_dimensions: field("Load dimensions", "text", {
        required: true,
        max_length: 200,
        help_text: "Approximate length, width, and height.",
      }),
      load_weight: field("Load weight", "text", {
        required: true,
        max_length: 100,
        help_text: "Estimated weight is acceptable if noted.",
      }),
      cargo_details: field("Cargo details", "text", {
        required: false,
        max_length: 800,
        help_text:
          "Describe the cargo, trailer configuration, or loading constraints.",
      }),
    },
    related: [
      "car-medium-duty-towing-flatbed",
      "boats-jet-skis-towing",
      "box-sea-containers",
    ],
  },
  {
    slug: "motorcycle-towing",
    title: "Motorcycle Towing",
    category: "towing",
    summary: "Towing and secure transport for motorcycles.",
    icon: "bike",
    hero_image_url: "/images/service-motorcycle.jpg",
    featured: true,
    sort_order: 80,
    requires_destination: true,
    requires_vehicle_type: true,
    detail_fields: {
      motorcycle_condition: field("Motorcycle condition", "choice", {
        required: true,
        choices: MOTORCYCLE_CONDITIONS,
      }),
      vehicle_dimensions: field("Motorcycle dimensions or size", "text", {
        required: false,
        max_length: 200,
      }),
      vehicle_weight: field("Motorcycle weight (if known)", "text", {
        required: false,
        max_length: 100,
      }),
      cargo_details: field("Motorcycle details", "text", {
        required: false,
        max_length: 800,
        help_text:
          "Note any damage, fairings, saddlebags, or loading constraints.",
      }),
    },
    related: [
      "car-medium-duty-towing-flatbed",
      "battery-services",
      "tire-services",
    ],
  },
  // Transportation (up to 12,000 lb)
  {
    slug: "forklift",
    title: "Forklift",
    category: "transportation",
    summary: "Transportation for forklifts up to 12,000 lb.",
    icon: "forklift",
    hero_image_url: "/images/service-equipment.jpg",
    featured: true,
    sort_order: 90,
    requires_destination: true,
    requires_vehicle_type: false,
    detail_fields: equipmentFields(true),
    related: ["bobcat", "machinery", "tractors"],
  },
  {
    slug: "bobcat",
    title: "Bobcat",
    category: "transportation",
    summary: "Transportation for Bobcat units and attachments up to 12,000 lb.",
    icon: "construction",
    hero_image_url: "/images/service-equipment.jpg",
    featured: true,
    sort_order: 100,
    requires_destination: true,
    requires_vehicle_type: false,
    detail_fields: equipmentFields(true),
    related: ["forklift", "machinery", "tractors"],
  },
  {
    slug: "tractors",
    title: "Tractors",
    category: "transportation",
    summary: "Transportation for tractors up to 12,000 lb.",
    icon: "tractor",
    hero_image_url: "/images/service-equipment.jpg",
    featured: true,
    sort_order: 110,
    requires_destination: true,
    requires_vehicle_type: false,
    detail_fields: equipmentFields(false),
    related: ["forklift", "bobcat", "machinery"],
  },
  {
    slug: "machinery",
    title: "Machinery",
    category: "transportation",
    summary: "Transportation for machinery up to 12,000 lb.",
    icon: "cog",
    hero_image_url: "/images/fleet-heavy.jpg",
    featured: true,
    sort_order: 120,
    requires_destination: true,
    requires_vehicle_type: false,
    detail_fields: equipmentFields(true),
    related: ["forklift", "bobcat", "tractors"],
  },
  {
    slug: "stone-slabs",
    title: "Stone & Slabs",
    category: "transportation",
    summary: "Transportation for stone and slabs up to 12,000 lb.",
    icon: "layers",
    hero_image_url: "/images/service-container.jpg",
    featured: true,
    sort_order: 130,
    requires_destination: true,
    requires_vehicle_type: false,
    detail_fields: {
      load_dimensions: field("Load dimensions", "text", {
        required: true,
        max_length: 200,
        help_text: "Approximate length, width, height, and thickness.",
      }),
      load_weight: field("Load weight", "text", {
        required: true,
        max_length: 100,
        help_text: "Estimated weight is acceptable if noted.",
      }),
      cargo_details: field("Stone / slab details", "text", {
        required: true,
        max_length: 800,
        help_text: "Describe the stone or slabs, quantity, and packaging.",
      }),
      packaging: field("Packaging", "choice", {
        required: false,
        choices: STONE_PACKAGING,
      }),
      transport_details: field("Loading / transport details", "text", {
        required: false,
        max_length: 1000,
        help_text: "Loading equipment, access limits, or special handling.",
      }),
    },
    related: ["machinery", "box-sea-containers", "forklift"],
  },
  {
    slug: "box-sea-containers",
    title: "Box & Sea Containers (up to 24 ft)",
    category: "transportation",
    summary:
      "Transportation for box and sea containers up to 24 ft and 12,000 lb.",
    icon: "package",
    hero_image_url: "/images/service-container.jpg",
    featured: true,
    sort_order: 140,
    requires_destination: true,
    requires_vehicle_type: false,
    detail_fields: {
      container_type: field("Container type", "choice", {
        required: true,
        choices: CONTAINER_TYPES,
      }),
      container_length_ft: field("Container length (ft)", "number", {
        required: true,
        min_value: 0.1,
        max_value: 24,
        help_text: "Maximum 24 ft.",
      }),
      container_dimensions: field("Container width and height", "text", {
        required: false,
        max_length: 200,
      }),
      container_weight: field("Container weight (including cargo)", "text", {
        required: true,
        max_length: 100,
        help_text: "Estimated weight is acceptable if noted.",
      }),
      cargo_details: field("Cargo details", "text", {
        required: true,
        max_length: 800,
      }),
      transport_details: field("Loading / transport details", "text", {
        required: false,
        max_length: 1000,
        help_text: "Loading equipment, access limits, or placement requirements.",
      }),
    },
    related: [
      "containers-cargo-utility-trailer-towing",
      "stone-slabs",
      "machinery",
    ],
  },
];

export const CATALOG_BY_SLUG: Record<string, CatalogServiceSpec> =
  Object.fromEntries(SERVICE_CATALOG.map((item) => [item.slug, item]));

export const CATALOG_SLUGS: readonly string[] = SERVICE_CATALOG.map(
  (item) => item.slug,
);

export const CATALOG_SLUG_SET = new Set<string>(CATALOG_SLUGS);

export function getCatalogService(
  slug: string | null | undefined,
): CatalogServiceSpec | null {
  if (!slug) return null;
  return CATALOG_BY_SLUG[slug] ?? null;
}

export function isCatalogSlug(slug: string | null | undefined): boolean {
  return Boolean(slug && CATALOG_SLUG_SET.has(slug));
}

export function effectiveCategoryKey(
  category: string | null | undefined,
  isLegacy = false,
): CategoryKey {
  if (
    isLegacy ||
    !category ||
    category === LEGACY_CATEGORY_KEY ||
    !ACTIVE_CATEGORY_KEYS.includes(category as ServiceCategoryKey)
  ) {
    return LEGACY_CATEGORY_KEY;
  }
  return category as ServiceCategoryKey;
}

export function effectiveCategoryLabel(
  category: string | null | undefined,
  isLegacy = false,
): string {
  return SERVICE_CATEGORY_LABELS[effectiveCategoryKey(category, isLegacy)];
}

export function servicesByCategory<T extends { slug: string; title: string }>(
  services: T[],
): { category: CategoryDefinition; services: T[] }[] {
  const bySlug = new Map(services.map((service) => [service.slug, service]));
  return CATEGORY_DEFINITIONS.map((category) => ({
    category,
    services: SERVICE_CATALOG.filter(
      (spec) => spec.category === category.key && bySlug.has(spec.slug),
    ).map((spec) => bySlug.get(spec.slug) as T),
  })).filter((group) => group.services.length > 0);
}

export type ServiceDetails = Record<string, string>;
export type ValidationErrors = Record<string, string>;
export type RequestDetailErrors = ValidationErrors & {
  service_details?: ValidationErrors;
};

export type ServiceDetailValidation = {
  cleaned: ServiceDetails;
  errors: ValidationErrors;
};

function isScalar(value: unknown): value is string | number | boolean {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

export function validateServiceDetails(
  slug: string,
  rawDetails: unknown,
): ServiceDetailValidation {
  const spec = getCatalogService(slug);
  if (!spec) {
    return { cleaned: {}, errors: { service_slug: "Choose a valid service." } };
  }
  let details: Record<string, unknown> = {};
  if (rawDetails === undefined || rawDetails === null || rawDetails === "") {
    details = {};
  } else if (
    typeof rawDetails === "object" &&
    !Array.isArray(rawDetails)
  ) {
    details = rawDetails as Record<string, unknown>;
  } else {
    return {
      cleaned: {},
      errors: { service_details: "Enter service details as an object." },
    };
  }

  const fields = spec.detail_fields;
  const errors: ValidationErrors = {};
  const cleaned: ServiceDetails = {};

  for (const key of Object.keys(details)) {
    if (!(key in fields)) {
      errors[key] = "Unexpected field for this service.";
    }
  }

  for (const [name, definition] of Object.entries(fields)) {
    const raw = details[name];
    let value = "";
    if (raw === null || raw === undefined) {
      value = "";
    } else if (isScalar(raw)) {
      value = String(raw).trim();
    } else {
      errors[name] = `${definition.label} must be a single value.`;
      continue;
    }

    if (!value) {
      if (definition.required) {
        errors[name] = `${definition.label} is required.`;
      }
      continue;
    }

    if (value.length > definition.max_length) {
      errors[name] = `${definition.label} must be ${definition.max_length} characters or fewer.`;
      continue;
    }

    if (definition.type === "choice") {
      const allowed = new Set(definition.choices.map(([choice]) => choice));
      if (!allowed.has(value)) {
        errors[name] = `Choose a valid ${definition.label.toLowerCase()}.`;
        continue;
      }
    } else if (definition.type === "number") {
      if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(value)) {
        errors[name] = `Enter a valid number for ${definition.label.toLowerCase()}.`;
        continue;
      }
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) {
        errors[name] = `Enter a valid number for ${definition.label.toLowerCase()}.`;
        continue;
      }
      if (
        definition.min_value !== null &&
        numeric < definition.min_value
      ) {
        errors[name] = `${definition.label} must be at least ${definition.min_value}.`;
        continue;
      }
      if (
        definition.max_value !== null &&
        numeric > definition.max_value
      ) {
        errors[name] = `${definition.label} must be ${definition.max_value} or less.`;
        continue;
      }
    }
    cleaned[name] = value;
  }

  return { cleaned, errors };
}

export function validateRequestDetails(
  slug: string,
  input: {
    details?: unknown;
    destination_address?: string;
    destination_city?: string;
    destination_unknown?: boolean;
    vehicle_type?: string;
  },
): { cleaned: ServiceDetails; errors: RequestDetailErrors } {
  const spec = getCatalogService(slug);
  if (!spec) {
    return { cleaned: {}, errors: { service_slug: "Choose a valid service." } };
  }
  const errors: RequestDetailErrors = {};
  const vehicleType = (input.vehicle_type || "").trim();

  if (spec.requires_vehicle_type && !vehicleType) {
    errors.vehicle_type = "Choose a vehicle type for this service.";
  }

  if (spec.requires_destination && !input.destination_unknown) {
    if (!(input.destination_address || "").trim()) {
      errors.destination_address = "Enter the destination address.";
    }
    if (!(input.destination_city || "").trim()) {
      errors.destination_city = "Enter the destination city.";
    }
  }

  const detailResult = validateServiceDetails(slug, input.details);
  if (Object.keys(detailResult.errors).length > 0) {
    errors.service_details = detailResult.errors;
  }

  return { cleaned: detailResult.cleaned, errors };
}
