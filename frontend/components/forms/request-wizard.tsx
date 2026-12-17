"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Loader2,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Truck,
  UserRound,
} from "lucide-react";

import { PUBLIC_API_URL } from "@/lib/client-api";
import { PRIVACY_VERSION } from "@/lib/content";
import {
  CATEGORY_DEFINITIONS,
  getCatalogService,
  validateServiceDetails,
  type CatalogServiceSpec,
  type FieldDefinition,
} from "@/lib/catalog";
import type { RequestReceipt, ServiceSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ServiceIcon } from "@/components/ui/service-icon";

type FormData = {
  service_slug: string;
  vehicle_type: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: string;
  vehicle_condition: string;
  vehicle_details: string;
  service_details: Record<string, string>;
  pickup_address: string;
  pickup_city: string;
  pickup_postal_code: string;
  pickup_notes: string;
  destination_unknown: boolean;
  destination_address: string;
  destination_city: string;
  destination_postal_code: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  customer_notes: string;
  request_type: "immediate" | "scheduled";
  scheduled_date: string;
  scheduled_time_window: string;
  consent: boolean;
  company_website: string;
};

type FormErrors = Partial<
  Record<
    | "service_slug"
    | "vehicle_type"
    | "vehicle_year"
    | "vehicle_condition"
    | "pickup_address"
    | "pickup_city"
    | "destination_address"
    | "destination_city"
    | "customer_name"
    | "customer_phone"
    | "customer_email"
    | "scheduled_date"
    | "scheduled_time_window"
    | "consent"
    | "form",
    string
  >
>;

type StepKey =
  | "service"
  | "details"
  | "vehicle"
  | "pickup"
  | "destination"
  | "contact"
  | "schedule"
  | "review";

