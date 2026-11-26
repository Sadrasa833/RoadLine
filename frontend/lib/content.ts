export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/fleet", label: "Fleet" },
  { href: "/service-areas", label: "Coverage" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  towing: "Towing",
  roadside: "Roadside",
  recovery: "Recovery",
  transport: "Transport",
};

export const REQUEST_STATUS_STEPS = [
  "new",
  "pending_review",
  "confirmed",
  "driver_assigned",
  "en_route",
  "in_progress",
  "completed",
];

export const PRIVACY_VERSION = "2026-01";
