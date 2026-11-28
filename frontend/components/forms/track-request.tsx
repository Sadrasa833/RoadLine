"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock3,
  Loader2,
  MapPin,
  Phone,
  Search,
  Truck,
  UserRound,
} from "lucide-react";

import { PUBLIC_API_URL } from "@/lib/client-api";
import type { TrackingRecord } from "@/lib/types";
import { cn, formatDateTime, humanizeStatus, statusTone } from "@/lib/utils";

const progressSteps = [
  { value: "new", label: "Received" },
  { value: "pending_review", label: "Review" },
  { value: "confirmed", label: "Confirmed" },
  { value: "driver_assigned", label: "Assigned" },
  { value: "en_route", label: "En route" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Complete" },
];

function statusIndex(status: string): number {
  if (status === "quoted") return 1;
  return progressSteps.findIndex((step) => step.value === status);
}

function vehicleLabel(record: TrackingRecord): string {
  return [record.vehicle_year, record.vehicle_make, record.vehicle_model]
    .filter(Boolean)
    .join(" ");
}

export function TrackRequest({
  initialReference = "",
  phone,
}: {
  initialReference?: string;
  phone: string;
}) {
  const [reference, setReference] = useState(initialReference.toUpperCase());
  const [verification, setVerification] = useState("");
  const [record, setRecord] = useState<TrackingRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const lookup = useCallback(
    async (value: string, contact: string) => {
      const clean = value.trim();
      const proof = contact.trim();
      if (!clean) {
        setError("Enter the reference number from your request.");
        return;
      }
      if (!proof) {
        setError(
          "Enter the phone number or email address used on the request to verify access.",
        );
        return;
      }
      setLoading(true);
      setError("");
      setSearched(false);
      setRecord(null);
      try {
        const params = new URLSearchParams({ verification: proof });
        const response = await fetch(
          `${PUBLIC_API_URL}/requests/${encodeURIComponent(clean)}/?${params.toString()}`,
          { headers: { Accept: "application/json" } },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          setError(
            response.status === 404
              ? "No matching request was found. Check the reference, phone number, and email address and try again."
              : data?.error?.message || "The request could not be retrieved.",
          );
          return;
        }
        setRecord(data as TrackingRecord);
      } catch {
        setError(
          "The tracking service could not be reached. Please call dispatch instead.",
        );
      } finally {
        setLoading(false);
        setSearched(true);
      }
    },
    [],
  );

  const currentIndex = record ? statusIndex(record.status) : -1;
  const isCancelled = record?.status === "cancelled";

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void lookup(reference, verification);
        }}
        className="border border-line bg-white p-5 sm:p-7"
      >
        <div className="space-y-4">
          <div>
            <label className="field-label" htmlFor="tracking-reference">
              Request reference
            </label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="tracking-reference"
                value={reference}
                onChange={(event) =>
                  setReference(event.target.value.toUpperCase())
                }
                placeholder="e.g. RDL-2026-ABCDE-12345"
                autoComplete="off"
                spellCheck={false}
                className="field-input pl-11 font-mono tracking-wide"
              />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="tracking-verification">
              Phone number or email on the request
            </label>
            <input
              id="tracking-verification"
              value={verification}
              onChange={(event) => setVerification(event.target.value)}
              placeholder="Last 4 digits of the phone, or the email address"
              autoComplete="off"
              spellCheck={false}
              className="field-input"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary clip-corner w-full sm:w-auto"
          >
            {loading ? (
              <>
                Checking
                <Loader2 className="h-4 w-4 animate-spin" />
              </>
            ) : (
              <>
                Track request
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
        <p className="mt-3 text-[0.68rem] text-slate-400">
          Your reference was shown when the request was submitted. For privacy,
          tracking also requires the phone number or email address on the
          request.
        </p>
      </form>

      {error && (
        <div className="mt-4 flex items-start gap-2.5 border border-red-200 bg-red-50 p-4 text-[0.78rem] leading-5 text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {searched && !record && !error && (
        <div className="mt-4 border border-line bg-white p-8 text-center text-sm text-slate-500">
          No matching request was found.
        </div>
      )}

      {record && (
        <div className="mt-6 overflow-hidden border border-line bg-white">
          <div className="relative bg-navy p-6 text-white sm:p-8">
            <div className="absolute inset-0 blueprint-grid opacity-30" />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[0.6rem] font-bold uppercase tracking-[0.15em] text-orange">
                  {record.service}
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
                  {record.reference}
                </h2>
                <p className="mt-2 text-xs text-white/45">
                  Submitted {formatDateTime(record.created_at)}
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-2 text-[0.68rem] font-bold uppercase tracking-[0.08em] ring-1",
                  isCancelled
                    ? "bg-white/10 text-white ring-white/20"
                    : statusTone[record.status] ||
                        "bg-white/10 text-white ring-white/20",
                )}
              >
                {record.status_display}
              </span>
            </div>
          </div>

          {isCancelled ? (
            <div className="border-b border-line bg-slate-50 p-6 text-center">
              <AlertCircle className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-3 text-sm font-semibold text-navy">
                This request was cancelled.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Contact dispatch if you need to discuss the request or submit a
                new one.
              </p>
            </div>
          ) : (
            <div className="border-b border-line p-6 sm:p-8">
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                Request progress
              </p>
              <div className="mt-6 overflow-x-auto pb-3">
                <div className="flex min-w-[620px] items-start">
                  {progressSteps.map((step, index) => {
                    const complete = index < currentIndex;
                    const current = index === currentIndex;
                    return (
                      <div
                        key={step.value}
                        className="relative flex flex-1 flex-col items-center"
                      >
                        {index > 0 && (
                          <span
                            className={cn(
                              "absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2",
                              index <= currentIndex
                                ? "bg-orange"
                                : "bg-slate-200",
                            )}
                          />
                        )}
                        <span
                          className={cn(
                            "relative z-10 grid h-8 w-8 place-items-center rounded-full border-2 bg-white",
                            complete
                              ? "border-orange bg-orange text-white"
                              : current
                                ? "border-orange text-orange ring-4 ring-orange/10"
                                : "border-slate-200 text-slate-300",
                          )}
                        >
                          {complete ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          )}
                        </span>
                        <span
                          className={cn(
                            "mt-2 text-center text-[0.6rem] font-semibold uppercase tracking-[0.04em]",
                            current
                              ? "text-navy"
                              : complete
                                ? "text-slate-600"
                                : "text-slate-300",
                          )}
                        >
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 bg-mist px-3 py-2.5 text-[0.68rem] text-slate-500">
                <Clock3 className="h-3.5 w-3.5 text-orange" />
                Last updated {formatDateTime(record.updated_at)}
              </div>
            </div>
          )}

          <div className="grid gap-0 sm:grid-cols-2">
            <div className="border-b border-line p-6 sm:border-b-0 sm:border-r">
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                Request details
              </p>
              <div className="mt-4 space-y-4">
                <Detail
                  icon={Truck}
                  label="Vehicle"
                  value={vehicleLabel(record) || humanizeStatus(record.vehicle_type)}
                />
                <Detail
                  icon={MapPin}
                  label="Pickup"
                  value={`${record.pickup_city}${
                    record.destination_city
                      ? ` → ${record.destination_city}`
                      : " · destination to be confirmed"
                  }`}
                />
                <Detail
                  icon={UserRound}
                  label="Contact on file"
                  value={`${record.customer_name} · ${record.customer_phone}`}
                />
                {record.assigned_driver && (
                  <Detail
                    icon={Truck}
                    label="Assigned driver"
                    value={record.assigned_driver.name}
                  />
                )}
                {record.scheduled_date && (
                  <Detail
                    icon={Clock3}
                    label="Scheduled"
                    value={`${record.scheduled_date} · ${record.scheduled_time_window}`}
                  />
                )}
              </div>
            </div>

            <div className="p-6">
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.14em] text-slate-400">
                What to do now
              </p>
              <p className="mt-4 text-[0.8rem] leading-6 text-slate-500">
                Your contact details are masked on this public page. If dispatch
                needs more information, they will use the phone number or email
                provided with the request.
              </p>
              <div className="mt-5 border-t border-line pt-5">
                <p className="text-[0.64rem] font-bold uppercase tracking-[0.1em] text-navy">
                  Need to change something?
                </p>
                <p className="mt-1.5 text-[0.74rem] leading-5 text-slate-500">
                  Call dispatch and have the reference number ready. Do not
                  submit a duplicate request for the same job.
                </p>
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-navy transition hover:text-orange"
                >
                  <Phone className="h-4 w-4 text-orange" />
                  {phone}
                </a>
              </div>
              <Link href="/contact" className="btn btn-outline-dark mt-5 w-full">
                Send a message
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Detail({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Truck;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center bg-mist text-navy">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div>
        <p className="text-[0.56rem] font-bold uppercase tracking-[0.1em] text-slate-400">
          {label}
        </p>
        <p className="mt-0.5 text-[0.8rem] font-medium text-slate-700">{value}</p>
      </div>
    </div>
  );
}
