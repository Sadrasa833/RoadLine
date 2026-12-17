"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock3,
  Copy,
  DollarSign,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Send,
  Truck,
  UserRound,
  UsersRound,
} from "lucide-react";

import { StatusBadge } from "@/components/admin/status-badge";
import {
  ApiError,
  adminFetch,
  apiErrorMessage,
} from "@/lib/client-api";
import type {
  AdminDriver,
  AdminQuote,
  AdminRequest,
  AdminVehicle,
  Paginated,
} from "@/lib/types";
import {
  cn,
  formatDate,
  formatDateTime,
  formatMoney,
  humanizeStatus,
} from "@/lib/utils";
import { getCatalogService } from "@/lib/catalog";

type DetailForm = {
  priority: string;
  estimated_price: string;
  final_price: string;
  customer_notes: string;
  internal_notes: string;
};

function formFromRequest(request: AdminRequest): DetailForm {
  return {
    priority: request.priority || "normal",
    estimated_price: request.estimated_price || "",
    final_price: request.final_price || "",
    customer_notes: request.customer_notes || "",
    internal_notes: request.internal_notes || "",
  };
}

function DetailItem({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ElementType;
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-[0.56rem] font-bold uppercase tracking-[0.1em] text-slate-400">
        {Icon && <Icon className="h-3 w-3" />}
        {label}
      </p>
      <div className="mt-1.5 text-[0.8rem] leading-6 text-slate-700">
        {value || <span className="text-slate-300">Not provided</span>}
      </div>
    </div>
  );
}

