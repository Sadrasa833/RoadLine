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

type Errors = Partial<Record<keyof FormData | "form", string>>;

const steps = [
  { label: "Service", icon: Truck },
  { label: "Vehicle", icon: ClipboardCheck },
  { label: "Pickup", icon: MapPin },
  { label: "Destination", icon: MapPin },
  { label: "Contact", icon: UserRound },
  { label: "Schedule", icon: CalendarDays },
  { label: "Review", icon: Search },
];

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
  ["morning", "Morning (8 a.m. – 12 p.m.)"],
  ["afternoon", "Afternoon (12 p.m. – 4 p.m.)"],
  ["evening", "Evening (4 p.m. – 8 p.m.)"],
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
        return values.map((item) => `${field.replaceAll("_", " ")}: ${String(item)}`);
      },
    );
  }
  return [];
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
  const [step, setStep] = useState(0);
  const [data, setData] = useState<FormData>({
    service_slug: initialService,
    vehicle_type: "",
    vehicle_make: "",
    vehicle_model: "",
    vehicle_year: "",
    vehicle_condition: "unknown",
    vehicle_details: "",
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
  const [errors, setErrors] = useState<Errors>({});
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

  useEffect(() => {
    if (step > 0 && topRef.current) {
      const top =
        topRef.current.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({ top, behavior: "smooth" });
    }
  }, [step]);

  function update<K extends keyof FormData>(key: K, value: FormData[K]) {
    setData((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  }

  function chooseService(service: ServiceSummary) {
    const inferred: Record<string, string> = {
      "motorcycle-transportation": "motorcycle",
      "rv-transportation": "rv",
      "equipment-transportation": "heavy_equipment",
      "heavy-equipment-transportation": "heavy_equipment",
      "container-transportation": "other",
    };
    setData((current) => ({
      ...current,
      service_slug: service.slug,
      vehicle_type:
        current.vehicle_type || inferred[service.slug] || "",
    }));
    setErrors((current) => ({
      ...current,
      service_slug: undefined,
      form: undefined,
    }));
  }

  function validate(currentStep: number): boolean {
    const next: Errors = {};
    if (currentStep === 0 && !data.service_slug) {
      next.service_slug = "Choose the service that best fits your situation.";
    }
    if (currentStep === 1) {
      if (!data.vehicle_type) next.vehicle_type = "Choose a vehicle type.";
      if (!data.vehicle_condition) {
        next.vehicle_condition = "Choose the vehicle condition.";
      }
      if (data.vehicle_year) {
        const year = Number(data.vehicle_year);
        if (
          !Number.isInteger(year) ||
          year < 1900 ||
          year > new Date().getFullYear() + 1
        ) {
          next.vehicle_year = "Enter a valid four-digit year.";
        }
      }
    }
    if (currentStep === 2) {
      if (!data.pickup_address.trim()) {
        next.pickup_address = "Enter the pickup address or location.";
      }
      if (!data.pickup_city.trim()) {
        next.pickup_city = "Enter the pickup city.";
      }
    }
    if (currentStep === 3 && !data.destination_unknown) {
      if (!data.destination_address.trim()) {
        next.destination_address = "Enter the destination address.";
      }
      if (!data.destination_city.trim()) {
        next.destination_city = "Enter the destination city.";
      }
    }
    if (currentStep === 4) {
      if (!data.customer_name.trim()) {
        next.customer_name = "Enter your name.";
      }
      const digits = data.customer_phone.replace(/\D/g, "");
      if (digits.length < 7) {
        next.customer_phone = "Enter a phone number we can reach.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customer_email)) {
        next.customer_email = "Enter a valid email address.";
      }
    }
    if (currentStep === 5 && data.request_type === "scheduled") {
      if (!data.scheduled_date) {
        next.scheduled_date = "Choose a preferred date.";
      } else if (data.scheduled_date < todayValue()) {
        next.scheduled_date = "The preferred date cannot be in the past.";
      }
      if (!data.scheduled_time_window) {
        next.scheduled_time_window = "Choose a preferred time window.";
      }
    }
    if (currentStep === 6 && !data.consent) {
      next.consent =
        "Please confirm that you agree to the privacy policy and to being contacted.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function nextStep() {
    if (!validate(step)) return;
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  function previousStep() {
    setFormError("");
    setStep((current) => Math.max(current - 1, 0));
  }

  async function submitRequest() {
    if (!validate(6)) return;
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

      const payload: Record<string, unknown> = {
        service_slug: data.service_slug,
        vehicle_type: data.vehicle_type,
        vehicle_make: data.vehicle_make.trim(),
        vehicle_model: data.vehicle_model.trim(),
        vehicle_year: data.vehicle_year ? Number(data.vehicle_year) : null,
        vehicle_condition: data.vehicle_condition,
        vehicle_details: data.vehicle_details.trim(),
        pickup_address: data.pickup_address.trim(),
        pickup_city: data.pickup_city.trim(),
        pickup_postal_code: data.pickup_postal_code.trim(),
        destination_unknown: data.destination_unknown,
        destination_address: data.destination_unknown
          ? ""
          : data.destination_address.trim(),
        destination_city: data.destination_unknown
          ? ""
          : data.destination_city.trim(),
        destination_postal_code: data.destination_unknown
          ? ""
          : data.destination_postal_code.trim(),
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
          : "The request could not be submitted. Please call dispatch instead.",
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
          <p className="mt-6 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-orange">
            Request received
          </p>
          <h2 className="display-title mt-3 text-4xl text-navy sm:text-5xl">
            Keep this reference.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-600">
            Your request has been submitted for dispatch review. This is not yet
            a confirmed booking. A dispatcher will contact you to confirm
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
              {receipt.service} · {receipt.status_display}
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
              Call dispatch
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
                  <span className="font-display text-sm font-bold text-orange">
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

  return (
    <div ref={topRef} className="border border-line bg-white">
      <div className="border-b border-line bg-mist/60 px-5 py-4 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-slate-400">
            Step {step + 1} of {steps.length}
          </p>
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-navy">
            {steps[step].label}
          </p>
        </div>
        <div className="mt-3 flex gap-1">
          {steps.map((item, index) => (
            <button
              key={item.label}
              type="button"
              disabled={index > step}
              onClick={() => index < step && setStep(index)}
              aria-label={`Go to ${item.label} step`}
              className={cn(
                "h-1.5 flex-1 transition",
                index < step
                  ? "cursor-pointer bg-orange hover:bg-orange-dark"
                  : index === step
                    ? "bg-navy"
                    : "bg-slate-200",
              )}
            />
          ))}
        </div>
        <div className="mt-3 hidden items-center justify-between gap-1 sm:flex">
          {steps.map((item, index) => (
            <span
              key={item.label}
              className={cn(
                "text-[0.55rem] font-bold uppercase tracking-[0.06em]",
                index === step
                  ? "text-navy"
                  : index < step
                    ? "text-orange"
                    : "text-slate-300",
              )}
            >
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className="p-5 sm:p-8">
        {step === 0 && (
          <div>
            <StepHeading
              eyebrow="Step one"
              title="What kind of help do you need?"
              description="Choose the closest match. Dispatch will confirm the right service after reviewing the details."
            />
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {services.map((service) => (
                <button
                  key={service.slug}
                  type="button"
                  onClick={() => chooseService(service)}
                  className={cn(
                    "group flex items-start gap-3.5 border p-4 text-left transition",
                    data.service_slug === service.slug
                      ? "border-orange bg-orange/[0.04] ring-1 ring-orange"
                      : "border-line hover:border-slate-300 hover:bg-mist/50",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center transition",
                      data.service_slug === service.slug
                        ? "bg-orange text-white"
                        : "bg-mist text-navy group-hover:bg-white",
                    )}
                  >
                    <ServiceIcon name={service.icon} className="h-4 w-4" />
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
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
                  )}
                </button>
              ))}
            </div>
            <FieldError message={errors.service_slug} />
          </div>
        )}

        {step === 1 && (
          <div>
            <StepHeading
              eyebrow="Step two"
              title="Tell us about the vehicle."
              description="Condition and loading details change the equipment and approach."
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
                  onChange={(event) => update("vehicle_model", event.target.value)}
                />
              </Field>
            </div>

            <div className="mt-5">
              <span className="field-label">
                Vehicle condition <span className="text-orange">*</span>
              </span>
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

        {step === 2 && (
          <div>
            <StepHeading
              eyebrow="Step three"
              title="Where is the vehicle?"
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
                    placeholder="e.g. M5H 2N2"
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
                  placeholder="Example: underground garage with 6'8 clearance; use the south entrance off the laneway."
                  value={data.pickup_notes}
                  onChange={(event) => update("pickup_notes", event.target.value)}
                />
              </Field>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <StepHeading
              eyebrow="Step four"
              title="Where should it go?"
              description="If you do not know yet, that is common. Dispatch can help identify a repair facility or storage option."
            />
            <button
              type="button"
              onClick={() =>
                update("destination_unknown", !data.destination_unknown)
              }
              className={cn(
                "mt-7 flex w-full items-center justify-between border p-4 text-left transition",
                data.destination_unknown
                  ? "border-orange bg-orange/[0.04]"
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
                  data.destination_unknown ? "bg-orange" : "bg-slate-300",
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

        {step === 4 && (
          <div>
            <StepHeading
              eyebrow="Step five"
              title="How can dispatch reach you?"
              description="Use a number you can answer. If someone else is with the vehicle, provide their details in the notes."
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
                  placeholder="e.g. 416-555-0123"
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

        {step === 5 && (
          <div>
            <StepHeading
              eyebrow="Step six"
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
                      ? "border-orange bg-orange/[0.04] ring-1 ring-orange"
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
                          ? "border-orange bg-orange text-white"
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

        {step === 6 && (
          <div>
            <StepHeading
              eyebrow="Final step"
              title="Review the request."
              description="Check the details before submitting. You can go back and edit any section."
            />
            <div className="mt-7 divide-y divide-line border-y border-line">
              <ReviewRow
                label="Service"
                value={selectedService?.title || "Not selected"}
                onEdit={() => setStep(0)}
              />
              <ReviewRow
                label="Vehicle"
                value={[
                  data.vehicle_year,
                  data.vehicle_make,
                  data.vehicle_model,
                  vehicleTypes.find(([value]) => value === data.vehicle_type)?.[1],
                ]
                  .filter(Boolean)
                  .join(" ")}
                onEdit={() => setStep(1)}
              />
              <ReviewRow
                label="Condition"
                value={
                  vehicleConditions.find(
                    ([value]) => value === data.vehicle_condition,
                  )?.[1] || "Not selected"
                }
                onEdit={() => setStep(1)}
              />
              <ReviewRow
                label="Pickup"
                value={`${data.pickup_address}, ${data.pickup_city} ${data.pickup_postal_code}`}
                onEdit={() => setStep(2)}
              />
              <ReviewRow
                label="Destination"
                value={
                  data.destination_unknown
                    ? "Not yet known — dispatch to discuss"
                    : `${data.destination_address}, ${data.destination_city} ${data.destination_postal_code}`
                }
                onEdit={() => setStep(3)}
              />
              <ReviewRow
                label="Contact"
                value={`${data.customer_name} · ${data.customer_phone} · ${data.customer_email}`}
                onEdit={() => setStep(4)}
              />
              <ReviewRow
                label="Timing"
                value={
                  data.request_type === "immediate"
                    ? "As soon as possible"
                    : `${data.scheduled_date} · ${
                        timeWindows.find(
                          ([value]) => value === data.scheduled_time_window,
                        )?.[1] || ""
                      }`
                }
                onEdit={() => setStep(5)}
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
                  className="font-semibold text-navy underline decoration-slate-300 underline-offset-2 hover:text-orange"
                >
                  Privacy Policy
                </Link>{" "}
                and to being contacted about this request. I understand this is
                an intake request, not a confirmed booking.{" "}
                <span className="text-orange">*</span>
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
          {step > 0 ? (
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
              Takes about 3–4 minutes
            </span>
          )}

          {step < steps.length - 1 ? (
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
        {label} {required && <span className="text-orange">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-[0.66rem] text-slate-400">{hint}</span>}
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
        className="shrink-0 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-blue transition hover:text-orange"
      >
        Edit
      </button>
    </div>
  );
}