type StepDefinition = {
  key: StepKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const vehicleTypes = [
  ["car", "Car"],
  ["suv", "SUV / crossover"],
  ["pickup", "Pickup truck"],
  ["van", "Van"],
  ["motorcycle", "Motorcycle"],
  ["rv", "RV / motorhome"],
  ["commercial_truck", "Commercial truck"],
  ["heavy_equipment", "Heavy equipment"],
  ["other", "Other"],
];

const vehicleConditions = [
  ["running", "Running and drivable"],
  ["not_running", "Not running"],
  ["accident", "Accident damage"],
  ["unknown", "Unknown / needs assessment"],
];

const timeWindows = [
  ["morning", "Morning (8 a.m. - 12 p.m.)"],
  ["afternoon", "Afternoon (12 p.m. - 4 p.m.)"],
  ["evening", "Evening (4 p.m. - 8 p.m.)"],
  ["flexible", "Flexible"],
];

function todayValue(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

function flattenDetails(details: unknown): string[] {
  if (!details) return [];
  if (Array.isArray(details)) return details.map(String);
  if (typeof details === "string") return [details];
  if (typeof details === "object") {
    return Object.entries(details as Record<string, unknown>).flatMap(
      ([field, value]) => {
        const values = Array.isArray(value) ? value : [value];
        return values.map(
          (item) => `${field.replaceAll("_", " ")}: ${String(item)}`,
        );
      },
    );
  }
  return [];
}

function buildSteps(spec: CatalogServiceSpec | null): StepDefinition[] {
  const steps: StepDefinition[] = [
    { key: "service", label: "Service", icon: Truck },
    { key: "details", label: "Details", icon: ClipboardCheck },
  ];
  if (spec?.requires_vehicle_type) {
    steps.push({ key: "vehicle", label: "Vehicle", icon: Truck });
  }
  steps.push({ key: "pickup", label: "Pickup", icon: MapPin });
  if (spec?.requires_destination) {
    steps.push({ key: "destination", label: "Destination", icon: MapPin });
  }
  steps.push(
    { key: "contact", label: "Contact", icon: UserRound },
    { key: "schedule", label: "Schedule", icon: CalendarDays },
    { key: "review", label: "Review", icon: Search },
  );
  return steps;
}

type ValidationResult = {
  ok: boolean;
  errors: FormErrors;
  detailErrors: Record<string, string>;
};

function validateStep(
  key: StepKey,
  data: FormData,
  spec: CatalogServiceSpec | null,
): ValidationResult {
  const errors: FormErrors = {};
  let detailErrors: Record<string, string> = {};

  if (key === "service") {
    if (!data.service_slug || !spec) {
      errors.service_slug = "Choose the service that best fits your situation.";
    }
  }

  if (key === "details" && spec) {
    const result = validateServiceDetails(spec.slug, data.service_details);
    detailErrors = result.errors;
  }

  if (key === "vehicle" && spec) {
    if (spec.requires_vehicle_type && !data.vehicle_type) {
      errors.vehicle_type = "Choose a vehicle type for this service.";
    }
    if (data.vehicle_year) {
      const year = Number(data.vehicle_year);
      if (
        !Number.isInteger(year) ||
        year < 1900 ||
        year > new Date().getFullYear() + 1
      ) {
        errors.vehicle_year = "Enter a valid four-digit year.";
      }
    }
  }

  if (key === "pickup") {
    if (!data.pickup_address.trim()) {
      errors.pickup_address = "Enter the pickup address or location.";
    }
    if (!data.pickup_city.trim()) {
      errors.pickup_city = "Enter the pickup city.";
    }
  }

  if (key === "destination" && spec?.requires_destination) {
    if (!data.destination_unknown) {
      if (!data.destination_address.trim()) {
        errors.destination_address = "Enter the destination address.";
      }
      if (!data.destination_city.trim()) {
        errors.destination_city = "Enter the destination city.";
      }
    }
  }

  if (key === "contact") {
    if (!data.customer_name.trim()) {
      errors.customer_name = "Enter your name.";
    }
    const digits = data.customer_phone.replace(/\D/g, "");
    if (digits.length < 7) {
      errors.customer_phone = "Enter a phone number we can reach.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customer_email)) {
      errors.customer_email = "Enter a valid email address.";
    }
  }

  if (key === "schedule" && data.request_type === "scheduled") {
    if (!data.scheduled_date) {
      errors.scheduled_date = "Choose a preferred date.";
    } else if (data.scheduled_date < todayValue()) {
      errors.scheduled_date = "The preferred date cannot be in the past.";
    }
    if (!data.scheduled_time_window) {
      errors.scheduled_time_window = "Choose a preferred time window.";
    }
  }

  if (key === "review" && !data.consent) {
    errors.consent =
      "Please confirm that you agree to the privacy policy and to being contacted.";
  }

  return {
    ok: Object.keys(errors).length === 0 && Object.keys(detailErrors).length === 0,
    errors,
    detailErrors,
  };
}

export function RequestWizard({
  services,
  initialService = "",
  initialCity = "",
  phone,
}: {
  services: ServiceSummary[];
  initialService?: string;
  initialCity?: string;
  phone: string;
}) {
  const initialSlug = services.some((service) => service.slug === initialService)
    ? initialService
    : "";
  const [stepIndex, setStepIndex] = useState(0);
  const [data, setData] = useState<FormData>({
    service_slug: initialSlug,
    vehicle_type: "",
    vehicle_make: "",
    vehicle_model: "",
    vehicle_year: "",
    vehicle_condition: "unknown",
    vehicle_details: "",
    service_details: {},
    pickup_address: "",
    pickup_city: initialCity,
    pickup_postal_code: "",
    pickup_notes: "",
    destination_unknown: false,
    destination_address: "",
    destination_city: "",
    destination_postal_code: "",
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    customer_notes: "",
    request_type: "immediate",
    scheduled_date: "",
    scheduled_time_window: "",
    consent: false,
    company_website: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<RequestReceipt | null>(null);
  const [formError, setFormError] = useState("");
  const [copied, setCopied] = useState(false);
  const [clientRequestId] = useState(() => {
    if (typeof globalThis.crypto?.randomUUID === "function") {
      return globalThis.crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  });
  const topRef = useRef<HTMLDivElement>(null);

  const selectedService = services.find(
    (service) => service.slug === data.service_slug,
  );
  const spec = getCatalogService(selectedService?.slug || "");
  const activeSteps = buildSteps(spec);
  const currentStep =
    activeSteps[Math.min(stepIndex, activeSteps.length - 1)] ||
    activeSteps[0];

  useEffect(() => {
    if (stepIndex > 0 && topRef.current) {
      const top =
        topRef.current.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({ top, behavior: "smooth" });
    }
  }, [stepIndex]);

  function update<K extends keyof FormData>(key: K, value: FormData[K]) {
    setData((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({
      ...current,
      [key]: undefined,
      form: undefined,
    }));
  }

  function updateDetail(field: string, value: string) {
    setData((current) => ({
      ...current,
      service_details: {
        ...current.service_details,
        [field]: value,
      },
    }));
    setDetailErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function chooseService(service: ServiceSummary) {
    setData((current) => ({
      ...current,
      service_slug: service.slug,
      service_details: {},
      destination_unknown: false,
      destination_address: "",
      destination_city: "",
      destination_postal_code: "",
      vehicle_type: "",
      vehicle_make: "",
      vehicle_model: "",
      vehicle_year: "",
      vehicle_condition: "unknown",
      vehicle_details: "",
    }));
    setDetailErrors({});
    setErrors((current) => ({
      ...current,
      service_slug: undefined,
      form: undefined,
    }));
  }

  function applyValidation(result: ValidationResult): boolean {
    setErrors(result.errors);
    setDetailErrors(result.detailErrors);
    return result.ok;
  }

  function nextStep() {
    setFormError("");
    const result = validateStep(currentStep.key, data, spec);
    if (!applyValidation(result)) return;
    setStepIndex((current) =>
      Math.min(current + 1, activeSteps.length - 1),
    );
  }

  function previousStep() {
    setFormError("");
    setStepIndex((current) => Math.max(current - 1, 0));
  }

  function goToStep(key: StepKey) {
    const index = activeSteps.findIndex((step) => step.key === key);
    if (index >= 0) {
      setFormError("");
      setStepIndex(index);
    }
  }

  async function submitRequest() {
    for (let index = 0; index < activeSteps.length; index += 1) {
      const result = validateStep(activeSteps[index].key, data, spec);
      if (!result.ok) {
        setStepIndex(index);
        applyValidation(result);
        return;
      }
    }
    if (!spec) return;
    setSubmitting(true);
    setFormError("");
    try {
      const notes = [
        data.pickup_notes.trim()
          ? `Pickup/access notes: ${data.pickup_notes.trim()}`
          : "",
        data.customer_notes.trim(),
      ]
        .filter(Boolean)
        .join("\n\n");
      const cleanedDetails = validateServiceDetails(
        spec.slug,
        data.service_details,
      ).cleaned;
      const hasDestination = spec.requires_destination;
      const destinationUnknown =
        hasDestination && data.destination_unknown;

      const payload: Record<string, unknown> = {
        service_slug: data.service_slug,
        vehicle_type: spec.requires_vehicle_type ? data.vehicle_type : "",
        vehicle_make: spec.requires_vehicle_type ? data.vehicle_make.trim() : "",
        vehicle_model: spec.requires_vehicle_type
          ? data.vehicle_model.trim()
          : "",
        vehicle_year:
          spec.requires_vehicle_type && data.vehicle_year
            ? Number(data.vehicle_year)
            : null,
        vehicle_condition: spec.requires_vehicle_type
          ? data.vehicle_condition
          : "unknown",
        vehicle_details: spec.requires_vehicle_type
          ? data.vehicle_details.trim()
          : "",
        service_details: cleanedDetails,
        pickup_address: data.pickup_address.trim(),
        pickup_city: data.pickup_city.trim(),
        pickup_postal_code: data.pickup_postal_code.trim(),
        destination_unknown: destinationUnknown,
        destination_address:
          hasDestination && !destinationUnknown
            ? data.destination_address.trim()
            : "",
        destination_city:
          hasDestination && !destinationUnknown
            ? data.destination_city.trim()
            : "",
        destination_postal_code:
          hasDestination && !destinationUnknown
            ? data.destination_postal_code.trim()
            : "",
        customer_name: data.customer_name.trim(),
        customer_phone: data.customer_phone.trim(),
        customer_email: data.customer_email.trim(),
        customer_notes: notes,
        request_type: data.request_type,
        consent: data.consent,
        consent_policy_version: PRIVACY_VERSION,
        client_request_id: clientRequestId,
        source: "website",
        company_website: data.company_website,
      };
      if (data.request_type === "scheduled") {
        payload.scheduled_date = data.scheduled_date;
        payload.scheduled_time_window = data.scheduled_time_window;
      }

      const response = await fetch(`${PUBLIC_API_URL}/requests/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages = flattenDetails(result?.error?.details);
        throw new Error(
          messages.length
            ? messages.join(" ")
            : result?.error?.message || "The request could not be submitted.",
        );
      }
      setReceipt(result.request as RequestReceipt);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (caught) {
      setFormError(
        caught instanceof Error
          ? caught.message
          : "The request could not be submitted. Please call instead.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function copyReference() {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  if (receipt) {
    return (
      <div className="border border-line bg-white p-6 sm:p-10">
        <div className="mx-auto max-w-2xl text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          <p className="mt-6 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-blue">
            Request received
          </p>
          <h2 className="display-title mt-3 text-4xl text-navy sm:text-5xl">
            Keep this reference.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-600">
            Your request has been submitted for review. This is not yet a
            confirmed booking. A dispatcher will contact you to confirm
            availability, details, and pricing.
          </p>

          <div className="mt-8 border border-line bg-mist p-5">
            <p className="text-[0.6rem] font-bold uppercase tracking-[0.14em] text-slate-400">
              Request reference
            </p>
            <div className="mt-2 flex items-center justify-center gap-3">
              <p className="font-display text-3xl font-bold tracking-[0.06em] text-navy">
                {receipt.reference}
              </p>
              <button
                type="button"
                onClick={copyReference}
                className="grid h-9 w-9 place-items-center border border-line bg-white text-slate-500 transition hover:border-navy hover:text-navy"
                aria-label="Copy request reference"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-2 text-[0.68rem] text-slate-400">
              {receipt.service} / {receipt.status_display}
            </p>
          </div>

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={`/track?reference=${encodeURIComponent(receipt.reference)}`}
              className="btn btn-dark"
            >
              Track this request
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a href={telHref(phone)} className="btn btn-outline-dark">
              <Phone className="h-4 w-4" />
              Call {phone}
            </a>
          </div>

          <div className="mt-8 border-t border-line pt-5 text-left">
            <p className="text-[0.64rem] font-bold uppercase tracking-[0.12em] text-slate-400">
              What happens next
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                "Dispatch reviews the details.",
                "We contact you to confirm terms.",
                "Equipment is assigned only after confirmation.",
              ].map((item, index) => (
                <div key={item} className="bg-mist/70 p-3">
                  <span className="font-display text-sm font-bold text-blue">
                    0{index + 1}
                  </span>
                  <p className="mt-1 text-[0.7rem] leading-5 text-slate-500">
                    {item}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const detailFields = spec ? Object.entries(spec.detail_fields) : [];

  return (
    <div ref={topRef} className="border border-line bg-white">
      <div className="border-b border-line bg-mist/60 px-5 py-4 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-slate-400">
            Step {stepIndex + 1} of {activeSteps.length}
          </p>
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-navy">
            {currentStep.label}
          </p>
        </div>
        <div className="mt-3 flex gap-1">
          {activeSteps.map((item, index) => (
            <button
              key={item.key}
              type="button"
              disabled={index > stepIndex}
              onClick={() => index < stepIndex && setStepIndex(index)}
              aria-label={`Go to ${item.label} step`}
              className={cn(
                "h-1.5 flex-1 transition",
                index < stepIndex
                  ? "cursor-pointer bg-blue hover:bg-blue-dark"
                  : index === stepIndex
                    ? "bg-navy"
                    : "bg-slate-200",
              )}
            />
          ))}
        </div>
        <div className="mt-3 hidden items-center justify-between gap-1 sm:flex">
          {activeSteps.map((item, index) => (
            <span
              key={item.key}
              className={cn(
                "text-[0.55rem] font-bold uppercase tracking-[0.06em]",
                index === stepIndex
                  ? "text-navy"
                  : index < stepIndex
                    ? "text-blue"
                    : "text-slate-300",
              )}
            >
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="p-5 sm:p-8">
        {currentStep.key === "service" && (
          <div>
            <StepHeading
              eyebrow="Step one"
              title="What kind of help do you need?"
              description="Choose the closest match. The request form will only ask for details relevant to that service; dispatch will confirm everything with you."
            />
            <div className="mt-7 space-y-7">
              {CATEGORY_DEFINITIONS.map((category) => {
                const categoryServices = services.filter(
                  (service) =>
                    getCatalogService(service.slug)?.category === category.key,
                );
                if (categoryServices.length === 0) return null;
                return (
                  <div key={category.key}>
                    <div className="mb-3">
                      <h3 className="font-display text-xl font-bold uppercase text-navy">
                        {category.label}
                      </h3>
                      <p className="mt-0.5 text-[0.72rem] text-slate-500">
                        {category.description}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {categoryServices.map((service) => (
                        <button
                          key={service.slug}
                          type="button"
                          onClick={() => chooseService(service)}
                          className={cn(
                            "group flex items-start gap-3.5 border p-4 text-left transition",
                            data.service_slug === service.slug
                              ? "border-blue bg-blue/[0.04] ring-1 ring-blue"
                              : "border-line hover:border-slate-300 hover:bg-mist/50",
                          )}
                        >
                          <span
                            className={cn(
                              "grid h-10 w-10 shrink-0 place-items-center transition",
                              data.service_slug === service.slug
                                ? "bg-blue text-white"
                                : "bg-mist text-navy group-hover:bg-white",
                            )}
                          >
                            <ServiceIcon
                              name={service.icon}
                              className="h-4 w-4"
                            />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-navy">
                              {service.title}
                            </span>
                            <span className="mt-1 line-clamp-2 block text-[0.7rem] leading-5 text-slate-500">
                              {service.summary}
                            </span>
                          </span>
                          {data.service_slug === service.slug && (
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <FieldError message={errors.service_slug} />
          </div>
        )}

        {currentStep.key === "details" && spec && (
          <div>
            <StepHeading
              eyebrow="Details"
              title={spec.title}
              description="These fields are specific to the service you selected. Share what you know; dispatch will confirm the rest with you."
            />
            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              {detailFields.map(([name, definition]) => (
                <DetailField
                  key={name}
                  name={name}
                  definition={definition}
                  value={data.service_details[name] || ""}
                  error={detailErrors[name]}
                  onChange={(value) => updateDetail(name, value)}
                />
              ))}
            </div>
          </div>
        )}

        {currentStep.key === "vehicle" && spec && (
          <div>
            <StepHeading
              eyebrow="Vehicle"
              title="Tell us about the vehicle."
              description="Vehicle type is required for this service. Additional details help dispatch plan the approach."
            />
            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <Field label="Vehicle type" error={errors.vehicle_type} required>
                <select
                  className="field-input"
                  value={data.vehicle_type}
                  onChange={(event) =>
                    update("vehicle_type", event.target.value)
                  }
                >
                  <option value="">Choose vehicle type</option>
                  {vehicleTypes.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Vehicle year" error={errors.vehicle_year}>
                <input
                  className="field-input"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="e.g. 2021"
                  value={data.vehicle_year}
                  onChange={(event) =>
                    update("vehicle_year", event.target.value.replace(/\D/g, ""))
                  }
                />
              </Field>
              <Field label="Make">
                <input
                  className="field-input"
                  placeholder="e.g. Toyota"
                  value={data.vehicle_make}
                  onChange={(event) => update("vehicle_make", event.target.value)}
                />
              </Field>
              <Field label="Model">
                <input
                  className="field-input"
                  placeholder="e.g. Camry"
                  value={data.vehicle_model}
                  onChange={(event) =>
                    update("vehicle_model", event.target.value)
                  }
                />
              </Field>
            </div>

            <div className="mt-5">
              <span className="field-label">Vehicle condition</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {vehicleConditions.map(([value, label]) => (
                  <label
                    key={value}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 border p-3.5 text-sm transition",
                      data.vehicle_condition === value
                        ? "border-blue bg-blue/[0.04] text-navy"
                        : "border-line text-slate-600 hover:border-slate-300",
                    )}
                  >
                    <input
                      type="radio"
                      name="vehicle-condition"
                      value={value}
                      checked={data.vehicle_condition === value}
                      onChange={() => update("vehicle_condition", value)}
                      className="h-4 w-4 accent-blue"
                    />
                    {label}
                  </label>
                ))}
              </div>
              <FieldError message={errors.vehicle_condition} />
            </div>

            <div className="mt-5">
              <Field
                label="Vehicle details or damage notes"
                hint="Include clearance, tires, keys, leaks, or anything that affects loading."
              >
                <textarea
                  className="field-input"
                  rows={4}
                  placeholder="Example: low-clearance sedan, front bumper damage, keys available, rolls but does not start."
                  value={data.vehicle_details}
                  onChange={(event) =>
                    update("vehicle_details", event.target.value)
                  }
                />
              </Field>
            </div>
          </div>
        )}

        {currentStep.key === "pickup" && (
          <div>
            <StepHeading
              eyebrow="Pickup"
              title="Where is the vehicle or item?"
              description="Be as precise as possible. Access restrictions and landmarks help dispatch plan the approach."
            />
            <div className="mt-7 space-y-5">
              <Field
                label="Pickup address or location"
                error={errors.pickup_address}
                required
              >
                <input
                  className="field-input"
                  placeholder="Street address, parking level, highway marker, or landmark"
                  autoComplete="street-address"
                  value={data.pickup_address}
                  onChange={(event) =>
                    update("pickup_address", event.target.value)
                  }
                />
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="City" error={errors.pickup_city} required>
                  <input
                    className="field-input"
                    placeholder="e.g. Toronto"
                    autoComplete="address-level2"
                    value={data.pickup_city}
                    onChange={(event) =>
                      update("pickup_city", event.target.value)
                    }
                  />
                </Field>
                <Field label="Postal code">
                  <input
                    className="field-input"
                    placeholder="e.g. M2K 1B9"
                    autoComplete="postal-code"
                    value={data.pickup_postal_code}
                    onChange={(event) =>
                      update("pickup_postal_code", event.target.value)
                    }
                  />
                </Field>
              </div>
              <Field
                label="Access notes"
                hint="Garage height, gate code, soft ground, traffic exposure, or the best entrance."
              >
                <textarea
                  className="field-input"
                  rows={3}
                  placeholder="Example: underground garage with limited clearance; use the south entrance off the laneway."
                  value={data.pickup_notes}
                  onChange={(event) => update("pickup_notes", event.target.value)}
                />
              </Field>
            </div>
          </div>
        )}

        {currentStep.key === "destination" && spec && (
          <div>
            <StepHeading
              eyebrow="Destination"
              title="Where should it go?"
              description="If you do not know yet, select the option below and tell us what you know. Dispatch can discuss the destination with you."
            />
            <button
              type="button"
              onClick={() =>
                update("destination_unknown", !data.destination_unknown)
              }
              aria-pressed={data.destination_unknown}
              className={cn(
                "mt-7 flex w-full items-center justify-between border p-4 text-left transition",
                data.destination_unknown
                  ? "border-blue bg-blue/[0.04]"
                  : "border-line hover:border-slate-300",
              )}
            >
              <span>
                <span className="block text-sm font-semibold text-navy">
                  I don&apos;t know the destination yet
                </span>
                <span className="mt-1 block text-[0.72rem] text-slate-500">
                  Dispatch can discuss options with you.
                </span>
              </span>
              <span
                className={cn(
                  "relative h-6 w-11 shrink-0 rounded-full transition",
                  data.destination_unknown ? "bg-blue" : "bg-slate-300",
                )}
              >
                <span
                  className={cn(
                    "absolute top-1 h-4 w-4 rounded-full bg-white transition",
                    data.destination_unknown ? "left-6" : "left-1",
                  )}
                />
              </span>
            </button>

            {!data.destination_unknown && (
              <div className="mt-6 space-y-5">
                <Field
                  label="Destination address or facility"
                  error={errors.destination_address}
                  required
                >
                  <input
                    className="field-input"
                    placeholder="Street address, repair shop, or storage facility"
                    value={data.destination_address}
                    onChange={(event) =>
                      update("destination_address", event.target.value)
                    }
                  />
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field
                    label="Destination city"
                    error={errors.destination_city}
                    required
                  >
                    <input
                      className="field-input"
                      placeholder="e.g. Mississauga"
                      value={data.destination_city}
                      onChange={(event) =>
                        update("destination_city", event.target.value)
                      }
                    />
                  </Field>
                  <Field label="Postal code">
                    <input
                      className="field-input"
                      placeholder="e.g. L5B 1M2"
                      value={data.destination_postal_code}
                      onChange={(event) =>
                        update("destination_postal_code", event.target.value)
                      }
                    />
                  </Field>
                </div>
              </div>
            )}
          </div>
        )}

        {currentStep.key === "contact" && (
          <div>
            <StepHeading
              eyebrow="Contact"
              title="How can we reach you?"
              description="Use a number you can answer. If someone else is with the vehicle or item, provide their details in the notes."
            />
            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <Field label="Full name" error={errors.customer_name} required>
                <input
                  className="field-input"
                  autoComplete="name"
                  value={data.customer_name}
                  onChange={(event) =>
                    update("customer_name", event.target.value)
                  }
                />
              </Field>
              <Field label="Phone number" error={errors.customer_phone} required>
                <input
                  className="field-input"
                  type="tel"
                  autoComplete="tel"
                  value={data.customer_phone}
                  onChange={(event) =>
                    update("customer_phone", event.target.value)
                  }
                />
              </Field>
            </div>
            <div className="mt-5">
              <Field label="Email address" error={errors.customer_email} required>
                <input
                  className="field-input"
                  type="email"
                  autoComplete="email"
                  placeholder="For the request reference and updates"
                  value={data.customer_email}
                  onChange={(event) =>
                    update("customer_email", event.target.value)
                  }
                />
              </Field>
            </div>
            <div className="mt-5">
              <Field
                label="Additional notes"
                hint="Other contacts, hazards, access instructions, or anything dispatch should know."
              >
                <textarea
                  className="field-input"
                  rows={4}
                  value={data.customer_notes}
                  onChange={(event) =>
                    update("customer_notes", event.target.value)
                  }
                />
              </Field>
            </div>
          </div>
        )}

        {currentStep.key === "schedule" && (
          <div>
            <StepHeading
              eyebrow="Schedule"
              title="When do you need help?"
              description="Immediate requests are reviewed as soon as possible. They are not automatically dispatched."
            />
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                {
                  value: "immediate" as const,
                  title: "As soon as possible",
                  body: "For a current breakdown or roadside issue.",
                },
                {
                  value: "scheduled" as const,
                  title: "Scheduled service",
                  body: "Choose a preferred date and time window.",
                },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => update("request_type", option.value)}
                  className={cn(
                    "border p-4 text-left transition",
                    data.request_type === option.value
                      ? "border-blue bg-blue/[0.04] ring-1 ring-blue"
                      : "border-line hover:border-slate-300",
                  )}
                >
                  <span className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-navy">
                      {option.title}
                    </span>
                    <span
                      className={cn(
                        "grid h-5 w-5 place-items-center rounded-full border",
                        data.request_type === option.value
                          ? "border-blue bg-blue text-white"
                          : "border-slate-300",
                      )}
                    >
                      {data.request_type === option.value && (
                        <Check className="h-3 w-3" />
                      )}
                    </span>
                  </span>
                  <span className="mt-1.5 block text-[0.72rem] leading-5 text-slate-500">
                    {option.body}
                  </span>
                </button>
              ))}
            </div>

            {data.request_type === "scheduled" && (
              <div className="mt-6 grid gap-5 border border-line bg-mist/60 p-5 sm:grid-cols-2">
                <Field
                  label="Preferred date"
                  error={errors.scheduled_date}
                  required
                >
                  <input
                    type="date"
                    min={todayValue()}
                    className="field-input"
                    value={data.scheduled_date}
                    onChange={(event) =>
                      update("scheduled_date", event.target.value)
                    }
                  />
                </Field>
                <Field
                  label="Preferred time window"
                  error={errors.scheduled_time_window}
                  required
                >
                  <select
                    className="field-input"
                    value={data.scheduled_time_window}
                    onChange={(event) =>
                      update("scheduled_time_window", event.target.value)
                    }
                  >
                    <option value="">Choose a window</option>
                    {timeWindows.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <p className="text-[0.68rem] leading-5 text-slate-500 sm:col-span-2">
                  Date and window are preferences, not confirmed appointment
                  times. Dispatch will confirm scheduling.
                </p>
              </div>
            )}
          </div>
        )}

        {currentStep.key === "review" && spec && (
          <div>
            <StepHeading
              eyebrow="Final step"
              title="Review the request."
              description="Check the details before submitting. You can go back and edit any section."
            />
            <div className="mt-7 divide-y divide-line border-y border-line">
              <ReviewRow
                label="Service"
                value={spec.title}
                onEdit={() => goToStep("service")}
              />
              <ReviewRow
                label="Service details"
                value={formatDetailsForReview(spec, data.service_details)}
                onEdit={() => goToStep("details")}
              />
              {spec.requires_vehicle_type && (
                <ReviewRow
                  label="Vehicle"
                  value={
                    [
                      data.vehicle_year,
                      data.vehicle_make,
                      data.vehicle_model,
                      vehicleTypes.find(
                        ([value]) => value === data.vehicle_type,
                      )?.[1],
                    ]
                      .filter(Boolean)
                      .join(" ") || "Not provided"
                  }
                  onEdit={() => goToStep("vehicle")}
                />
              )}
              <ReviewRow
                label="Pickup"
                value={[
                  data.pickup_address,
                  [data.pickup_city, data.pickup_postal_code]
                    .filter(Boolean)
                    .join(" "),
                ]
                  .filter(Boolean)
                  .join(", ")}
                onEdit={() => goToStep("pickup")}
              />
              {spec.requires_destination && (
                <ReviewRow
                  label="Destination"
                  value={
                    data.destination_unknown
                      ? "Not yet known - dispatch to discuss"
                      : [
                          data.destination_address,
                          [
                            data.destination_city,
                            data.destination_postal_code,
                          ]
                            .filter(Boolean)
                            .join(" "),
                        ]
                          .filter(Boolean)
                          .join(", ")
                  }
                  onEdit={() => goToStep("destination")}
                />
              )}
              <ReviewRow
                label="Contact"
                value={`${data.customer_name} / ${data.customer_phone} / ${data.customer_email}`}
                onEdit={() => goToStep("contact")}
              />
              <ReviewRow
                label="Timing"
                value={
                  data.request_type === "immediate"
                    ? "As soon as possible"
                    : `${data.scheduled_date} / ${
                        timeWindows.find(
                          ([value]) => value === data.scheduled_time_window,
                        )?.[1] || ""
                      }`
                }
                onEdit={() => goToStep("schedule")}
              />
            </div>

            <div className="absolute -left-[9999px]" aria-hidden="true">
              <label htmlFor="request-website">Website</label>
              <input
                id="request-website"
                tabIndex={-1}
                autoComplete="off"
                value={data.company_website}
                onChange={(event) =>
                  update("company_website", event.target.value)
                }
              />
            </div>

            <label className="mt-6 flex cursor-pointer items-start gap-3 text-[0.74rem] leading-6 text-slate-500">
              <input
                type="checkbox"
                checked={data.consent}
                onChange={(event) => update("consent", event.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-blue"
              />
              <span>
                I confirm the information is accurate and agree to the{" "}
                <Link
                  href="/privacy-policy"
                  className="font-semibold text-navy underline decoration-slate-300 underline-offset-2 hover:text-blue"
                >
                  Privacy Policy
                </Link>{" "}
                and to being contacted about this request. I understand this is
                an intake request, not a confirmed booking.{" "}
                <span className="text-blue">*</span>
              </span>
            </label>
            <FieldError message={errors.consent} />

            <div className="mt-6 flex items-start gap-2.5 border border-amber-200 bg-amber-50 p-3.5 text-[0.7rem] leading-5 text-amber-800">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              Submitting does not charge a card or guarantee dispatch. Dispatch
              will confirm availability, equipment, timing, and pricing with
              you.
            </div>

            {formError && (
              <div className="mt-5 flex items-start gap-2.5 border border-red-200 bg-red-50 p-3.5 text-[0.76rem] leading-5 text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {formError}
              </div>
            )}
          </div>
        )}

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          {stepIndex > 0 ? (
            <button
              type="button"
              onClick={previousStep}
              className="btn btn-outline-dark"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          ) : (
            <span className="hidden text-[0.68rem] text-slate-400 sm:block">
              Takes about 3-4 minutes
            </span>
          )}

          {stepIndex < activeSteps.length - 1 ? (
            <button
              type="button"
              onClick={nextStep}
              className="btn btn-primary clip-corner"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submitRequest}
              disabled={submitting}
              className="btn btn-primary clip-corner"
            >
              {submitting ? (
                <>
                  Submitting
                  <Loader2 className="h-4 w-4 animate-spin" />
                </>
              ) : (
                <>
                  Submit request
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function formatDetailsForReview(
  spec: CatalogServiceSpec,
  details: Record<string, string>,
): string {
  const parts: string[] = [];
  for (const [name, definition] of Object.entries(spec.detail_fields)) {
    const raw = (details[name] || "").trim();
    if (!raw) continue;
    const label =
      definition.type === "choice"
        ? definition.choices.find(([value]) => value === raw)?.[1] || raw
        : raw;
    parts.push(`${definition.label}: ${label}`);
  }
  return parts.length ? parts.join("; ") : "No additional details provided";
}

function DetailField({
  name,
  definition,
  value,
  error,
  onChange,
}: {
  name: string;
  definition: FieldDefinition;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const wide =
    definition.type === "text" && definition.max_length >= 300;
  const inputId = `service-detail-${name}`;
  if (definition.type === "choice") {
    return (
      <Field label={definition.label} hint={definition.help_text} error={error} required={definition.required}>
        <select
          id={inputId}
          className="field-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
        >
          <option value="">Choose {definition.label.toLowerCase()}</option>
          {definition.choices.map(([choiceValue, choiceLabel]) => (
            <option key={choiceValue} value={choiceValue}>
              {choiceLabel}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  if (definition.type === "number") {
    return (
      <Field label={definition.label} hint={definition.help_text} error={error} required={definition.required}>
        <input
          id={inputId}
          className="field-input"
          type="number"
          inputMode="decimal"
          step="any"
          min={definition.min_value ?? undefined}
          max={definition.max_value ?? undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
        />
      </Field>
    );
  }
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <Field label={definition.label} hint={definition.help_text} error={error} required={definition.required}>
        {wide ? (
          <textarea
            id={inputId}
            className="field-input"
            rows={3}
            maxLength={definition.max_length}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-invalid={Boolean(error)}
          />
        ) : (
          <input
            id={inputId}
            className="field-input"
            maxLength={definition.max_length}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-invalid={Boolean(error)}
          />
        )}
      </Field>
    </div>
  );
}

function StepHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div>
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="display-title mt-3 text-3xl text-navy sm:text-4xl">
        {title}
      </h2>
      <p className="mt-3 max-w-xl text-[0.84rem] leading-6 text-slate-500">
        {description}
      </p>
    </div>
  );
}

function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="field-label">
        {label} {required && <span className="text-blue">*</span>}
      </span>
      {children}
      {hint && (
        <span className="mt-1.5 block text-[0.66rem] text-slate-400">
          {hint}
        </span>
      )}
      <FieldError message={error} />
    </label>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span className="mt-1.5 flex items-start gap-1.5 text-[0.7rem] leading-5 text-red-600">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {message}
    </span>
  );
}

function ReviewRow({
  label,
  value,
  onEdit,
}: {
  label: string;
  value: string;
  onEdit: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-5 py-4">
      <div>
        <p className="text-[0.58rem] font-bold uppercase tracking-[0.12em] text-slate-400">
          {label}
        </p>
        <p className="mt-1 text-[0.84rem] leading-6 text-slate-700">{value}</p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-blue transition hover:text-blue-dark"
      >
        Edit
      </button>
    </div>
  );
}
