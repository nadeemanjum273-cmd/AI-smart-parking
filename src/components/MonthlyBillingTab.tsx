"use client";

import React, { useMemo, useState } from "react";
import { track } from "@vercel/analytics";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  MessageSquare,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Send,
  X,
} from "lucide-react";
import {
  ALLOWED_VEHICLES,
  isAllowedVehicle,
  type AllowedVehicle,
} from "@/config/vehicles";
import { useLanguage } from "@/context/LanguageContext";
import { useParkingDemo } from "@/context/ParkingDemoContext";
import { formatDueDate, formatLocalTime } from "@/lib/demoStorage";
import {
  exportBillingCsv,
  exportFullParkingWorkbook,
} from "@/lib/exportReports";
import type { BillingRecord, BillingStatus } from "@/types/parking";

function formatPKR(amount: number): string {
  return `PKR ${new Intl.NumberFormat("en-PK").format(amount)}`;
}

interface MonthlyBillingTabProps {
  onNotify: (message: string) => void;
}

export function MonthlyBillingTab({ onNotify }: MonthlyBillingTabProps) {
  const {
    preset,
    todayDateKey,
    todayFormattedDate,
    billingRecords,
    gateLogs,
    occupiedSlotsCount,
    freeSlotsCount,
    pendingBillingCount,
    markBillPaid,
    markBillPending,
    addBillingCustomer,
    sendBillingWhatsappMessage,
    sendBulkOverdueReminders,
  } = useParkingDemo();

  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | BillingStatus>(
    "All"
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [receiptBill, setReceiptBill] = useState<BillingRecord | null>(null);

  // Add Customer Modal state
  const [customerName, setCustomerName] = useState("");
  const [plate, setPlate] = useState("");
  const [vehicleType, setVehicleType] = useState<AllowedVehicle>("Car");
  const [phone, setPhone] = useState("");
  const [planLabel, setPlanLabel] = useState("Monthly Car Pass");
  const [monthlyFeePKR, setMonthlyFeePKR] = useState("4500");
  const [dueDate, setDueDate] = useState(todayDateKey);
  const [syncToMasterSheet, setSyncToMasterSheet] = useState(true);

  const metrics = useMemo(() => {
    let totalBilled = 0;
    let collected = 0;
    let pendingAmount = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let overdueCount = 0;

    for (const bill of billingRecords) {
      totalBilled += bill.monthlyFeePKR;
      if (bill.status === "Paid") {
        collected += bill.monthlyFeePKR;
        paidCount += 1;
      } else {
        pendingAmount += bill.monthlyFeePKR;
        if (bill.status === "Pending") pendingCount += 1;
        else overdueCount += 1;
      }
    }

    const collectionRate =
      billingRecords.length > 0
        ? Math.round((paidCount / billingRecords.length) * 100)
        : 0;

    return {
      totalBilled,
      collected,
      pendingAmount,
      paidCount,
      pendingCount,
      overdueCount,
      collectionRate,
    };
  }, [billingRecords]);

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return billingRecords.filter((bill) => {
      const matchesStatus =
        statusFilter === "All" || bill.status === statusFilter;
      const matchesQuery =
        !q ||
        bill.customerName.toLowerCase().includes(q) ||
        bill.plate.toLowerCase().includes(q) ||
        bill.phone.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [billingRecords, searchQuery, statusFilter]);

  if (!preset) return null;

  const handleMarkPaid = (bill: BillingRecord) => {
    markBillPaid(bill.id);
    onNotify(
      `Marked ${bill.plate} (${bill.customerName}) as Paid — WhatsApp receipt logged.`
    );
  };

  const handleSendReminder = (bill: BillingRecord) => {
    sendBillingWhatsappMessage(bill.id, "reminder");
    onNotify(
      `WhatsApp fee reminder sent to ${bill.customerName} (${bill.plate}).`
    );
  };

  const handleBulkReminders = () => {
    const count = sendBulkOverdueReminders();
    if (count === 0) {
      onNotify("All monthly bills are already Paid!");
    } else {
      onNotify(
        `Sent WhatsApp reminders to ${count} Pending/Overdue subscribers.`
      );
    }
  };

  const handleExportExcel = async () => {
    const filename = await exportFullParkingWorkbook({
      preset,
      todayDateKey,
      todayFormattedDate,
      occupiedSlotsCount,
      freeSlotsCount,
      gateLogs,
      billingRecords,
    });
    track("excel_downloaded");
    onNotify(`Downloaded 3-sheet Excel report: ${filename}`);
  };

  const handleExportCsv = () => {
    const filename = exportBillingCsv(billingRecords, todayDateKey);
    onNotify(`Downloaded Monthly Billing CSV: ${filename}`);
  };

  const handleAddCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !customerName.trim() ||
      !plate.trim() ||
      !isAllowedVehicle(vehicleType)
    ) {
      return;
    }
    addBillingCustomer({
      customerName,
      plate,
      vehicleType,
      phone,
      planLabel,
      monthlyFeePKR: Number(monthlyFeePKR) || 4500,
      dueDate: dueDate || todayDateKey,
      syncToMasterSheet,
    });
    onNotify(
      `Added ${customerName.trim()} (${plate.trim().toUpperCase()}) to Monthly Billing${
        syncToMasterSheet ? " & Master Sheet" : ""
      }.`
    );
    setCustomerName("");
    setPlate("");
    setPhone("");
    setVehicleType("Car");
    setPlanLabel("Monthly Car Pass");
    setMonthlyFeePKR("4500");
    setShowAddModal(false);
  };

  return (
    <section className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Monthly Customer Billing & Revenue
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {preset.label} • {billingRecords[0]?.billingMonth ?? todayFormattedDate}{" "}
            • Currency: PKR
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDueDate(todayDateKey);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-400" />
            <span>Add Monthly Customer</span>
          </button>

          <button
            type="button"
            onClick={handleBulkReminders}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Remind All Pending via WhatsApp</span>
          </button>
        </div>
      </div>

      {/* Top 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            {t("totalBilled")}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {formatPKR(metrics.totalBilled)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {billingRecords.length} total subscribers
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            {t("collectedRevenue")}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-600 tabular-nums">
            {formatPKR(metrics.collected)}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700">
            {metrics.paidCount} paid accounts
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            {t("pendingBalance")}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-600 tabular-nums">
            {formatPKR(metrics.pendingAmount)}
          </p>
          <p className="mt-1 text-[11px] text-rose-600 font-medium">
            {pendingBillingCount} due (Matches Sidebar badge)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              {t("collectionRate")}
            </p>
            <span className="text-sm font-bold text-slate-900 tabular-nums">
              {metrics.collectionRate}%
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${metrics.collectionRate}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            {metrics.paidCount} of {billingRecords.length} settled
          </p>
        </div>
      </div>

      {/* Action & Filter Toolbar + Billing Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {/* Search + Filter Pills */}
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer, plate, phone..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "All", label: `All (${billingRecords.length})` },
                  { key: "Paid", label: `Paid (${metrics.paidCount})` },
                  {
                    key: "Pending",
                    label: `Pending (${metrics.pendingCount})`,
                  },
                  {
                    key: "Overdue",
                    label: `Overdue (${metrics.overdueCount})`,
                  },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setStatusFilter(pill.key)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    statusFilter === pill.key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              <span>Export Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto max-h-[480px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Customer & Phone</th>
                <th className="px-4 py-3 font-semibold">Vehicle & Plate</th>
                <th className="px-4 py-3 font-semibold">
                  Billing Month & Due Date
                </th>
                <th className="px-4 py-3 font-semibold">Monthly Fee</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBills.map((bill) => (
                <tr key={bill.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {bill.customerName}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {bill.phone} • {bill.id}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-slate-900">
                      {bill.plate}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {bill.vehicleType} • {bill.planLabel}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">
                      {bill.billingMonth}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Due: {formatDueDate(bill.dueDate)}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatPKR(bill.monthlyFeePKR)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        bill.status === "Paid"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : bill.status === "Pending"
                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {bill.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    {bill.status !== "Paid" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(bill)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{t("markPaid")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendReminder(bill)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                        >
                          <Send className="h-3 w-3" />
                          <span>{t("sendReminder")}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setReceiptBill(bill)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Receipt className="h-3 w-3 text-emerald-600" />
                          <span>{t("viewReceipt")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => markBillPending(bill.id)}
                          title="Revert to Pending for demo testing"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Undo</span>
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {filteredBills.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No billing records match your search or status filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Monthly Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Add Monthly Pass Customer
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddCustomerSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Saad Mansoor"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Plate Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    placeholder="e.g. LEA-8840"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono uppercase text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Vehicle Type (Allowed Only)
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => {
                      if (isAllowedVehicle(e.target.value)) {
                        setVehicleType(e.target.value);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none cursor-pointer"
                  >
                    {ALLOWED_VEHICLES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Mobile Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0300-4521890"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Plan Label
                  </label>
                  <input
                    type="text"
                    value={planLabel}
                    onChange={(e) => setPlanLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Monthly Fee (PKR)
                  </label>
                  <input
                    type="number"
                    min={500}
                    step={100}
                    value={monthlyFeePKR}
                    onChange={(e) => setMonthlyFeePKR(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={syncToMasterSheet}
                  onChange={(e) => setSyncToMasterSheet(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Also Authorize plate in Master Sheet</span>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable / Preview Payment Receipt Modal */}
      {receiptBill && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-emerald-400" />
                <span className="text-sm font-bold">
                  Payment Receipt • {receiptBill.id}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReceiptBill(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-emerald-800">
                    PAID IN FULL
                  </p>
                  <p className="text-lg font-extrabold text-emerald-700 tabular-nums">
                    {formatPKR(receiptBill.monthlyFeePKR)}
                  </p>
                </div>
                <CheckCircle2 className="h-7 w-7 text-emerald-600" />
              </div>

              <div className="space-y-2 border-t border-b border-slate-100 py-3">
                <ReceiptRow label="Parking Site" value={preset.label} />
                <ReceiptRow label="Issue Date" value={todayFormattedDate} />
                <ReceiptRow
                  label="Customer Name"
                  value={receiptBill.customerName}
                />
                <ReceiptRow label="Phone" value={receiptBill.phone} />
                <ReceiptRow
                  label="Vehicle & Plate"
                  value={`${receiptBill.plate} (${receiptBill.vehicleType})`}
                />
                <ReceiptRow
                  label="Billing Month"
                  value={receiptBill.billingMonth}
                />
                <ReceiptRow
                  label="Paid Timestamp"
                  value={
                    receiptBill.paidAt
                      ? `${todayFormattedDate} • ${formatLocalTime(
                          receiptBill.paidAt
                        )}`
                      : todayFormattedDate
                  }
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sendBillingWhatsappMessage(receiptBill.id, "receipt");
                    onNotify(
                      `WhatsApp receipt sent to ${receiptBill.customerName} (${receiptBill.plate}).`
                    );
                    setReceiptBill(null);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Send Receipt to WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ReceiptRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-slate-900 text-right">{value}</span>
    </div>
  );
}
