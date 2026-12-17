import type { ParkingPreset } from "@/config/parkingPresets";
import { isAllowedVehicle } from "@/config/vehicles";
import { formatDueDate, formatLocalTime, getTodayDateKey } from "@/lib/demoStorage";
import type { BillingRecord, GateLogRecord } from "@/types/parking";

interface ExportWorkbookParams {
  preset: ParkingPreset;
  todayDateKey: string;
  todayFormattedDate: string;
  occupiedSlotsCount: number;
  freeSlotsCount: number;
  gateLogs: GateLogRecord[];
  billingRecords: BillingRecord[];
}

export async function exportFullParkingWorkbook({
  preset,
  todayDateKey,
  todayFormattedDate,
  occupiedSlotsCount,
  freeSlotsCount,
  gateLogs,
  billingRecords,
}: ExportWorkbookParams): Promise<string> {
  const XLSX = await import("xlsx");
  const safeDateKey = todayDateKey || getTodayDateKey();
  const safeLogs = gateLogs.filter((l) => isAllowedVehicle(l.vehicleType));
  const safeBilling = billingRecords.filter((b) =>
    isAllowedVehicle(b.vehicleType)
  );

  const totalBilledPKR = safeBilling.reduce(
    (sum, b) => sum + b.monthlyFeePKR,
    0
  );
  const collectedPKR = safeBilling
    .filter((b) => b.status === "Paid")
    .reduce((sum, b) => sum + b.monthlyFeePKR, 0);
  const pendingPKR = safeBilling
    .filter((b) => b.status !== "Paid")
    .reduce((sum, b) => sum + b.monthlyFeePKR, 0);

  // Sheet 1: Summary
  const summaryRows = [
    { Metric: "Report Live Date", Value: todayFormattedDate },
    {
      Metric: "Active Parking Size",
      Value: `${preset.label} (${preset.displaySlots})`,
    },
    {
      Metric: "Configured Gates",
      Value: `${preset.gatesCount} (${preset.gateNames.join(", ")})`,
    },
    { Metric: "Total Slots", Value: preset.totalSlots },
    { Metric: "Occupied Slots", Value: occupiedSlotsCount },
    { Metric: "Free Slots", Value: freeSlotsCount },
    { Metric: "Total Gate Entries Today", Value: safeLogs.length },
    { Metric: "Total Monthly Subscribers", Value: safeBilling.length },
    { Metric: "Total Monthly Billed (PKR)", Value: totalBilledPKR },
    { Metric: "Collected Revenue (PKR)", Value: collectedPKR },
    { Metric: "Pending / Overdue Balance (PKR)", Value: pendingPKR },
  ];

  // Sheet 2: Gate IN-OUT Logs
  const gateLogRows = safeLogs.map((log) => ({
    "Log ID": log.id,
    Timestamp: `${todayFormattedDate} ${formatLocalTime(log.timestamp)}`,
    Plate: log.plate,
    "Vehicle Type": log.vehicleType,
    "Gate Name": log.gateName,
    Direction: log.direction,
    "Access Status": log.accessStatus,
    "Gate Action": log.gateAction,
  }));

  // Sheet 3: Monthly Billing
  const billingRows = safeBilling.map((bill) => ({
    "Bill ID": bill.id,
    "Customer Name": bill.customerName,
    Phone: bill.phone,
    Plate: bill.plate,
    "Vehicle Type": bill.vehicleType,
    "Plan Label": bill.planLabel,
    Month: bill.billingMonth,
    "Due Date": formatDueDate(bill.dueDate),
    "Monthly Fee (PKR)": bill.monthlyFeePKR,
    Status: bill.status,
    "Paid At": bill.paidAt
      ? `${todayFormattedDate} ${formatLocalTime(bill.paidAt)}`
      : "-",
  }));

  const workbook = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet["!cols"] = [{ wch: 32 }, { wch: 46 }];
  XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

  const logsSheet = XLSX.utils.json_to_sheet(gateLogRows);
  logsSheet["!cols"] = [
    { wch: 16 },
    { wch: 22 },
    { wch: 12 },
    { wch: 18 },
    { wch: 24 },
    { wch: 10 },
    { wch: 14 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(workbook, logsSheet, "Gate IN-OUT Logs");

  const billingSheet = XLSX.utils.json_to_sheet(billingRows);
  billingSheet["!cols"] = [
    { wch: 12 },
    { wch: 22 },
    { wch: 15 },
    { wch: 12 },
    { wch: 18 },
    { wch: 20 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 12 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(workbook, billingSheet, "Monthly Billing");

  const filename = `SmartParking_Report_${safeDateKey}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
}

function escapeCsvCell(value: string | number | undefined): string {
  let s = String(value ?? "");
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows: Record<string, string | number | undefined>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  return [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(",")),
  ].join("\r\n");
}

function downloadCsvFile(csvContent: string, filename: string): void {
  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBillingCsv(
  billingRecords: BillingRecord[],
  todayDateKey: string
): string {
  const safeDateKey = todayDateKey || getTodayDateKey();
  const safeBilling = billingRecords.filter((b) =>
    isAllowedVehicle(b.vehicleType)
  );
  const rows = safeBilling.map((bill) => ({
    Bill_ID: bill.id,
    Customer_Name: bill.customerName,
    Phone: bill.phone,
    Plate: bill.plate,
    Vehicle_Type: bill.vehicleType,
    Plan: bill.planLabel,
    Billing_Month: bill.billingMonth,
    Due_Date: bill.dueDate,
    Monthly_Fee_PKR: bill.monthlyFeePKR,
    Status: bill.status,
    Paid_At: bill.paidAt ?? "",
  }));

  const csv = toCsv(rows);
  const filename = `SmartParking_Billing_${safeDateKey}.csv`;
  downloadCsvFile(csv, filename);
  return filename;
}

export function exportGateLogsCsv(
  gateLogs: GateLogRecord[],
  todayDateKey: string,
  todayFormattedDate: string
): string {
  const safeDateKey = todayDateKey || getTodayDateKey();
  const safeLogs = gateLogs.filter((l) => isAllowedVehicle(l.vehicleType));
  const rows = safeLogs.map((log) => ({
    Log_ID: log.id,
    Timestamp: `${todayFormattedDate} ${formatLocalTime(log.timestamp)}`,
    Plate: log.plate,
    Vehicle_Type: log.vehicleType,
    Gate_Name: log.gateName,
    Direction: log.direction,
    Access_Status: log.accessStatus,
    Gate_Action: log.gateAction,
  }));

  const csv = toCsv(rows);
  const filename = `SmartParking_GateLogs_${safeDateKey}.csv`;
  downloadCsvFile(csv, filename);
  return filename;
}