export default function AdminRequestDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();

  const [request, setRequest] = useState<AdminRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const [detailForm, setDetailForm] = useState<DetailForm>({
    priority: "normal",
    estimated_price: "",
    final_price: "",
    customer_notes: "",
    internal_notes: "",
  });
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  const [selectedStatus, setSelectedStatus] = useState("");
  const [transitionNote, setTransitionNote] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");
  const [transitioning, setTransitioning] = useState(false);
  const [transitionError, setTransitionError] = useState("");

  const [drivers, setDrivers] = useState<AdminDriver[]>([]);
  const [vehicles, setVehicles] = useState<AdminVehicle[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState("");
  const [assignmentNote, setAssignmentNote] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");

  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteAmount, setQuoteAmount] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [savingQuote, setSavingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const loadDetail = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const result = await adminFetch<AdminRequest>(
          `/admin/requests/${id}/`,
        );
        setRequest(result);
        setDetailForm(formFromRequest(result));
        setSelectedStatus("");
        setTransitionNote("");
        setCancellationReason("");
      } catch (caught) {
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/admin/login");
          return;
        }
        setError(apiErrorMessage(caught, "The request could not be loaded."));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id, router],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadDetail(false);
  }, [loadDetail]);

  const assignmentEligible =
    request?.status === "confirmed" || request?.status === "driver_assigned";

  useEffect(() => {
    if (!request || !assignmentEligible) return;
    let ignore = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResourcesLoading(true);
    setAssignmentError("");
    Promise.all([
      adminFetch<Paginated<AdminDriver>>(
        "/admin/drivers/?availability=available&employment_status=active&page_size=100",
      ),
      adminFetch<Paginated<AdminVehicle>>(
        "/admin/vehicles/?availability=available&is_active=true&page_size=100",
      ),
    ])
      .then(([driverResult, vehicleResult]) => {
        if (ignore) return;
        setDrivers(driverResult.results);
        setVehicles(vehicleResult.results);
      })
      .catch((caught) => {
        if (ignore) return;
        setAssignmentError(
          apiErrorMessage(caught, "Available resources could not be loaded."),
        );
      })
      .finally(() => {
        if (!ignore) setResourcesLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [request, assignmentEligible]);

  const transitions = (request?.available_transitions || [])
    .filter((transition) => transition.value !== "driver_assigned")
    .sort((left, right) => {
      if (left.value === "cancelled") return 1;
      if (right.value === "cancelled") return -1;
      return 0;
    });
  const activeTransition = selectedStatus || transitions[0]?.value || "";
  const activeTransitionLabel =
    transitions.find((item) => item.value === activeTransition)?.label ||
    "Select next status";

  async function copyReference() {
    if (!request) return;
    try {
      await navigator.clipboard.writeText(request.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function saveDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!request) return;
    setSavingDetails(true);
    setDetailsError("");
    setMessage("");
    try {
      await adminFetch(`/admin/requests/${request.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          priority: detailForm.priority,
          estimated_price: detailForm.estimated_price || null,
          final_price: detailForm.final_price || null,
          customer_notes: detailForm.customer_notes,
          internal_notes: detailForm.internal_notes,
        }),
      });
      await loadDetail(true);
      setMessage("Request record updated.");
    } catch (caught) {
      setDetailsError(apiErrorMessage(caught, "Changes could not be saved."));
    } finally {
      setSavingDetails(false);
    }
  }

  async function submitTransition(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!request || !activeTransition) return;
    setTransitioning(true);
    setTransitionError("");
    setMessage("");
    try {
      const updated = await adminFetch<AdminRequest>(
        `/admin/requests/${request.id}/transition/`,
        {
          method: "POST",
          body: JSON.stringify({
            to_status: activeTransition,
            note: transitionNote,
            cancellation_reason:
              activeTransition === "cancelled" ? cancellationReason : "",
          }),
        },
      );
      setRequest(updated);
      setDetailForm(formFromRequest(updated));
      setSelectedStatus("");
      setTransitionNote("");
      setCancellationReason("");
      setMessage(`Status changed to ${humanizeStatus(updated.status)}.`);
    } catch (caught) {
      setTransitionError(
        apiErrorMessage(caught, "The status could not be changed."),
      );
    } finally {
      setTransitioning(false);
    }
  }

  async function submitAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!request) return;
    if (!selectedDriver || !selectedVehicle) {
      setAssignmentError("Choose both a driver and a vehicle.");
      return;
    }
    setAssigning(true);
    setAssignmentError("");
    setMessage("");
    try {
      const updated = await adminFetch<AdminRequest>(
        `/admin/requests/${request.id}/assign-driver/`,
        {
          method: "POST",
          body: JSON.stringify({
            driver_id: selectedDriver,
            vehicle_id: selectedVehicle,
            note: assignmentNote,
          }),
        },
      );
      setRequest(updated);
      setDetailForm(formFromRequest(updated));
      setSelectedStatus("");
      setTransitionNote("");
      setCancellationReason("");
      setSelectedDriver("");
      setSelectedVehicle("");
      setAssignmentNote("");
      setMessage("Driver and vehicle assigned.");
    } catch (caught) {
      setAssignmentError(
        apiErrorMessage(caught, "The assignment could not be saved."),
      );
    } finally {
      setAssigning(false);
    }
  }

  async function addQuote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!request) return;
    setSavingQuote(true);
    setQuoteError("");
    setMessage("");
    try {
      await adminFetch<AdminQuote>(
        `/admin/requests/${request.id}/quotes/`,
        {
          method: "POST",
          body: JSON.stringify({
            amount: quoteAmount,
            notes: quoteNotes,
            status: "draft",
            currency: "CAD",
          }),
        },
      );
      setQuoteAmount("");
      setQuoteNotes("");
      setQuoteOpen(false);
      await loadDetail(true);
      setMessage("Quote version created.");
    } catch (caught) {
      setQuoteError(apiErrorMessage(caught, "The quote could not be created."));
    } finally {
      setSavingQuote(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-8 w-36 animate-pulse bg-slate-200" />
        <div className="h-40 animate-pulse border border-slate-200 bg-white" />
        <div className="grid gap-5 xl:grid-cols-[1.55fr_0.85fr]">
          <div className="h-96 animate-pulse border border-slate-200 bg-white" />
          <div className="h-72 animate-pulse border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="border border-red-200 bg-white p-10 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
        <h1 className="mt-4 font-display text-2xl font-bold uppercase text-navy">
          Request unavailable
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{error}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={() => loadDetail(false)} className="btn btn-dark">
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
          <Link href="/admin/requests" className="btn btn-outline-dark">
            <ArrowLeft className="h-4 w-4" />
            All requests
          </Link>
        </div>
      </div>
    );
  }

  const vehicleDescription =
    [request.vehicle_year, request.vehicle_make, request.vehicle_model]
      .filter(Boolean)
      .join(" ") || humanizeStatus(request.vehicle_type || "");
  const hasDestination = Boolean(
    request.destination_address ||
      request.destination_city ||
      request.destination_postal_code,
  );
  const catalogSpec = getCatalogService(request.service_slug || "");
  const serviceDetails = Object.entries(request.service_details || {}).filter(
    ([, value]) => value !== null && value !== undefined && String(value).trim(),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/requests"
          className="inline-flex items-center gap-2 text-[0.64rem] font-bold uppercase tracking-[0.08em] text-slate-500 transition hover:text-navy"
        >
          <ArrowLeft className="h-4 w-4" />
          All requests
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => loadDetail(false)}
            className="btn btn-outline-dark min-h-9 px-3 py-2 text-[0.62rem]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link
            href={`/track?reference=${encodeURIComponent(request.reference)}`}
            target="_blank"
            className="btn btn-outline-dark min-h-9 px-3 py-2 text-[0.62rem]"
          >
            Customer view
          </Link>
        </div>
      </div>

      {(message || detailsError) && (
        <div
          className={cn(
            "flex items-center gap-2 border px-4 py-3 text-xs",
            detailsError
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700",
          )}
        >
          {detailsError ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          {detailsError || message}
        </div>
      )}

      <section className="relative overflow-hidden border border-slate-200 bg-white">
        <div className="absolute inset-y-0 left-0 w-1 bg-blue" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyReference}
                  className="inline-flex items-center gap-2 font-mono text-sm font-bold text-blue transition hover:text-blue"
                  title="Copy reference"
                >
                  {request.reference}
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 opacity-40" />
                  )}
                </button>
                <StatusBadge status={request.status} label={request.status_display} />
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[0.58rem] font-bold uppercase tracking-[0.07em] ring-1",
                    request.priority === "urgent"
                      ? "bg-red-50 text-red-700 ring-red-200"
                      : request.priority === "high"
                        ? "bg-blue/10 text-blue ring-blue/20"
                        : "bg-slate-100 text-slate-500 ring-slate-200",
                  )}
                >
                  {request.priority_display || humanizeStatus(request.priority)}
                </span>
              </div>
              <h2 className="mt-3 font-display text-3xl font-bold uppercase leading-tight text-navy sm:text-4xl">
                {request.service}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {request.service_category_label && (
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[0.56rem] font-bold uppercase tracking-[0.07em] ring-1",
                      request.service_is_legacy
                        ? "bg-amber-50 text-amber-800 ring-amber-200"
                        : "bg-blue-tint text-blue ring-blue/20",
                    )}
                  >
                    {request.service_category_label}
                  </span>
                )}
                {request.service_is_legacy && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[0.56rem] font-bold uppercase tracking-[0.07em] text-amber-800 ring-1 ring-amber-200">
                    Legacy service record
                  </span>
                )}
                {request.service_slug && (
                  <span className="font-mono text-[0.6rem] text-slate-400">
                    {request.service_slug}
                  </span>
                )}
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.68rem] text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5" />
                  Received {formatDateTime(request.created_at)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ClipboardList className="h-3.5 w-3.5" />
                  {humanizeStatus(request.request_type)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" />
                  Source: {request.source || "website"}
                </span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 lg:min-w-[300px] lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div>
                <p className="text-[0.54rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  Estimated
                </p>
                <p className="mt-1 font-display text-xl font-bold text-navy">
                  {formatMoney(request.estimated_price, request.currency)}
                </p>
              </div>
              <div>
                <p className="text-[0.54rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  Final
                </p>
                <p className="mt-1 font-display text-xl font-bold text-navy">
                  {formatMoney(request.final_price, request.currency)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.85fr)]">
        <div className="space-y-5">
          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-navy">Customer & contact</h3>
            </div>
            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <DetailItem
                label="Customer"
                value={request.customer_name}
                icon={UserRound}
              />
              <DetailItem
                label="Phone"
                icon={Phone}
                value={
                  <a
                    href={`tel:${request.customer_phone}`}
                    className="text-blue hover:underline"
                  >
                    {request.customer_phone}
                  </a>
                }
              />
              <DetailItem
                label="Email"
                icon={Mail}
                value={
                  <a
                    href={`mailto:${request.customer_email}`}
                    className="break-all text-blue hover:underline"
                  >
                    {request.customer_email}
                  </a>
                }
              />
              <DetailItem
                label="Schedule"
                icon={CalendarDays}
                value={
                  request.request_type === "scheduled"
                    ? `${formatDate(request.scheduled_date)} · ${
                        request.scheduled_time_window
                          ? humanizeStatus(request.scheduled_time_window)
                          : "Window not set"
                      }`
                    : "Immediate / as soon as possible"
                }
              />
            </div>
          </section>

          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-navy">Route & service details</h3>
            </div>
            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <div className="border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-[0.56rem] font-bold uppercase tracking-[0.1em] text-blue">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue" />
                  Pickup
                </p>
                <p className="mt-2 text-sm font-semibold text-navy">
                  {request.pickup_address}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {request.pickup_city}
                  {request.pickup_postal_code
                    ? `, ${request.pickup_postal_code}`
                    : ""}
                </p>
              </div>
              <div className="border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-[0.56rem] font-bold uppercase tracking-[0.1em] text-blue">
                  <MapPin className="h-3 w-3" />
                  Destination
                </p>
                {request.destination_unknown || !hasDestination ? (
                  <p className="mt-2 text-sm font-semibold text-slate-500">
                    {request.destination_unknown
                      ? "Destination not set"
                      : "Not provided for this service"}
                  </p>
                ) : (
                  <>
                    <p className="mt-2 text-sm font-semibold text-navy">
                      {request.destination_address || "Not provided"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {request.destination_city}
                      {request.destination_postal_code
                        ? `, ${request.destination_postal_code}`
                        : ""}
                    </p>
                  </>
                )}
              </div>
              {(vehicleDescription || request.vehicle_details) && (
                <DetailItem
                  label="Vehicle"
                  icon={Truck}
                  value={
                    <>
                      {vehicleDescription}
                      {request.vehicle_condition && (
                        <p className="mt-1 text-xs text-slate-400">
                          Condition:{" "}
                          {humanizeStatus(request.vehicle_condition)}
                        </p>
                      )}
                    </>
                  }
                />
              )}
              {request.vehicle_details && (
                <DetailItem
                  label="Vehicle details"
                  value={request.vehicle_details}
                />
              )}
            </div>
            <div className="border-t border-slate-200 px-5 py-4">
              <p className="text-[0.56rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                Service-specific fields
              </p>
              {serviceDetails.length > 0 ? (
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  {serviceDetails.map(([key, value]) => {
                    const label =
                      catalogSpec?.detail_fields[key]?.label ||
                      humanizeStatus(key);
                    return (
                      <div
                        key={key}
                        className="border border-slate-100 bg-slate-50/60 p-3"
                      >
                        <dt className="text-[0.58rem] font-bold uppercase tracking-[0.08em] text-slate-400">
                          {label}
                        </dt>
                        <dd className="mt-1 whitespace-pre-wrap text-xs font-medium text-navy">
                          {String(value)}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              ) : (
                <p className="mt-2 text-xs text-slate-400">
                  No condition-specific service fields were recorded for this
                  request.
                </p>
              )}
            </div>
          </section>

          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-navy">Notes</h3>
            </div>
            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <DetailItem
                label="Customer notes"
                value={
                  <span className="whitespace-pre-wrap">
                    {request.customer_notes}
                  </span>
                }
              />
              <DetailItem
                label="Internal notes"
                value={
                  <span className="whitespace-pre-wrap">
                    {request.internal_notes}
                  </span>
                }
              />
            </div>
            {request.cancellation_reason && (
              <div className="border-t border-red-100 bg-red-50/60 px-5 py-4">
                <p className="text-[0.56rem] font-bold uppercase tracking-[0.1em] text-red-500">
                  Cancellation reason
                </p>
                <p className="mt-1 text-xs leading-5 text-red-700">
                  {request.cancellation_reason}
                </p>
              </div>
            )}
          </section>

          <section className="border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-navy">Quotes</h3>
                <p className="mt-0.5 text-[0.62rem] text-slate-400">
                  Each submission creates a numbered version.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuoteOpen((value) => !value)}
                className="inline-flex items-center gap-1 text-[0.62rem] font-bold uppercase tracking-[0.06em] text-blue hover:text-blue"
              >
                <Plus className="h-3.5 w-3.5" />
                New quote
              </button>
            </div>

            {quoteOpen && (
              <form
                onSubmit={addQuote}
                className="space-y-3 border-b border-slate-200 bg-slate-50 p-5"
              >
                <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                  <div>
                    <label className="field-label" htmlFor="quote-amount">
                      Amount (CAD)
                    </label>
                    <input
                      id="quote-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={quoteAmount}
                      onChange={(event) => setQuoteAmount(event.target.value)}
                      className="field-input min-h-10 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="quote-notes">
                      Notes
                    </label>
                    <input
                      id="quote-notes"
                      value={quoteNotes}
                      onChange={(event) => setQuoteNotes(event.target.value)}
                      className="field-input min-h-10 py-2 text-xs"
                      placeholder="Scope or pricing notes"
                    />
                  </div>
                </div>
                {quoteError && (
                  <p className="text-xs text-red-600">{quoteError}</p>
                )}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingQuote}
                    className="btn btn-dark min-h-9 px-3 py-2 text-[0.62rem]"
                  >
                    {savingQuote ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <DollarSign className="h-3.5 w-3.5" />
                    )}
                    Create draft quote
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuoteOpen(false)}
                    className="btn btn-outline-dark min-h-9 px-3 py-2 text-[0.62rem]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-100">
              {request.quotes && request.quotes.length > 0 ? (
                request.quotes.map((quote) => (
                  <div
                    key={quote.id}
                    className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-xs font-semibold text-navy">
                        Version {quote.version} ·{" "}
                        {formatMoney(quote.amount, quote.currency)}
                      </p>
                      <p className="mt-0.5 text-[0.62rem] text-slate-400">
                        {humanizeStatus(quote.status)} ·{" "}
                        {formatDateTime(quote.created_at)}
                        {quote.notes ? ` · ${quote.notes}` : ""}
                      </p>
                    </div>
                    <span className="text-[0.58rem] font-bold uppercase tracking-[0.08em] text-slate-400">
                      {quote.created_by_name}
                    </span>
                  </div>
                ))
              ) : (
                <p className="px-5 py-8 text-center text-xs text-slate-400">
                  No quotes have been prepared for this request.
                </p>
              )}
            </div>
          </section>

          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-navy">Activity history</h3>
            </div>
            <div className="p-5">
              {request.timeline && request.timeline.length > 0 ? (
                <ol className="relative ml-2 border-l border-slate-200">
                  {request.timeline.map((entry) => (
                    <li key={entry.id} className="relative pb-6 pl-6 last:pb-0">
                      <span className="absolute -left-[4.5px] top-1 h-2 w-2 rounded-full border-2 border-white bg-blue ring-1 ring-blue" />
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={entry.to_status} />
                        <span className="text-[0.62rem] text-slate-400">
                          {formatDateTime(entry.created_at)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[0.66rem] text-slate-500">
                        Updated by {entry.changed_by_name || "System"}
                      </p>
                      {entry.note && (
                        <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                          {entry.note}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-slate-400">
                  No status history recorded.
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-navy">Workflow</h3>
              <p className="mt-0.5 text-[0.62rem] text-slate-400">
                Current status:{" "}
                <span className="font-semibold text-navy">
                  {request.status_display || humanizeStatus(request.status)}
                </span>
              </p>
            </div>
            {transitions.length > 0 ? (
              <form onSubmit={submitTransition} className="space-y-3 p-5">
                <div>
                  <label className="field-label" htmlFor="next-status">
                    Next status
                  </label>
                  <div className="relative">
                    <select
                      id="next-status"
                      value={activeTransition}
                      onChange={(event) => setSelectedStatus(event.target.value)}
                      className="field-input min-h-10 appearance-none py-2 pr-9 text-xs"
                    >
                      {transitions.map((transition) => (
                        <option key={transition.value} value={transition.value}>
                          {transition.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>
                {activeTransition === "cancelled" && (
                  <div>
                    <label className="field-label" htmlFor="cancel-reason">
                      Cancellation reason
                    </label>
                    <textarea
                      id="cancel-reason"
                      rows={2}
                      required
                      value={cancellationReason}
                      onChange={(event) =>
                        setCancellationReason(event.target.value)
                      }
                      className="field-input text-xs"
                    />
                  </div>
                )}
                <div>
                  <label className="field-label" htmlFor="transition-note">
                    Note to history{" "}
                    <span className="font-normal text-slate-400">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    id="transition-note"
                    rows={2}
                    value={transitionNote}
                    onChange={(event) => setTransitionNote(event.target.value)}
                    className="field-input text-xs"
                    placeholder="Customer confirmed by phone..."
                  />
                </div>
                {activeTransition === "completed" && !request.final_price && (
                  <p className="border border-amber-200 bg-amber-50 p-2.5 text-[0.62rem] leading-5 text-amber-700">
                    Record the final price in the request record before marking
                    this job complete.
                  </p>
                )}
                {transitionError && (
                  <p className="border border-red-200 bg-red-50 p-2.5 text-[0.68rem] leading-5 text-red-700">
                    {transitionError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={transitioning || !activeTransition}
                  className="btn btn-primary clip-corner w-full min-h-10 py-2.5 text-[0.66rem]"
                >
                  {transitioning ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Move to {activeTransitionLabel}
                </button>
              </form>
            ) : (
              <div className="p-5 text-center">
                <Check className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  This request is in a terminal status. No further workflow
                  changes are available.
                </p>
              </div>
            )}
          </section>

          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-navy">Assignment</h3>
              <p className="mt-0.5 text-[0.62rem] text-slate-400">
                Driver and truck are linked to this job.
              </p>
            </div>

            {request.assigned_driver_detail ? (
              <div className="border-b border-slate-100 bg-slate-50 px-5 py-4">
                <p className="text-[0.54rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  Currently assigned
                </p>
                <p className="mt-1.5 text-xs font-semibold text-navy">
                  {request.assigned_driver_detail.full_name}
                </p>
                <p className="mt-0.5 text-[0.64rem] text-slate-400">
                  {request.assigned_driver_detail.phone} ·{" "}
                  {humanizeStatus(request.assigned_driver_detail.availability)}
                </p>
                {request.assigned_vehicle_detail && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[0.66rem] text-slate-500">
                    <Truck className="h-3.5 w-3.5" />
                    {request.assigned_vehicle_detail.name}
                  </p>
                )}
              </div>
            ) : (
              <p className="border-b border-slate-100 px-5 py-3 text-[0.64rem] text-slate-400">
                No driver or vehicle assigned.
              </p>
            )}

            {assignmentEligible ? (
              <form onSubmit={submitAssignment} className="space-y-3 p-5">
                {resourcesLoading ? (
                  <div className="flex items-center gap-2 py-3 text-xs text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading available resources...
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="field-label" htmlFor="assign-driver">
                        Available driver
                      </label>
                      <select
                        id="assign-driver"
                        value={selectedDriver}
                        onChange={(event) =>
                          setSelectedDriver(event.target.value)
                        }
                        className="field-input min-h-10 py-2 text-xs"
                      >
                        <option value="">Choose driver</option>
                        {drivers.map((driver) => (
                          <option key={driver.id} value={driver.id}>
                            {driver.full_name} · {driver.phone}
                          </option>
                        ))}
                      </select>
                      {drivers.length === 0 && (
                        <p className="mt-1 text-[0.58rem] text-amber-600">
                          No available active drivers.
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="field-label" htmlFor="assign-vehicle">
                        Available vehicle
                      </label>
                      <select
                        id="assign-vehicle"
                        value={selectedVehicle}
                        onChange={(event) =>
                          setSelectedVehicle(event.target.value)
                        }
                        className="field-input min-h-10 py-2 text-xs"
                      >
                        <option value="">Choose vehicle</option>
                        {vehicles.map((vehicle) => (
                          <option key={vehicle.id} value={vehicle.id}>
                            {vehicle.name}
                            {vehicle.unit_number
                              ? ` · ${vehicle.unit_number}`
                              : ""}
                          </option>
                        ))}
                      </select>
                      {vehicles.length === 0 && (
                        <p className="mt-1 text-[0.58rem] text-amber-600">
                          No available active vehicles.
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="field-label" htmlFor="assign-note">
                        Assignment note{" "}
                        <span className="font-normal text-slate-400">
                          (optional)
                        </span>
                      </label>
                      <input
                        id="assign-note"
                        value={assignmentNote}
                        onChange={(event) =>
                          setAssignmentNote(event.target.value)
                        }
                        className="field-input min-h-10 py-2 text-xs"
                      />
                    </div>
                  </>
                )}
                {assignmentError && (
                  <p className="border border-red-200 bg-red-50 p-2.5 text-[0.68rem] leading-5 text-red-700">
                    {assignmentError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={
                    assigning ||
                    resourcesLoading ||
                    !selectedDriver ||
                    !selectedVehicle
                  }
                  className="btn btn-dark w-full min-h-10 py-2.5 text-[0.64rem]"
                >
                  {assigning ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UsersRound className="h-4 w-4" />
                  )}
                  Assign driver & vehicle
                </button>
              </form>
            ) : (
              <p className="p-5 text-[0.66rem] leading-5 text-slate-400">
                Confirm this request before assigning a driver and vehicle.
              </p>
            )}
          </section>

          <section className="border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-navy">Update record</h3>
            </div>
            <form onSubmit={saveDetails} className="space-y-3 p-5">
              <div>
                <label className="field-label" htmlFor="record-priority">
                  Priority
                </label>
                <select
                  id="record-priority"
                  value={detailForm.priority}
                  onChange={(event) =>
                    setDetailForm((current) => ({
                      ...current,
                      priority: event.target.value,
                    }))
                  }
                  className="field-input min-h-10 py-2 text-xs"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="field-label" htmlFor="record-estimate">
                    Estimated price
                  </label>
                  <input
                    id="record-estimate"
                    type="number"
                    min="0"
                    step="0.01"
                    value={detailForm.estimated_price}
                    onChange={(event) =>
                      setDetailForm((current) => ({
                        ...current,
                        estimated_price: event.target.value,
                      }))
                    }
                    className="field-input min-h-10 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="record-final">
                    Final price
                  </label>
                  <input
                    id="record-final"
                    type="number"
                    min="0"
                    step="0.01"
                    value={detailForm.final_price}
                    onChange={(event) =>
                      setDetailForm((current) => ({
                        ...current,
                        final_price: event.target.value,
                      }))
                    }
                    className="field-input min-h-10 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="record-customer-notes">
                  Customer notes
                </label>
                <textarea
                  id="record-customer-notes"
                  rows={2}
                  value={detailForm.customer_notes}
                  onChange={(event) =>
                    setDetailForm((current) => ({
                      ...current,
                      customer_notes: event.target.value,
                    }))
                  }
                  className="field-input text-xs"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="record-internal-notes">
                  Internal notes
                </label>
                <textarea
                  id="record-internal-notes"
                  rows={3}
                  value={detailForm.internal_notes}
                  onChange={(event) =>
                    setDetailForm((current) => ({
                      ...current,
                      internal_notes: event.target.value,
                    }))
                  }
                  className="field-input text-xs"
                />
              </div>
              {detailsError && (
                <p className="border border-red-200 bg-red-50 p-2.5 text-[0.68rem] leading-5 text-red-700">
                  {detailsError}
                </p>
              )}
              <button
                type="submit"
                disabled={savingDetails}
                className="btn btn-outline-dark w-full min-h-10 py-2.5 text-[0.64rem]"
              >
                {savingDetails ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save changes
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
