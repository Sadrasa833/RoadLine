"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Truck,
  Wrench,
  X,
} from "lucide-react";

import { ApiError, adminFetch, apiErrorMessage } from "@/lib/client-api";
import type {
  AdminVehicle,
  AdminVehicleCategory,
  Paginated,
} from "@/lib/types";
import { cn, formatDate, humanizeStatus } from "@/lib/utils";

type VehicleForm = {
  name: string;
  unit_number: string;
  category: string;
  availability: string;
  plate_number: string;
  capacity_kg: string;
  deck_length_m: string;
  image_url: string;
  description: string;
  maintenance_status: string;
  is_active: boolean;
  is_featured: boolean;
};

const emptyForm: VehicleForm = {
  name: "",
  unit_number: "",
  category: "",
  availability: "available",
  plate_number: "",
  capacity_kg: "",
  deck_length_m: "",
  image_url: "",
  description: "",
  maintenance_status: "",
  is_active: true,
  is_featured: false,
};

const availabilityOptions = [
  { value: "available", label: "Available" },
  { value: "on_job", label: "On job" },
  { value: "maintenance", label: "In maintenance" },
  { value: "out_of_service", label: "Out of service" },
];

function availabilityTone(value: string): string {
  if (value === "available") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (value === "on_job") return "bg-blue-50 text-blue-700 ring-blue-200";
  if (value === "maintenance") return "bg-amber-50 text-amber-700 ring-amber-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

export default function AdminFleetPage() {
  const router = useRouter();
  const [data, setData] = useState<Paginated<AdminVehicle> | null>(null);
  const [categories, setCategories] = useState<AdminVehicleCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminVehicle | null>(null);
  const [form, setForm] = useState<VehicleForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCategories = useCallback(async () => {
    try {
      const result = await adminFetch<Paginated<AdminVehicleCategory>>(
        "/admin/vehicle-categories/?page_size=100",
      );
      setCategories(result.results);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        router.replace("/admin/login");
      }
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    let ignore = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (availability) params.set("availability", availability);
      if (page > 1) params.set("page", String(page));
      try {
        const result = await adminFetch<Paginated<AdminVehicle>>(
          `/admin/vehicles/?${params.toString()}`,
        );
        if (!ignore) setData(result);
      } catch (caught) {
        if (ignore) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/admin/login");
          return;
        }
        setError(apiErrorMessage(caught, "The fleet could not be loaded."));
      } finally {
        if (!ignore) setLoading(false);
      }
    }, search ? 300 : 0);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [search, availability, page, reloadKey, router]);

  function refresh() {
    setReloadKey((value) => value + 1);
  }

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyForm,
      category: categories[0]?.id || "",
    });
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(vehicle: AdminVehicle) {
    setEditing(vehicle);
    setForm({
      name: vehicle.name,
      unit_number: vehicle.unit_number || "",
      category: vehicle.category,
      availability: vehicle.availability,
      plate_number: vehicle.plate_number || "",
      capacity_kg: vehicle.capacity_kg ? String(vehicle.capacity_kg) : "",
      deck_length_m: vehicle.deck_length_m || "",
      image_url: vehicle.image_url || "",
      description: vehicle.description || "",
      maintenance_status: vehicle.maintenance_status || "",
      is_active: vehicle.is_active,
      is_featured: vehicle.is_featured,
    });
    setFormError("");
    setFormOpen(true);
  }

  async function saveVehicle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    const payload = {
      name: form.name,
      unit_number: form.unit_number || null,
      category: form.category,
      availability: form.availability,
      plate_number: form.plate_number,
      capacity_kg: form.capacity_kg ? Number(form.capacity_kg) : null,
      deck_length_m: form.deck_length_m || null,
      image_url: form.image_url,
      description: form.description,
      maintenance_status: form.maintenance_status,
      is_active: form.is_active,
      is_featured: form.is_featured,
    };
    try {
      if (editing) {
        await adminFetch(`/admin/vehicles/${editing.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice(`${form.name} updated.`);
      } else {
        await adminFetch("/admin/vehicles/", {
          method: "POST",
          body: JSON.stringify({ ...payload, sort_order: 0 }),
        });
        setNotice(`${form.name} added to the fleet.`);
      }
      setFormOpen(false);
      refresh();
    } catch (caught) {
      setFormError(
        apiErrorMessage(caught, "The vehicle could not be saved."),
      );
    } finally {
      setSaving(false);
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 20)) : 1;
  const results = data?.results || [];
  const available = results.filter(
    (vehicle) => vehicle.availability === "available" && vehicle.is_active,
  ).length;
  const onJob = results.filter(
    (vehicle) => vehicle.availability === "on_job",
  ).length;
  const maintenance = results.filter(
    (vehicle) =>
      vehicle.availability === "maintenance" ||
      vehicle.availability === "out_of_service",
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
          { label: "Available on this page", value: available, icon: Truck },
          { label: "On job on this page", value: onJob, icon: RefreshCw },
          { label: "Service / out", value: maintenance, icon: Wrench },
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

      <div className="grid gap-3 border border-slate-200 bg-white p-4 md:grid-cols-[1fr_200px_auto_auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search name, unit, plate..."
            className="field-input min-h-10 py-2 pl-9 text-xs"
            aria-label="Search fleet"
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
          {availabilityOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={refresh}
          className="btn btn-outline-dark min-h-10 px-3 py-2"
          aria-label="Refresh fleet"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </button>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-dark min-h-10 px-4 py-2 text-[0.66rem]"
        >
          <Plus className="h-4 w-4" />
          Add vehicle
        </button>
      </div>

      <div className="overflow-hidden border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <p className="text-[0.65rem] text-slate-400">
            {data ? `${data.count} fleet records` : "Loading fleet..."}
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
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[0.55rem] font-bold uppercase tracking-[0.1em] text-slate-400">
                  <th className="px-5 py-3">Vehicle</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Plate</th>
                  <th className="px-3 py-3">Capacity</th>
                  <th className="px-3 py-3">Availability</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className={cn("divide-y divide-slate-100", loading && "opacity-50")}>
                {results.map((vehicle) => (
                  <tr key={vehicle.id} className="transition hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center bg-slate-100 text-slate-400">
                          <Truck className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-[0.76rem] font-semibold text-navy">
                            {vehicle.name}
                          </p>
                          <p className="mt-0.5 text-[0.6rem] text-slate-400">
                            {vehicle.unit_number || "No unit number"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-[0.68rem] text-slate-600">
                      {vehicle.category_name || vehicle.category}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[0.66rem] text-slate-500">
                      {vehicle.plate_number || "—"}
                    </td>
                    <td className="px-3 py-3.5 text-[0.68rem] text-slate-600">
                      {vehicle.capacity_kg
                        ? `${vehicle.capacity_kg.toLocaleString()} kg`
                        : "—"}
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-1 text-[0.58rem] font-bold uppercase tracking-[0.04em] ring-1",
                          availabilityTone(vehicle.availability),
                        )}
                      >
                        {humanizeStatus(vehicle.availability)}
                      </span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span
                        className={cn(
                          "text-[0.62rem] font-semibold",
                          vehicle.is_active ? "text-emerald-600" : "text-slate-400",
                        )}
                      >
                        {vehicle.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-[0.62rem] text-slate-400">
                      {formatDate(vehicle.updated_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(vehicle)}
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
            <Truck className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-4 font-display text-xl font-bold uppercase text-navy">
              No fleet records found
            </h2>
            <button type="button" onClick={openCreate} className="btn btn-dark mt-4">
              <Plus className="h-4 w-4" />
              Add the first vehicle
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
            aria-label="Close vehicle form"
          />
          <div className="relative h-full w-full max-w-[540px] overflow-y-auto bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
              <div>
                <p className="text-[0.56rem] font-bold uppercase tracking-[0.13em] text-orange">
                  Fleet record
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold uppercase text-navy">
                  {editing ? "Edit vehicle" : "Add vehicle"}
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

            <form onSubmit={saveVehicle} className="space-y-4 p-6">
              <div>
                <label className="field-label" htmlFor="vehicle-name">
                  Vehicle name
                </label>
                <input
                  id="vehicle-name"
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                  className="field-input"
                  placeholder="Flatbed 01"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label" htmlFor="vehicle-unit">
                    Unit number
                  </label>
                  <input
                    id="vehicle-unit"
                    value={form.unit_number}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        unit_number: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="vehicle-plate">
                    Plate number
                  </label>
                  <input
                    id="vehicle-plate"
                    value={form.plate_number}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        plate_number: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="vehicle-category">
                  Category
                </label>
                <select
                  id="vehicle-category"
                  required
                  value={form.category}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      category: event.target.value,
                    }))
                  }
                  className="field-input"
                >
                  <option value="">Choose category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label" htmlFor="vehicle-availability">
                    Availability
                  </label>
                  <select
                    id="vehicle-availability"
                    value={form.availability}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        availability: event.target.value,
                      }))
                    }
                    className="field-input"
                  >
                    {availabilityOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="vehicle-capacity">
                    Capacity (kg)
                  </label>
                  <input
                    id="vehicle-capacity"
                    type="number"
                    min="0"
                    value={form.capacity_kg}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        capacity_kg: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label" htmlFor="vehicle-deck">
                    Deck length (m)
                  </label>
                  <input
                    id="vehicle-deck"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.deck_length_m}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        deck_length_m: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="vehicle-maintenance">
                    Maintenance status
                  </label>
                  <input
                    id="vehicle-maintenance"
                    value={form.maintenance_status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        maintenance_status: event.target.value,
                      }))
                    }
                    className="field-input"
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="vehicle-image">
                  Image path or URL
                </label>
                <input
                  id="vehicle-image"
                  value={form.image_url}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      image_url: event.target.value,
                    }))
                  }
                  className="field-input"
                  placeholder="/images/fleet/flatbed.jpg"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="vehicle-description">
                  Description
                </label>
                <textarea
                  id="vehicle-description"
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  className="field-input"
                />
              </div>
              <div className="flex flex-wrap gap-5 border-t border-slate-200 pt-4">
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        is_active: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-navy"
                  />
                  Active
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        is_featured: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-navy"
                  />
                  Featured on website
                </label>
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
                    <Truck className="h-4 w-4" />
                  )}
                  {editing ? "Save vehicle" : "Add vehicle"}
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
