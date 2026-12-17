import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import test from "node:test";

import {
  CATEGORY_DEFINITIONS,
  DEFAULT_GENERAL_FAQS,
  LEGACY_CATEGORY_LABEL,
  SERVICE_CATALOG,
  SERVICE_CATEGORY_LABELS,
  effectiveCategoryKey,
  effectiveCategoryLabel,
  getCatalogService,
  isCatalogSlug,
  servicesByCategory,
  validateRequestDetails,
  validateServiceDetails,
} from "../lib/catalog.ts";
import {
  FALLBACK_AREAS,
  FALLBACK_SERVICES,
  FALLBACK_SETTINGS,
  FALLBACK_TESTIMONIALS,
  SAM_ADDRESS,
  SAM_PHONE,
} from "../lib/fallback.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function source(relativePath) {
  return readFileSync(path.join(ROOT, relativePath), "utf8");
}

function walk(relativeDir) {
  const absolute = path.join(ROOT, relativeDir);
  if (!existsSync(absolute)) return [];
  const entries = readdirSync(absolute, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const next = path.join(relativeDir, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", ".next"].includes(entry.name)) return [];
      return walk(next);
    }
    return statSync(path.join(ROOT, next)).isFile() ? [next] : [];
  });
}

const EXPECTED_CATEGORIES = [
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

const EXPECTED_CATALOG = {
  roadside_assistance: [
    ["fuel-delivery", "Fuel Delivery"],
    ["tire-services", "Tire Services"],
    ["battery-services", "Battery Services"],
    ["lockouts", "Lockouts"],
  ],
  towing: [
    ["car-medium-duty-towing-flatbed", "Car and Medium-Duty Vehicle Towing (Flatbed)"],
    ["boats-jet-skis-towing", "Boats & Jet Skis Towing"],
    ["containers-cargo-utility-trailer-towing", "Containers, Cargo & Utility Trailer Towing"],
    ["motorcycle-towing", "Motorcycle Towing"],
  ],
  transportation: [
    ["forklift", "Forklift"],
    ["bobcat", "Bobcat"],
    ["tractors", "Tractors"],
    ["machinery", "Machinery"],
    ["stone-slabs", "Stone & Slabs"],
    ["box-sea-containers", "Box & Sea Containers (up to 24 ft)"],
  ],
};

test("catalog defines exactly the three SAM categories", () => {
  assert.deepEqual(
    CATEGORY_DEFINITIONS.map((category) => ({
      key: category.key,
      label: category.label,
      description: category.description,
    })),
    EXPECTED_CATEGORIES,
  );
  assert.equal(SERVICE_CATEGORY_LABELS.roadside_assistance, "Roadside Assistance");
  assert.equal(SERVICE_CATEGORY_LABELS.towing, "Towing Services");
  assert.equal(SERVICE_CATEGORY_LABELS.transportation, "Transportation");
  assert.equal(SERVICE_CATEGORY_LABELS.legacy, LEGACY_CATEGORY_LABEL);
});

test("catalog defines exactly the 14 SAM services in their categories", () => {
  assert.equal(SERVICE_CATALOG.length, 14);
  for (const [category, expected] of Object.entries(EXPECTED_CATALOG)) {
    const actual = SERVICE_CATALOG.filter(
      (service) => service.category === category,
    ).map((service) => [service.slug, service.title]);
    assert.deepEqual(actual, expected, category);
  }
  assert.equal(new Set(SERVICE_CATALOG.map((service) => service.slug)).size, 14);
  for (const service of SERVICE_CATALOG) {
    assert.equal(getCatalogService(service.slug), service);
    assert.equal(isCatalogSlug(service.slug), true);
    assert.ok(service.hero_image_url.startsWith("/images/"));
    assert.notEqual(service.hero_image_url, "/images/service-boat.jpg");
  }
});

test("legacy and unknown service slugs are rejected", () => {
  const legacySlugs = [
    "recovery",
    "heavy-duty-towing",
    "light-duty-towing",
    "medium-duty-towing",
    "rv-towing",
    "equipment-transport",
    "heavy-equipment-transport",
    "container-transportation",
    "vehicle-recovery",
    "roadside-recovery",
    "",
    null,
    undefined,
  ];
  for (const slug of legacySlugs) {
    assert.equal(getCatalogService(slug), null, String(slug));
    assert.equal(isCatalogSlug(slug), false, String(slug));
    const result = validateServiceDetails(slug, {});
    assert.ok(result.errors.service_slug, String(slug));
  }
});

test("servicesByCategory groups all catalog services in category order", () => {
  const summaries = FALLBACK_SERVICES;
  const grouped = servicesByCategory(summaries);
  assert.deepEqual(
    grouped.map((group) => [group.category.key, group.services.length]),
    [
      ["roadside_assistance", 4],
      ["towing", 4],
      ["transportation", 6],
    ],
  );
});

test("unknown categories resolve to the legacy label", () => {
  assert.equal(effectiveCategoryKey("roadside_assistance"), "roadside_assistance");
  assert.equal(effectiveCategoryKey(undefined), "legacy");
  assert.equal(effectiveCategoryKey("recovery"), "legacy");
  assert.equal(effectiveCategoryKey("towing", true), "legacy");
  assert.equal(
    effectiveCategoryLabel("heavy_equipment", false),
    "Legacy / uncategorized",
  );
  assert.equal(effectiveCategoryLabel("towing", false), "Towing Services");
});

test("fuel delivery requires fuel type and rejects irrelevant fields", () => {
  const missing = validateServiceDetails("fuel-delivery", {});
  assert.equal(missing.errors.fuel_type, "Fuel type is required.");

  const invalid = validateServiceDetails("fuel-delivery", { fuel_type: "petrol" });
  assert.match(invalid.errors.fuel_type, /valid/i);

  const irrelevant = validateServiceDetails("fuel-delivery", {
    fuel_type: "regular",
    tire_issue: "flat_tire",
  });
  assert.equal(
    irrelevant.errors.tire_issue,
    "Unexpected field for this service.",
  );

  const valid = validateServiceDetails("fuel-delivery", {
    fuel_type: "regular",
    fuel_amount_note: "10 litres",
  });
  assert.deepEqual(valid.errors, {});
  assert.deepEqual(valid.cleaned, {
    fuel_type: "regular",
    fuel_amount_note: "10 litres",
  });
});

test("tire, battery, and lockout services validate only their own fields", () => {
  assert.equal(
    validateServiceDetails("tire-services", {}).errors.tire_issue,
    "Tire issue is required.",
  );
  assert.deepEqual(
    validateServiceDetails("tire-services", {
      tire_issue: "flat_tire",
      tire_position: "front_left",
    }).errors,
    {},
  );
  assert.equal(
    validateServiceDetails("battery-services", {}).errors.battery_issue,
    "Battery issue is required.",
  );
  assert.deepEqual(
    validateServiceDetails("battery-services", {
      battery_issue: "needs_boost",
    }).errors,
    {},
  );
  assert.deepEqual(validateServiceDetails("lockouts", {}).errors, {});
  assert.equal(
    validateServiceDetails("lockouts", { fuel_type: "regular" }).errors.fuel_type,
    "Unexpected field for this service.",
  );
});

test("towing services require relevant dimensions, load, or condition fields", () => {
  const flatbed = validateServiceDetails("car-medium-duty-towing-flatbed", {});
  assert.equal(flatbed.errors.vehicle_dimensions, "Vehicle dimensions or size is required.");

  assert.deepEqual(
    validateServiceDetails("car-medium-duty-towing-flatbed", {
      vehicle_dimensions: "4.8 m sedan",
      vehicle_weight: "3,500 lb",
    }).errors,
    {},
  );

  const boat = validateServiceDetails("boats-jet-skis-towing", {});
  assert.ok(boat.errors.watercraft_type);
  assert.ok(boat.errors.watercraft_length);
  assert.ok(boat.errors.trailer_included);
  assert.deepEqual(
    validateServiceDetails("boats-jet-skis-towing", {
      watercraft_type: "jet_ski",
      watercraft_length: "3.2 m",
      trailer_included: "yes",
    }).errors,
    {},
  );

  const cargo = validateServiceDetails("containers-cargo-utility-trailer-towing", {});
  assert.ok(cargo.errors.load_type);
  assert.ok(cargo.errors.load_dimensions);
  assert.ok(cargo.errors.load_weight);
  assert.deepEqual(
    validateServiceDetails("containers-cargo-utility-trailer-towing", {
      load_type: "utility_trailer",
      load_dimensions: "12 ft x 6 ft",
      load_weight: "2,000 lb",
    }).errors,
    {},
  );

  assert.equal(
    validateServiceDetails("motorcycle-towing", {}).errors.motorcycle_condition,
    "Motorcycle condition is required.",
  );
  assert.deepEqual(
    validateServiceDetails("motorcycle-towing", {
      motorcycle_condition: "running",
    }).errors,
    {},
  );
});

test("transportation services require dimensions, weight, and service-specific details", () => {
  for (const slug of ["forklift", "bobcat", "tractors", "machinery"]) {
    const missing = validateServiceDetails(slug, {});
    assert.ok(missing.errors.equipment_dimensions, slug);
    assert.ok(missing.errors.equipment_weight, slug);
    assert.ok(missing.errors.equipment_operational, slug);
    assert.ok(missing.errors.transport_details, slug);
    const valid = validateServiceDetails(slug, {
      equipment_dimensions: "2 m x 1 m x 2 m",
      equipment_weight: "5,000 lb",
      equipment_operational: "yes",
      transport_details: "Loading dock available",
    });
    assert.deepEqual(valid.errors, {}, slug);
  }

  const stoneMissing = validateServiceDetails("stone-slabs", {});
  assert.ok(stoneMissing.errors.load_dimensions);
  assert.ok(stoneMissing.errors.load_weight);
  assert.ok(stoneMissing.errors.cargo_details);
  assert.deepEqual(
    validateServiceDetails("stone-slabs", {
      load_dimensions: "10 ft x 5 ft",
      load_weight: "3,000 lb",
      cargo_details: "Crated granite slabs",
      packaging: "crated",
    }).errors,
    {},
  );

  const containerMissing = validateServiceDetails("box-sea-containers", {});
  assert.ok(containerMissing.errors.container_type);
  assert.ok(containerMissing.errors.container_length_ft);
  assert.ok(containerMissing.errors.container_weight);
  assert.ok(containerMissing.errors.cargo_details);

  const tooLong = validateServiceDetails("box-sea-containers", {
    container_type: "sea",
    container_length_ft: "30",
    container_weight: "8,000 lb",
    cargo_details: "Household goods",
  });
  assert.equal(tooLong.errors.container_length_ft, "Container length (ft) must be 24 or less.");

  const notNumber = validateServiceDetails("box-sea-containers", {
    container_type: "sea",
    container_length_ft: "twenty",
    container_weight: "8,000 lb",
    cargo_details: "Household goods",
  });
  assert.match(notNumber.errors.container_length_ft, /valid number/i);

  assert.deepEqual(
    validateServiceDetails("box-sea-containers", {
      container_type: "sea",
      container_length_ft: "20",
      container_weight: "8,000 lb",
      cargo_details: "Household goods",
    }).errors,
    {},
  );
});

test("request validation requires destination and vehicle type only when applicable", () => {
  const roadside = validateRequestDetails("fuel-delivery", {
    details: { fuel_type: "regular" },
  });
  assert.deepEqual(roadside.errors, {});

  const lockoutMissingVehicle = validateRequestDetails("lockouts", { details: {} });
  assert.equal(
    lockoutMissingVehicle.errors.vehicle_type,
    "Choose a vehicle type for this service.",
  );
  assert.deepEqual(
    validateRequestDetails("lockouts", {
      details: {},
      vehicle_type: "suv",
    }).errors,
    {},
  );

  const flatbedMissing = validateRequestDetails(
    "car-medium-duty-towing-flatbed",
    { details: {} },
  );
  assert.ok(flatbedMissing.errors.vehicle_type);
  assert.equal(
    flatbedMissing.errors.destination_address,
    "Enter the destination address.",
  );
  assert.equal(
    flatbedMissing.errors.destination_city,
    "Enter the destination city.",
  );
  assert.ok(flatbedMissing.errors.service_details?.vehicle_dimensions);

  const flatbedValid = validateRequestDetails(
    "car-medium-duty-towing-flatbed",
    {
      vehicle_type: "car",
      destination_address: "100 Queen St W",
      destination_city: "Toronto",
      details: { vehicle_dimensions: "4.8 m sedan" },
    },
  );
  assert.deepEqual(flatbedValid.errors, {});

  const destinationUnknown = validateRequestDetails(
    "boats-jet-skis-towing",
    {
      destination_unknown: true,
      details: {
        watercraft_type: "boat",
        watercraft_length: "18 ft",
        trailer_included: "yes",
      },
    },
  );
  assert.deepEqual(destinationUnknown.errors, {});

  const forkliftNoDestination = validateRequestDetails("forklift", {
    details: {
      equipment_dimensions: "2 m x 1 m x 2 m",
      equipment_weight: "5,000 lb",
      equipment_operational: "yes",
      transport_details: "Loading dock",
    },
  });
  assert.equal(
    forkliftNoDestination.errors.destination_address,
    "Enter the destination address.",
  );
  assert.equal(
    forkliftNoDestination.errors.destination_city,
    "Enter the destination city.",
  );
  assert.equal(forkliftNoDestination.errors.vehicle_type, undefined);
});

test("fallback SAM settings expose supplied facts and leave unknown fields blank", () => {
  assert.equal(FALLBACK_SETTINGS.company_name, "SAM Services Group");
  assert.equal(FALLBACK_SETTINGS.primary_phone, SAM_PHONE);
  assert.equal(SAM_PHONE, "647-581-0088");
  assert.equal(FALLBACK_SETTINGS.full_address, SAM_ADDRESS);
  assert.equal(SAM_ADDRESS, "642 Sheppard Ave East, Toronto, ON M2K 1B9");
  assert.equal(FALLBACK_SETTINGS.email, "");
  assert.deepEqual(FALLBACK_SETTINGS.hours, {});
  assert.equal(FALLBACK_SERVICES.length, 14);
  assert.deepEqual(
    FALLBACK_SERVICES.map((service) => service.slug).sort(),
    SERVICE_CATALOG.map((service) => service.slug).sort(),
  );
  assert.deepEqual(FALLBACK_AREAS, []);
  assert.deepEqual(FALLBACK_TESTIMONIALS, []);
  assert.ok(DEFAULT_GENERAL_FAQS.some((faq) => faq.answer.includes(SAM_PHONE)));
});

test("active frontend sources contain no old brand or legacy service links", () => {
  const files = [
    ...walk("app"),
    ...walk("components"),
    ...walk("lib"),
    "proxy.ts",
  ].filter((file) => /\.(ts|tsx|css)$/.test(file));
  assert.ok(files.length > 0);

  const forbidden = [
    /roadline/i,
    /\/services\/(?:heavy-duty-towing|rv-towing|recovery|equipment-transport|container-transportation)\b/,
    /service-boat\.jpg/,
    /#f97316/i,
    /\b(?:bg|text|border|from|via|to)-orange-(?:\d{2,3})\b/,
    /from-orange\/|to-orange\/|via-orange\//,
  ];
  const violations = [];
  for (const file of files) {
    const content = source(file);
    for (const pattern of forbidden) {
      if (pattern.test(content)) violations.push(`${file} matches ${pattern}`);
    }
  }
  assert.deepEqual(violations, []);
});

test("branding, contact links, and public routes are wired", () => {
  const header = source("components/site/site-header.tsx");
  const footer = source("components/site/site-footer.tsx");
  const css = source("app/globals.css");
  const layout = source("app/layout.tsx");
  const requiredPages = [
    "app/(site)/page.tsx",
    "app/(site)/about/page.tsx",
    "app/(site)/services/page.tsx",
    "app/(site)/services/[slug]/page.tsx",
    "app/(site)/request/page.tsx",
    "app/(site)/contact/page.tsx",
    "app/(site)/faq/page.tsx",
    "app/(site)/fleet/page.tsx",
    "app/(site)/service-areas/page.tsx",
    "app/(site)/track/page.tsx",
    "app/(site)/privacy-policy/page.tsx",
    "app/(site)/terms-and-conditions/page.tsx",
    "app/admin/login/page.tsx",
    "app/admin/requests/page.tsx",
    "app/admin/requests/[id]/page.tsx",
    "app/admin/executive/page.tsx",
  ];
  for (const page of requiredPages) {
    assert.equal(existsSync(path.join(ROOT, page)), true, page);
  }

  assert.match(header, /telHref/);
  assert.match(header, /647-581-0088/);
  assert.match(header, /642 Sheppard Ave East, Toronto, ON M2K 1B9/);
  assert.match(header, /md:hidden/);
  assert.match(header, /aria-label="Main"/);
  assert.match(footer, /647-581-0088/);
  assert.match(footer, /642 Sheppard Ave East, Toronto, ON M2K 1B9/);
  assert.match(layout, /SAM Services Group/);
  assert.match(layout, /647-581-0088/);
  assert.match(layout, /642 Sheppard Ave East/);
  assert.match(css, /--color-blue/);
  assert.match(css, /--color-navy/);
  assert.match(css, /--color-ink/);

  const requestPage = source("app/(site)/request/page.tsx");
  assert.match(requestPage, /RequestWizard/);
  const contactPage = source("app/(site)/contact/page.tsx");
  assert.match(contactPage, /647-581-0088/);
  assert.match(contactPage, /642 Sheppard Ave East, Toronto, ON M2K 1B9/);
  assert.doesNotMatch(contactPage, /mailto:\s*["'`]\s*["'`]/);
});
