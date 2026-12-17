export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/request", label: "Request Service" },
  { href: "/contact", label: "Contact" },
];

export const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  roadside_assistance: "Roadside Assistance",
  towing: "Towing Services",
  transportation: "Transportation",
  legacy: "Legacy / uncategorized",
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
