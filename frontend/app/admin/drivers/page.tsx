"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Truck,
  UserCheck,
  UsersRound,
  X,
} from "lucide-react";

import { ApiError, adminFetch, apiErrorMessage } from "@/lib/client-api";
import type {
  AdminDriver,
  AdminVehicle,
  Paginated,
} from "@/lib/types";
import { cn, formatDate, humanizeStatus } from "@/lib/utils";

type DriverForm = {
  full_name: string;
  phone: string;
  email: string;
  licence_number: string;
  licence_class: string;
  licence_expiry: string;
  employment_status: string;
  availability: string;
  default_vehicle: string;
  notes: string;
};

const emptyForm: DriverForm = {
  full_name: "",
  phone: "",
  email: "",
  licence_number: "",
  licence_class: "",
  licence_expiry: "",
  employment_status: "active",
  availability: "available",
  default_vehicle: "",
  notes: "",
};

const employmentOptions = ["active", "leave", "inactive"];
const availabilityOptions = ["available", "on_job", "off_duty"];

function availabilityTone(value: string): string {
  if (value === "available") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (value === "on_job") return "bg-blue-50 text-blue-700 ring-blue-200";
  return "bg-slate-100 text-slate-500 ring-slate-200";
}

function employmentTone(value: string): string {
  if (value === "active") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (value === "leave") return "bg-amber-50 text-amber-700 ring-amber-200";
  return "bg-slate-100 text-slate-500 ring-slate-200";
}

