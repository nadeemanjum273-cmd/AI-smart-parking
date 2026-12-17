"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  ALLOWED_VEHICLES,
  isAllowedVehicle,
  type AllowedVehicle,
} from "@/config/vehicles";
import { useParkingDemo } from "@/context/ParkingDemoContext";
import type { MasterVehicleCategory } from "@/types/parking";

const CATEGORIES: MasterVehicleCategory[] = [
  "Resident",
  "Staff",
  "VIP",
  "Monthly Pass",
];

export function MasterSheetTab() {
  const {
    preset,
    masterSheet,
    masterSheetCount,
    addMasterVehicle,
    toggleMasterVehicleStatus,
    deleteMasterVehicle,
  } = useParkingDemo();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "All" | "Authorized" | "Blocked"
  >("All");
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Vehicle form state
  const [plate, setPlate] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState<MasterVehicleCategory>("Resident");
  const [vehicleType, setVehicleType] = useState<AllowedVehicle>("Car");

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return masterSheet.filter((record) => {
      const matchesStatus =
        statusFilter === "All" || record.status === statusFilter;
      const matchesQuery =
        !q ||
        record.plate.toLowerCase().includes(q) ||
        record.ownerName.toLowerCase().includes(q) ||
        record.phone.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [masterSheet, searchQuery, statusFilter]);

  if (!preset) return null;

  const authorizedCount = masterSheet.filter(
    (m) => m.status === "Authorized"
  ).length;
  const blockedCount = masterSheet.filter((m) => m.status === "Blocked").length;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plate.trim() || !ownerName.trim() || !isAllowedVehicle(vehicleType)) {
      return;
    }
    addMasterVehicle({
      plate,
      ownerName,
      phone: phone.trim() || "0300-0000000",
      category,
      vehicleType,
    });
    setPlate("");
    setOwnerName("");
    setPhone("");
    setCategory("Resident");
    setVehicleType("Car");
    setShowAddForm(false);
  };

  return (
    <section className="space-y-6">
      {/* Header & Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Master Vehicle Whitelist
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Authorized & blocked vehicles for {preset.label} — syncs instantly
            with Gate ANPR Scanner
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          {showAddForm ? (
            <>
              <X className="h-4 w-4" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>Add Vehicle to Master Sheet</span>
            </>
          )}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Registered</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {masterSheetCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Matches Master Sheet sidebar badge
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            Authorized Vehicles
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-600 tabular-nums">
            {authorizedCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Auto-open enabled at gates
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            Blocked / Blacklisted
          </p>
          <p className="mt-1.5 text-2xl font-bold text-rose-600 tabular-nums">
            {blockedCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Triggers red lock & WhatsApp alert
          </p>
        </div>
      </div>

      {/* + Add Vehicle Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">
            Register New Vehicle (Whitelist)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="Plate (e.g. LEA-7788)"
              required
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono font-semibold uppercase text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Owner Name"
              required
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (e.g. 0300-1234567)"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
            <select
              aria-label="Category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as MasterVehicleCategory)
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Allowed Vehicle Type"
              value={vehicleType}
              onChange={(e) => {
                if (isAllowedVehicle(e.target.value)) {
                  setVehicleType(e.target.value);
                }
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              {ALLOWED_VEHICLES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Save & Authorize
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by plate, owner, or phone..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(["All", "Authorized", "Blocked"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  statusFilter === status
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Plate</th>
                <th className="px-4 py-3 font-semibold">Owner Name</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Vehicle Type</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">
                    {record.plate}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-800">
                    {record.ownerName}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 tabular-nums">
                    {record.phone}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {record.category}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">
                    {record.vehicleType}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        record.status === "Authorized"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {record.status === "Blocked" ? (
                        <ShieldAlert className="h-3 w-3" />
                      ) : (
                        <ShieldCheck className="h-3 w-3" />
                      )}
                      {record.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => toggleMasterVehicleStatus(record.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        record.status === "Authorized"
                          ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      {record.status === "Authorized"
                        ? "Block"
                        : "Authorize"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMasterVehicle(record.id)}
                      aria-label={`Delete ${record.plate}`}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer align-middle"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No vehicles match your search or status filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
