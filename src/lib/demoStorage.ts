import type { ParkingSize } from "@/config/parkingPresets";
import type { ParkingDemoData, StoredParkingDemoPayload } from "@/types/parking";

export const DEMO_SCHEMA_VERSION = "v1.1.0";
export const RESET_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const STORAGE_KEY = "smart_parking_ai_demo_v1";

/**
 * Returns today's local date key in YYYY-MM-DD format (e.g. "2026-12-17").
 */
export function getTodayDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns a human-readable date string for headers (e.g. "17 Dec 2026").
 */
export function getFormattedDate(date: Date = new Date()): string {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const day = String(date.getDate()).padStart(2, "0");
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Formats an ISO timestamp into a concise local time string (e.g. "09:42 AM").
 */
export function formatLocalTime(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return "--:--";
  return parsed.toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * Formats a YYYY-MM-DD due date string into a readable short date (e.g. "17 Dec 2026").
 */
export function formatDueDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) return dateKey;
  return getFormattedDate(new Date(year, month - 1, day));
}

export function isPayloadFresh(payload: StoredParkingDemoPayload): boolean {
  if (payload.version !== DEMO_SCHEMA_VERSION) return false;
  if (payload.dateKey !== getTodayDateKey()) return false;
  if (
    typeof payload.createdAt !== "number" ||
    !Number.isFinite(payload.createdAt) ||
    Date.now() - payload.createdAt >= RESET_TTL_MS
  ) {
    return false;
  }
  return true;
}

/**
 * Returns a concise countdown label for the 24-hour auto-reset cycle.
 */
export function getRemainingResetLabel(
  createdAt: number | null,
  nowMs?: number
): string {
  if (!createdAt || !nowMs) return "Resets in 24h 00m";
  const remainingMs = Math.max(0, RESET_TTL_MS - (nowMs - createdAt));
  const totalMinutes = Math.floor(remainingMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `Resets in ${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function loadDemoFromStorage(): StoredParkingDemoPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as StoredParkingDemoPayload;
    if (!parsed || typeof parsed !== "object") {
      clearDemoStorage();
      return null;
    }

    if (!isPayloadFresh(parsed)) {
      clearDemoStorage();
      return null;
    }

    return parsed;
  } catch {
    clearDemoStorage();
    return null;
  }
}

export function saveDemoToStorage(
  selectedSize: ParkingSize | null,
  state: ParkingDemoData | null,
  existingCreatedAt?: number
): StoredParkingDemoPayload {
  const payload: StoredParkingDemoPayload = {
    version: DEMO_SCHEMA_VERSION,
    dateKey: getTodayDateKey(),
    createdAt: existingCreatedAt ?? Date.now(),
    selectedSize,
    state,
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors in restricted browser modes
    }
  }

  return payload;
}

export function clearDemoStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