export default function AdminDriversPage() {
  const router = useRouter();
  const [data, setData] = useState<Paginated<AdminDriver> | null>(null);
  const [vehicles, setVehicles] = useState<AdminVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState("");
  const [employment, setEmployment] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDriver | null>(null);
  const [form, setForm] = useState<DriverForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const loadVehicles = useCallback(async () => {
    try {
      const result = await adminFetch<Paginated<AdminVehicle>>(
        "/admin/vehicles/?page_size=100",
      );
      setVehicles(result.results);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/admin/login");
      }
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadVehicles();
  }, [loadVehicles]);

  useEffect(() => {
    let ignore = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (availability) params.set("availability", availability);
      if (employment) params.set("employment_status", employment);
      if (page > 1) params.set("page", String(page));
      try {
        const result = await adminFetch<Paginated<AdminDriver>>(
          `/admin/drivers/?${params.toString()}`,
        );
        if (!ignore) setData(result);
      } catch (caught) {
        if (ignore) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/admin/login");
          return;
        }
        setError(apiErrorMessage(caught, "Drivers could not be loaded."));
      } finally {
        if (!ignore) setLoading(false);
      }
    }, search ? 300 : 0);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [search, availability, employment, page, reloadKey, router]);

  function refresh() {
    setReloadKey((value) => value + 1);
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(driver: AdminDriver) {
    setEditing(driver);
    setForm({
      full_name: driver.full_name,
      phone: driver.phone,
      email: driver.email,
      licence_number: driver.licence_number || "",
      licence_class: driver.licence_class || "",
      licence_expiry: driver.licence_expiry || "",
      employment_status: driver.employment_status,
      availability: driver.availability,
      default_vehicle: driver.default_vehicle || "",
      notes: driver.notes || "",
    });
    setFormError("");
    setFormOpen(true);
  }

  async function saveDriver(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    const payload = {
      full_name: form.full_name,
      phone: form.phone,
      email: form.email,
      licence_number: form.licence_number,
      licence_class: form.licence_class,
      licence_expiry: form.licence_expiry || null,
      employment_status: form.employment_status,
      availability: form.availability,
      default_vehicle: form.default_vehicle || null,
      notes: form.notes,
    };
    try {
      if (editing) {
        await adminFetch(`/admin/drivers/${editing.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice(`${form.full_name} updated.`);
      } else {
        await adminFetch("/admin/drivers/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice(`${form.full_name} added.`);
      }
      setFormOpen(false);
      refresh();
    } catch (caught) {
      setFormError(apiErrorMessage(caught, "The driver could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 20)) : 1;
  const results = data?.results || [];
  const available = results.filter(
    (driver) =>
      driver.availability === "available" &&
      driver.employment_status === "active",
  ).length;
  const onJob = results.filter(
    (driver) => driver.availability === "on_job",
  ).length;

  return (
    <div className="space-y-5">
      {notice && (
        <div className="flex items-center justify-between gap-3 border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            label: "Total on this page",
            value: results.length,
            icon: UsersRound,
          },
          {
            label: "Available & active",
            value: available,
            icon: UserCheck,
          },
          { label: "Currently on job", value: onJob, icon: Truck },
        ].map((stat) => (
          <div
            key={stat.label}
            className="flex items-center gap-4 border border-slate-200 bg-white p-4"
          >
            <span className="grid h-10 w-10 place-items-center bg-slate-100 text-navy">
              <stat.icon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-2xl font-bold text-navy">
                {stat.value}
              </p>
              <p className="text-[0.58rem] uppercase tracking-[0.1em] text-slate-400">
                {stat.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 border border-slate-200 bg-white p-4 md:grid-cols-[1fr_170px_170px_auto_auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone, email..."
            className="field-input min-h-10 py-2 pl-9 text-xs"
            aria-label="Search drivers"
          />
        </div>
        <select
          value={availability}
          onChange={(event) => {
            setAvailability(event.target.value);
            setPage(1);
          }}
          className="field-input min-h-10 py-2 text-xs"
          aria-label="Filter by availability"
        >
          <option value="">All availability</option>
          {availabilityOptions.map((value) => (
            <option key={value} value={value}>
              {humanizeStatus(value)}
            </option>
          ))}
        </select>
        <select
          value={employment}
          onChange={(event) => {
            setEmployment(event.target.value);
            setPage(1);
          }}
          className="field-input min-h-10 py-2 text-xs"
          aria-label="Filter by employment status"
        >
          <option value="">All employment</option>
          {employmentOptions.map((value) => (
            <option key={value} value={value}>
              {value === "leave" ? "On leave" : humanizeStatus(value)}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={refresh}
          className="btn btn-outline-dark min-h-10 px-3 py-2"
          aria-label="Refresh drivers"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </button>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-dark min-h-10 px-4 py-2 text-[0.66rem]"
        >
          <Plus className="h-4 w-4" />
          Add driver
        </button>
      </div>

      <div className="overflow-hidden border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <p className="text-[0.65rem] text-slate-400">
            {data ? `${data.count} driver records` : "Loading drivers..."}
          </p>
          <p className="text-[0.58rem] uppercase tracking-[0.08em] text-slate-400">
            Page {page} of {totalPages}
          </p>
        </div>

        {error ? (
          <div className="p-10 text-center">
            <AlertCircle className="mx-auto h-7 w-7 text-red-500" />
            <p className="mt-3 text-sm text-slate-600">{error}</p>
          </div>
        ) : loading && !data ? (
          <div className="space-y-2 p-5">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-16 animate-pulse bg-slate-100" />
            ))}
          </div>
        ) : results.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[0.55rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  <th className="px-5 py-3">Driver</th>
                  <th className="px-3 py-3">Contact</th>
                  <th className="px-3 py-3">Licence</th>
                  <th className="px-3 py-3">Employment</th>
                  <th className="px-3 py-3">Availability</th>
                  <th className="px-3 py-3">Default vehicle</th>
                  <th className="px-3 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className={cn("divide-y divide-slate-100", loading && "opacity-50")}>
                {results.map((driver) => (
                  <tr key={driver.id} className="transition hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy/5 text-navy">
                          <CircleUserRound className="h-5 w-5" />
                        </span>
                        <div>
                          <p className="text-[0.76rem] font-semibold text-navy">
                            {driver.full_name}
                          </p>
                          <p className="mt-0.5 text-[0.6rem] text-slate-400">
                            {driver.is_demo ? "Demonstration record" : "Staff driver"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="inline-flex items-center gap-1 text-[0.66rem] text-slate-600">
                        <Phone className="h-3 w-3 text-slate-300" />
                        {driver.phone}
                      </p>
                      {driver.email && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[0.62rem] text-slate-400">
                          <Mail className="h-3 w-3 text-slate-300" />
                          {driver.email}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="font-mono text-[0.64rem] text-slate-600">
                        {driver.licence_number || "—"}
                      </p>
                      <p className="mt-0.5 text-[0.58rem] text-slate-400">
                        {driver.licence_class || "Class not set"}
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-1 text-[0.58rem] font-bold uppercase tracking-[0.04em] ring-1",
                          employmentTone(driver.employment_status),
                        )}
                      >
                        {driver.employment_status === "leave"
                          ? "On leave"
                          : humanizeStatus(driver.employment_status)}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-1 text-[0.58rem] font-bold uppercase tracking-[0.04em] ring-1",
                          availabilityTone(driver.availability),
                        )}
                      >
                        {humanizeStatus(driver.availability)}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-[0.66rem] text-slate-500">
                      {driver.default_vehicle_name || "None"}
                    </td>
                    <td className="px-3 py-3.5 text-[0.62rem] text-slate-400">
                      {formatDate(driver.updated_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(driver)}
                        className="inline-flex items-center gap-1.5 border border-slate-200 px-2.5 py-1.5 text-[0.6rem] font-semibold text-slate-500 transition hover:border-navy hover:text-navy"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <UsersRound className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-4 font-display text-xl font-bold uppercase text-navy">
              No drivers found
            </h2>
            <button type="button" onClick={openCreate} className="btn btn-dark mt-4">
              <Plus className="h-4 w-4" />
              Add the first driver
            </button>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
          <button
            type="button"
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            disabled={page <= 1 || loading}
            className="grid h-8 w-8 place-items-center border border-slate-200 text-slate-500 hover:border-navy hover:text-navy disabled:opacity-30"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
            disabled={page >= totalPages || loading}
            className="grid h-8 w-8 place-items-center border border-slate-200 text-slate-500 hover:border-navy hover:text-navy disabled:opacity-30"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <button
            type="button"
            className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
            onClick={() => setFormOpen(false)}
            aria-label="Close driver form"
          />
          <div className="relative h-full w-full max-w-[540px] overflow-y-auto bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
              <div>
                <p className="text-[0.56rem] font-bold uppercase tracking-[0.13em] text-orange">
                  Driver record
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold uppercase text-navy">
                  {editing ? "Edit driver" : "Add driver"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="grid h-9 w-9 place-items-center border border-slate-200 text-slate-400 hover:text-navy"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={saveDriver} className="space-y-4 p-6">
              <div>
                <label className="field-label" htmlFor="driver-name">
                  Full name
                </label>
                <input
                  id="driver-name"
                  required
                  value={form.full_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      full_name: event.target.value,
                    }))
                  }
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label" htmlFor="driver-phone">
                    Phone
                  </label>
                  <input
                    id="driver-phone"
                    required
                    value={form.phone}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        phone: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="driver-email">
                    Email
                  </label>
                  <input
                    id="driver-email"
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        email: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label" htmlFor="driver-licence">
                    Licence number
                  </label>
                  <input
                    id="driver-licence"
                    value={form.licence_number}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        licence_number: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="driver-class">
                    Licence class
                  </label>
                  <input
                    id="driver-class"
                    value={form.licence_class}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        licence_class: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="driver-expiry">
                  Licence expiry
                </label>
                <input
                  id="driver-expiry"
                  type="date"
                  value={form.licence_expiry}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      licence_expiry: event.target.value,
                    }))
                  }
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label" htmlFor="driver-employment">
                    Employment
                  </label>
                  <select
                    id="driver-employment"
                    value={form.employment_status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        employment_status: event.target.value,
                      }))
                    }
                    className="field-input"
                  >
                    {employmentOptions.map((value) => (
                      <option key={value} value={value}>
                        {value === "leave" ? "On leave" : humanizeStatus(value)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="driver-availability">
                    Availability
                  </label>
                  <select
                    id="driver-availability"
                    value={form.availability}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        availability: event.target.value,
                      }))
                    }
                    className="field-input"
                  >
                    {availabilityOptions.map((value) => (
                      <option key={value} value={value}>
                        {humanizeStatus(value)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="driver-vehicle">
                  Default vehicle
                </label>
                <select
                  id="driver-vehicle"
                  value={form.default_vehicle}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      default_vehicle: event.target.value,
                    }))
                  }
                  className="field-input"
                >
                  <option value="">No default vehicle</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.name}
                      {vehicle.unit_number ? ` · ${vehicle.unit_number}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="driver-notes">
                  Notes
                </label>
                <textarea
                  id="driver-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                  className="field-input"
                />
              </div>

              {formError && (
                <p className="border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex gap-3 border-t border-slate-200 pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary clip-corner flex-1"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UsersRound className="h-4 w-4" />
                  )}
                  {editing ? "Save driver" : "Add driver"}
                </button>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="btn btn-outline-dark"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
