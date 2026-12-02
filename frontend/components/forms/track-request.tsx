"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clock3,
  KeyRound,
  Loader2,
  MailCheck,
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

export function TrackRequest({
  initialReference = "",
  phone,
}: {
  initialReference?: string;
  phone: string;
}) {
  const [reference, setReference] = useState(initialReference.toUpperCase());
  const [code, setCode] = useState("");
  const [record, setRecord] = useState<TrackingRecord | null>(null);
  const [codeRequested, setCodeRequested] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const requestCode = useCallback(async (value: string) => {
    const clean = value.trim();
    if (!clean) {
      setError("Enter the reference number from your request.");
      return;
    }
    setSendingCode(true);
    setError("");
    setNotice("");
    setRecord(null);
    try {
      const response = await fetch(
        `${PUBLIC_API_URL}/requests/${encodeURIComponent(clean)}/verification/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: "{}",
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(
          data?.error?.message ||
            "A verification code could not be requested. Please try again shortly.",
        );
        return;
      }
      setCodeRequested(true);
      setCode("");
      setNotice(
        data?.message ||
          "If a request matches that reference, a verification code has been sent to the email address on file.",
      );
    } catch {
      setError(
        "The tracking service could not be reached. Please call dispatch instead.",
      );
    } finally {
      setSendingCode(false);
    }
  }, []);

  const verifyCode = useCallback(async () => {
    const clean = reference.trim();
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the six-digit verification code from your email.");
      return;
    }
    setVerifying(true);
    setError("");
    try {
      const response = await fetch(
        `${PUBLIC_API_URL}/requests/${encodeURIComponent(clean)}/verify/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ code: code.trim() }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(
          data?.error?.message ||
            "The verification code is invalid or has expired.",
        );
        return;
      }
      setRecord(data as TrackingRecord);
      setNotice("");
    } catch {
      setError(
        "The tracking service could not be reached. Please call dispatch instead.",
      );
    } finally {
      setVerifying(false);
    }
  }, [code, reference]);

  const resetLookup = useCallback(() => {
    setCodeRequested(false);
    setCode("");
    setRecord(null);
    setError("");
    setNotice("");
  }, []);

  const currentIndex = record ? statusIndex(record.status) : -1;
  const isCancelled = record?.status === "cancelled";

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (codeRequested) {
            void verifyCode();
          } else {
            void requestCode(reference);
          }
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
                onChange={(event) => {
                  setReference(event.target.value.toUpperCase());
                  if (codeRequested) resetLookup();
                }}
                placeholder="e.g. RDL-2026-ABCDE-12345"
                autoComplete="off"
                spellCheck={false}
                readOnly={codeRequested}
                className="field-input pl-11 font-mono tracking-wide"
              />
            </div>
          </div>

          {codeRequested ? (
            <>
              <div>
                <label className="field-label" htmlFor="tracking-code">
                  Verification code
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="tracking-code"
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="Six-digit code from your email"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    spellCheck={false}
                    className="field-input pl-11 font-mono tracking-[0.3em]"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="submit"
                  disabled={verifying}
                  className="btn btn-primary clip-corner w-full sm:w-auto"
                >
                  {verifying ? (
                    <>
                      Verifying
                      <Loader2 className="h-4 w-4 animate-spin" />
                    </>
                  ) : (
                    <>
                      Verify and view request
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void requestCode(reference)}
                  disabled={sendingCode || verifying}
                  className="btn btn-outline-dark w-full sm:w-auto"
                >
                  {sendingCode ? "Sending" : "Resend code"}
                </button>
                <button
                  type="button"
                  onClick={resetLookup}
                  className="text-xs font-semibold text-slate-500 underline-offset-4 hover:text-navy hover:underline"
                >
                  Use a different reference
                </button>
              </div>
            </>
          ) : (
            <button
              type="submit"
              disabled={sendingCode}
              className="btn btn-primary clip-corner w-full sm:w-auto"
            >
              {sendingCode ? (
                <>
                  Sending code
                  <Loader2 className="h-4 w-4 animate-spin" />
                </>
              ) : (
                <>
                  Send verification code
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
        <p className="mt-3 text-[0.68rem] text-slate-400">
          {codeRequested
            ? "Enter the six-digit code sent to the email address on file. The code expires after a short period and can be used once."
            : "For privacy, we email a short-lived verification code to the address on the request. The response is the same whether or not the reference exists."}
        </p>
      </form>

      {notice && (
        <div className="mt-4 flex items-start gap-2.5 border border-emerald-200 bg-emerald-50 p-4 text-[0.78rem] leading-5 text-emerald-800">
          <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2.5 border border-red-200 bg-red-50 p-4 text-[0.78rem] leading-5 text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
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
                  value={humanizeStatus(record.vehicle_type)}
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
