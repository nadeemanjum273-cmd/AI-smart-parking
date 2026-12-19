"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useSyncExternalStore,
} from "react";
import {
  PARKING_PRESETS,
  type ParkingPreset,
  type ParkingSize,
} from "@/config/parkingPresets";
import {
  ALLOWED_VEHICLES,
  isAllowedVehicle,
  type AllowedVehicle,
} from "@/config/vehicles";
import {
  clearDemoStorage,
  DEMO_SCHEMA_VERSION,
  getFormattedDate,
  getRemainingResetLabel,
  getTodayDateKey,
  isPayloadFresh,
  loadDemoFromStorage,
  saveDemoToStorage,
} from "@/lib/demoStorage";
import { getVehiclesInside } from "@/lib/occupancy";
import { generateSeedData } from "@/lib/seedGenerator";
import type {
  BarrierStatus,
  BillingRecord,
  GateAction,
  GateAccessStatus,
  GateLogRecord,
  GateScanInput,
  GateScanOutcome,
  HoldDecisionResult,
  MasterSheetRecord,
  MasterVehicleCategory,
  ParkingDemoData,
  WhatsAppMessageRecord,
} from "@/types/parking";

const EMPTY_DATA: ParkingDemoData = {
  masterSheet: [],
  gateLogs: [],
  whatsappMessages: [],
  billingRecords: [],
};

interface ProviderState {
  isHydrated: boolean;
  selectedSize: ParkingSize | null;
  demoData: ParkingDemoData;
  createdAt: number | null;
}

type ProviderAction =
  | {
      type: "HYDRATE";
      selectedSize: ParkingSize | null;
      demoData: ParkingDemoData;
      createdAt: number | null;
    }
  | {
      type: "SET_SESSION";
      selectedSize: ParkingSize | null;
      demoData: ParkingDemoData;
      createdAt: number | null;
    }
  | {
      type: "UPDATE_DATA";
      updater: (prev: ParkingDemoData) => ParkingDemoData;
    };

function providerReducer(
  state: ProviderState,
  action: ProviderAction
): ProviderState {
  switch (action.type) {
    case "HYDRATE":
      return {
        isHydrated: true,
        selectedSize: action.selectedSize,
        demoData: action.demoData,
        createdAt: action.createdAt,
      };
    case "SET_SESSION":
      return {
        ...state,
        selectedSize: action.selectedSize,
        demoData: action.demoData,
        createdAt: action.createdAt,
      };
    case "UPDATE_DATA":
      return {
        ...state,
        demoData: action.updater(state.demoData),
      };
  }
}

function subscribeToClock(callback: () => void): () => void {
  const id = window.setInterval(callback, 30_000);
  document.addEventListener("visibilitychange", callback);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", callback);
  };
}

export interface WhatsappGateActionResult {
  logId: string;
  result: HoldDecisionResult;
}

interface ParkingDemoContextValue {
  isHydrated: boolean;
  selectedSize: ParkingSize | null;
  preset: ParkingPreset | null;
  todayDateKey: string;
  todayFormattedDate: string;
  schemaVersion: string;
  lastCreatedAt: number | null;
  nextResetRemainingLabel: string;
  // Raw state arrays
  masterSheet: MasterSheetRecord[];
  gateLogs: GateLogRecord[];
  whatsappMessages: WhatsAppMessageRecord[];
  billingRecords: BillingRecord[];
  // Derived metrics (Single Source of Truth for Sidebar & Tabs)
  vehiclesInside: ReadonlySet<string>;
  occupiedSlotsCount: number;
  freeSlotsCount: number;
  todayEntriesCount: number;
  masterSheetCount: number;
  unreadWhatsappCount: number;
  pendingBillingCount: number;
  // Actions
  selectParkingSize: (size: ParkingSize) => void;
  resetFreshDemo: () => void;
  clearSelectedSize: () => void;
  processGateScan: (input: GateScanInput) => GateScanOutcome;
  approveVisitorHold: (logId: string) => HoldDecisionResult;
  rejectVisitorHold: (logId: string) => HoldDecisionResult;
  addMasterVehicle: (input: {
    plate: string;
    ownerName: string;
    phone: string;
    category: MasterVehicleCategory;
    vehicleType: AllowedVehicle;
  }) => void;
  toggleMasterVehicleStatus: (id: string) => void;
  deleteMasterVehicle: (id: string) => void;
  markMessageRead: (id: string) => void;
  toggleMessageReadStatus: (id: string) => void;
  markAllMessagesRead: () => void;
  sendAdminWhatsappReply: (text: string, threadId?: string) => void;
  triggerDemoWhatsappAlert: (
    type: "visitor_hold" | "payment_slip" | "daily_summary"
  ) => void;
  handleWhatsappGateAction: (
    messageId: string,
    decision: "approve" | "reject"
  ) => WhatsappGateActionResult | null;
  markBillPaid: (billId: string) => void;
  markBillPending: (billId: string) => void;
  addBillingCustomer: (input: {
    customerName: string;
    plate: string;
    vehicleType: AllowedVehicle;
    phone: string;
    planLabel: string;
    monthlyFeePKR: number;
    dueDate: string;
    syncToMasterSheet?: boolean;
  }) => void;
  sendBillingWhatsappMessage: (
    billId: string,
    type: "reminder" | "receipt"
  ) => void;
  sendBulkOverdueReminders: () => number;
}

const ParkingDemoContext = createContext<ParkingDemoContextValue | undefined>(
  undefined
);

export function ParkingDemoProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, dispatch] = useReducer(providerReducer, {
    isHydrated: false,
    selectedSize: null,
    demoData: EMPTY_DATA,
    createdAt: null,
  });

  const todayDateKey = useSyncExternalStore(
    subscribeToClock,
    () => getTodayDateKey(),
    () => ""
  );
  const todayFormattedDate = useSyncExternalStore(
    subscribeToClock,
    () => getFormattedDate(),
    () => ""
  );
  const nowMinute = useSyncExternalStore(
    subscribeToClock,
    () => Math.floor(Date.now() / 60_000),
    () => 0
  );

  const nextResetRemainingLabel = getRemainingResetLabel(
    state.createdAt,
    nowMinute * 60_000
  );

  // Initial load from localStorage with strict version + date + 24h TTL validation
  useEffect(() => {
    const stored = loadDemoFromStorage();
    const now = new Date();

    if (stored && stored.selectedSize) {
      const freshData =
        stored.state ?? generateSeedData(stored.selectedSize, now);
      if (!stored.state) {
        saveDemoToStorage(stored.selectedSize, freshData, stored.createdAt);
      }
      dispatch({
        type: "HYDRATE",
        selectedSize: stored.selectedSize,
        demoData: freshData,
        createdAt: stored.createdAt,
      });
    } else {
      dispatch({
        type: "HYDRATE",
        selectedSize: null,
        demoData: EMPTY_DATA,
        createdAt: null,
      });
    }
  }, []);

  // Periodic + tab-focus freshness check for midnight rollover or 24h TTL expiry
  useEffect(() => {
    if (!state.isHydrated || !state.selectedSize || state.createdAt === null) {
      return;
    }

    const activeSize = state.selectedSize;
    const activeCreatedAt = state.createdAt;
    const activeData = state.demoData;

    const verifyFreshness = () => {
      const now = new Date();
      const currentKey = getTodayDateKey(now);
      const fresh = isPayloadFresh({
        version: DEMO_SCHEMA_VERSION,
        dateKey: todayDateKey,
        createdAt: activeCreatedAt,
        selectedSize: activeSize,
        state: activeData,
      });

      if (!fresh || currentKey !== todayDateKey) {
        clearDemoStorage();
        const regenerated = generateSeedData(activeSize, now);
        const saved = saveDemoToStorage(activeSize, regenerated);
        dispatch({
          type: "SET_SESSION",
          selectedSize: activeSize,
          demoData: regenerated,
          createdAt: saved.createdAt,
        });
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        verifyFreshness();
      }
    };

    const intervalId = window.setInterval(verifyFreshness, 60_000);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    state.isHydrated,
    state.selectedSize,
    state.createdAt,
    state.demoData,
    todayDateKey,
  ]);

  const { isHydrated, selectedSize, demoData, createdAt } = state;

  const preset = useMemo<ParkingPreset | null>(
    () => (selectedSize ? PARKING_PRESETS[selectedSize] : null),
    [selectedSize]
  );

  const persistNextData = useCallback(
    (nextData: ParkingDemoData) => {
      if (selectedSize) {
        saveDemoToStorage(selectedSize, nextData, createdAt ?? undefined);
      }
    },
    [selectedSize, createdAt]
  );

  const updateData = useCallback(
    (updater: (prev: ParkingDemoData) => ParkingDemoData) => {
      dispatch({
        type: "UPDATE_DATA",
        updater: (prev) => {
          const next = updater(prev);
          persistNextData(next);
          return next;
        },
      });
    },
    [persistNextData]
  );

  const selectParkingSize = useCallback((size: ParkingSize) => {
    const now = new Date();
    const freshData = generateSeedData(size, now);
    const saved = saveDemoToStorage(size, freshData);
    dispatch({
      type: "SET_SESSION",
      selectedSize: size,
      demoData: freshData,
      createdAt: saved.createdAt,
    });
  }, []);

  const resetFreshDemo = useCallback(() => {
    const now = new Date();
    clearDemoStorage();

    if (selectedSize) {
      const freshData = generateSeedData(selectedSize, now);
      const saved = saveDemoToStorage(selectedSize, freshData);
      dispatch({
        type: "SET_SESSION",
        selectedSize,
        demoData: freshData,
        createdAt: saved.createdAt,
      });
    } else {
      dispatch({
        type: "SET_SESSION",
        selectedSize: null,
        demoData: EMPTY_DATA,
        createdAt: null,
      });
    }
  }, [selectedSize]);

  const clearSelectedSize = useCallback(() => {
    clearDemoStorage();
    dispatch({
      type: "SET_SESSION",
      selectedSize: null,
      demoData: EMPTY_DATA,
      createdAt: null,
    });
  }, []);

  // Derived metrics computed strictly from state arrays
  const vehiclesInside = useMemo(
    () => getVehiclesInside(demoData.gateLogs),
    [demoData.gateLogs]
  );

  const occupiedSlotsCount = useMemo(() => {
    if (!preset) return 0;
    return Math.min(preset.totalSlots, vehiclesInside.size);
  }, [preset, vehiclesInside]);

  const freeSlotsCount = useMemo(() => {
    if (!preset) return 0;
    return Math.max(0, preset.totalSlots - occupiedSlotsCount);
  }, [preset, occupiedSlotsCount]);

  const todayEntriesCount = demoData.gateLogs.length;
  const masterSheetCount = demoData.masterSheet.length;

  const unreadWhatsappCount = useMemo(
    () => demoData.whatsappMessages.filter((m) => !m.isRead).length,
    [demoData.whatsappMessages]
  );

  const pendingBillingCount = useMemo(
    () => demoData.billingRecords.filter((b) => b.status !== "Paid").length,
    [demoData.billingRecords]
  );

  const processGateScan = useCallback(
    (input: GateScanInput): GateScanOutcome => {
      if (!isAllowedVehicle(input.vehicleType)) {
        throw new Error(
          `Policy violation: "${input.vehicleType}" is not an allowed vehicle.`
        );
      }

      const normalizedPlate = input.plate.trim().toUpperCase();
      const nowIso = new Date().toISOString();
      const matched = demoData.masterSheet.find(
        (item) => item.plate.toUpperCase() === normalizedPlate
      );
      const inside = getVehiclesInside(demoData.gateLogs);
      const newLogId = `GL-${Date.now()}`;

      let accessStatus: GateAccessStatus = "Authorized";
      let gateAction: GateAction = "Auto Opened";
      let barrierStatus: BarrierStatus = "OPENING";
      let reason = "Authorized vehicle — Barrier auto-opened";
      let newAlert: WhatsAppMessageRecord | null = null;

      if (matched?.status === "Blocked") {
        accessStatus = "Blacklisted";
        gateAction = "Blocked";
        barrierStatus = "BLACKLISTED";
        reason = `Blacklisted vehicle (${matched.ownerName}) — Gate locked`;
        newAlert = {
          id: `WA-${Date.now()}-BLK`,
          channel: "Security",
          senderName: `Security Alert • ${input.gateName}`,
          direction: "incoming",
          text: `URGENT: Blacklisted plate ${normalizedPlate} (${input.vehicleType}) attempted ${input.direction} at ${input.gateName}. Barrier locked closed.`,
          timestamp: nowIso,
          isRead: false,
        };
      } else if (input.direction === "OUT") {
        accessStatus = "Authorized";
        gateAction = "Auto Opened";
        barrierStatus = "OPENING";
        if (!inside.has(normalizedPlate)) {
          reason = "Exit without entry record — flagged";
          newAlert = {
            id: `WA-${Date.now()}-EXIT`,
            channel: "Security",
            senderName: `Security Alert • ${input.gateName}`,
            direction: "incoming",
            text: `Exit Flagged: ${input.vehicleType} (${normalizedPlate}) exited at ${input.gateName} without an active IN record.`,
            timestamp: nowIso,
            isRead: false,
          };
        } else {
          reason = matched
            ? `Exit cleared for ${matched.ownerName}`
            : "Visitor exit cleared — Barrier auto-opened";
        }
      } else if (inside.has(normalizedPlate)) {
        accessStatus = "Hold";
        gateAction = "Anti-Passback";
        barrierStatus = "HOLD";
        reason = "Anti-passback: vehicle already inside";
        newAlert = {
          id: `WA-${Date.now()}-APB`,
          channel: "Security",
          senderName: `Security Alert • ${input.gateName}`,
          direction: "incoming",
          text: `Anti-Passback Alert: ${normalizedPlate} (${input.vehicleType}) scanned IN at ${input.gateName} while already inside.`,
          timestamp: nowIso,
          isRead: false,
        };
      } else if (preset && inside.size >= preset.totalSlots) {
        accessStatus = "Hold";
        gateAction = "Parking Full";
        barrierStatus = "FULL";
        reason = "Parking FULL — entry denied";
        newAlert = {
          id: `WA-${Date.now()}-FULL`,
          channel: "Gate Alerts",
          senderName: `Parking AI Bot • ${input.gateName}`,
          direction: "incoming",
          text: `Parking FULL at ${input.gateName}: ${normalizedPlate} turned away (${inside.size}/${preset.totalSlots}).`,
          timestamp: nowIso,
          isRead: false,
        };
      } else if (matched && matched.status === "Authorized") {
        accessStatus = "Authorized";
        gateAction = "Auto Opened";
        barrierStatus = "OPENING";
        reason = `Whitelisted (${matched.category}) — ${matched.ownerName}`;
      } else {
        accessStatus = "Hold";
        gateAction = "Manual Hold";
        barrierStatus = "HOLD";
        reason = "Unregistered visitor — Guard approval required";
        newAlert = {
          id: `WA-${Date.now()}-HLD`,
          channel: "Gate Alerts",
          senderName: `Parking AI Bot • ${input.gateName}`,
          direction: "incoming",
          text: `Visitor Hold: Unregistered ${input.vehicleType} (${normalizedPlate}) waiting at ${input.gateName}. Approve or Reject entry?`,
          timestamp: nowIso,
          isRead: false,
          relatedLogId: newLogId,
          actionStatus: "pending",
        };
      }

      const newLog: GateLogRecord = {
        id: newLogId,
        plate: normalizedPlate,
        vehicleType: input.vehicleType,
        gateName: input.gateName,
        direction: input.direction,
        timestamp: nowIso,
        accessStatus,
        gateAction,
      };

      updateData((prev) => ({
        ...prev,
        gateLogs: [newLog, ...prev.gateLogs],
        whatsappMessages: newAlert
          ? [newAlert, ...prev.whatsappMessages]
          : prev.whatsappMessages,
      }));

      return {
        log: newLog,
        matchedOwner: matched?.ownerName,
        barrierStatus,
        reason,
      };
    },
    [demoData.masterSheet, demoData.gateLogs, preset, updateData]
  );

  const resolveGateHold = useCallback(
    (
      logId: string,
      decision: "approve" | "reject",
      source: "Gate Panel" | "WhatsApp"
    ): HoldDecisionResult => {
      const isFull =
        decision === "approve" &&
        !!preset &&
        getVehiclesInside(demoData.gateLogs).size >= preset.totalSlots;
      const result: HoldDecisionResult = isFull ? "full" : decision;
      const nowIso = new Date().toISOString();

      updateData((prev) => {
        const nextLogs = prev.gateLogs.map((log) => {
          if (log.id !== logId) return log;
          if (result === "approve") {
            return {
              ...log,
              accessStatus: "Authorized" as const,
              gateAction: "Guard Approved" as const,
            };
          }
          if (result === "reject") {
            return {
              ...log,
              accessStatus: "Blacklisted" as const,
              gateAction: "Blocked" as const,
            };
          }
          return { ...log, gateAction: "Parking Full" as const };
        });

        const nextMessages = prev.whatsappMessages.map((m) =>
          m.relatedLogId === logId
            ? {
                ...m,
                isRead: true,
                actionStatus: (result === "approve"
                  ? "approved"
                  : "rejected") as WhatsAppMessageRecord["actionStatus"],
              }
            : m
        );

        const confirmMsg: WhatsAppMessageRecord = {
          id: `WA-${Date.now()}-CFM`,
          channel: "Gate Alerts",
          senderName: "Parking AI Bot",
          direction: "incoming",
          text:
            result === "approve"
              ? `Approved via ${source}: barrier opened, slots updated.`
              : result === "reject"
              ? `Rejected via ${source}: barrier kept locked.`
              : `Cannot approve via ${source}: parking is FULL.`,
          timestamp: nowIso,
          isRead: true,
        };

        return {
          ...prev,
          gateLogs: nextLogs,
          whatsappMessages: [confirmMsg, ...nextMessages],
        };
      });

      return result;
    },
    [demoData.gateLogs, preset, updateData]
  );

  const approveVisitorHold = useCallback(
    (logId: string): HoldDecisionResult =>
      resolveGateHold(logId, "approve", "Gate Panel"),
    [resolveGateHold]
  );

  const rejectVisitorHold = useCallback(
    (logId: string): HoldDecisionResult =>
      resolveGateHold(logId, "reject", "Gate Panel"),
    [resolveGateHold]
  );

  const handleWhatsappGateAction = useCallback(
    (
      messageId: string,
      decision: "approve" | "reject"
    ): WhatsappGateActionResult | null => {
      const targetMsg = demoData.whatsappMessages.find(
        (m) => m.id === messageId
      );
      if (targetMsg?.relatedLogId) {
        const result = resolveGateHold(
          targetMsg.relatedLogId,
          decision,
          "WhatsApp"
        );
        return { logId: targetMsg.relatedLogId, result };
      }

      updateData((prev) => ({
        ...prev,
        whatsappMessages: prev.whatsappMessages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                isRead: true,
                actionStatus: (decision === "approve"
                  ? "approved"
                  : "rejected") as WhatsAppMessageRecord["actionStatus"],
              }
            : m
        ),
      }));
      return null;
    },
    [demoData.whatsappMessages, resolveGateHold, updateData]
  );

  const addMasterVehicle = useCallback(
    (input: {
      plate: string;
      ownerName: string;
      phone: string;
      category: MasterVehicleCategory;
      vehicleType: AllowedVehicle;
    }) => {
      if (!isAllowedVehicle(input.vehicleType)) {
        throw new Error(
          `Policy violation: "${input.vehicleType}" is not an allowed vehicle.`
        );
      }
      const normalizedPlate = input.plate.trim().toUpperCase();
      const newRecord: MasterSheetRecord = {
        id: `MS-${Date.now()}`,
        plate: normalizedPlate,
        ownerName: input.ownerName.trim(),
        phone: input.phone.trim(),
        category: input.category,
        vehicleType: input.vehicleType,
        status: "Authorized",
      };

      updateData((prev) => ({
        ...prev,
        masterSheet: [newRecord, ...prev.masterSheet],
      }));
    },
    [updateData]
  );

  const toggleMasterVehicleStatus = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        masterSheet: prev.masterSheet.map((record) =>
          record.id === id
            ? {
                ...record,
                status:
                  record.status === "Authorized" ? "Blocked" : "Authorized",
              }
            : record
        ),
      }));
    },
    [updateData]
  );

  const deleteMasterVehicle = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        masterSheet: prev.masterSheet.filter((record) => record.id !== id),
      }));
    },
    [updateData]
  );

  const markMessageRead = useCallback(
    (id: string) => {
      updateData((prev) => {
        const target = prev.whatsappMessages.find((m) => m.id === id);
        if (!target || target.isRead) return prev;
        return {
          ...prev,
          whatsappMessages: prev.whatsappMessages.map((m) =>
            m.id === id ? { ...m, isRead: true } : m
          ),
        };
      });
    },
    [updateData]
  );

  const toggleMessageReadStatus = useCallback(
    (id: string) => {
      updateData((prev) => ({
        ...prev,
        whatsappMessages: prev.whatsappMessages.map((m) =>
          m.id === id ? { ...m, isRead: !m.isRead } : m
        ),
      }));
    },
    [updateData]
  );

  const markAllMessagesRead = useCallback(() => {
    updateData((prev) => ({
      ...prev,
      whatsappMessages: prev.whatsappMessages.map((m) => ({
        ...m,
        isRead: true,
      })),
    }));
  }, [updateData]);

  const sendAdminWhatsappReply = useCallback(
    (text: string, threadId?: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const targetThreadId = threadId ?? "bot";
      const nowIso = new Date().toISOString();
      const outgoingMsg: WhatsAppMessageRecord = {
        id: `WA-${Date.now()}-ADM`,
        threadId: targetThreadId,
        channel: "Daily Summary",
        senderName: "Site Admin (You)",
        direction: "outgoing",
        text: trimmed,
        timestamp: nowIso,
        isRead: true,
      };

      updateData((prev) => ({
        ...prev,
        whatsappMessages: [outgoingMsg, ...prev.whatsappMessages],
      }));

      const lower = trimmed.toLowerCase();
      window.setTimeout(() => {
        updateData((prev) => {
          const totalCap = preset?.totalSlots ?? 30;
          const liveOccupied = Math.min(
            totalCap,
            getVehiclesInside(prev.gateLogs).size
          );
          const liveFree = Math.max(0, totalCap - liveOccupied);
          const liveEntries = prev.gateLogs.length;
          const livePendingBills = prev.billingRecords.filter(
            (b) => b.status !== "Paid"
          ).length;

          let replyText = "";
          let replyChannel: WhatsAppMessageRecord["channel"] = "Daily Summary";

          if (lower.includes("slot") || lower.includes("free")) {
            replyText = `Live Capacity (${preset?.label ?? "Site"} • ${todayFormattedDate}): ${liveOccupied}/${totalCap} slots occupied, ${liveFree} free slots available.`;
          } else if (
            lower.includes("bill") ||
            lower.includes("due") ||
            lower.includes("monthly")
          ) {
            replyChannel = "Billing Bot";
            const fmt = (n: number) =>
              `PKR ${new Intl.NumberFormat("en-PK").format(n)}`;
            const totalBilled = prev.billingRecords.reduce(
              (s, b) => s + b.monthlyFeePKR,
              0
            );
            const paidList = prev.billingRecords.filter(
              (b) => b.status === "Paid"
            );
            const pendingList = prev.billingRecords.filter(
              (b) => b.status === "Pending"
            );
            const overdueList = prev.billingRecords.filter(
              (b) => b.status === "Overdue"
            );
            const collectedPKR = paidList.reduce(
              (s, b) => s + b.monthlyFeePKR,
              0
            );
            const dueList = [...overdueList, ...pendingList];
            const duePKR = dueList.reduce((s, b) => s + b.monthlyFeePKR, 0);
            const rate =
              prev.billingRecords.length > 0
                ? Math.round(
                    (paidList.length / prev.billingRecords.length) * 100
                  )
                : 0;
            const topDue = dueList
              .slice(0, 3)
              .map(
                (b) =>
                  `• ${b.customerName} (${b.plate}): ${fmt(b.monthlyFeePKR)} [${b.status}]`
              )
              .join("\n");

            replyText = [
              `Monthly Billing Breakdown (${todayFormattedDate}):`,
              `Total Billed: ${fmt(totalBilled)} (${prev.billingRecords.length} subscribers)`,
              `Collected: ${fmt(collectedPKR)} (${paidList.length} Paid • ${rate}%)`,
              `Pending/Overdue: ${fmt(duePKR)} (${pendingList.length} Pending, ${overdueList.length} Overdue)`,
              topDue ? `Top Due Accounts:\n${topDue}` : "All accounts are Paid!",
            ].join("\n");
          } else if (targetThreadId !== "bot") {
            replyText = `Message logged & forwarded to ${targetThreadId}.`;
          } else {
            replyText = `Today's Summary (${todayFormattedDate} • ${preset?.label ?? "Site"}): ${liveOccupied}/${totalCap} occupied (${liveFree} free), ${liveEntries} gate events today, ${livePendingBills} pending bills.`;
          }

          const botReply: WhatsAppMessageRecord = {
            id: `WA-${Date.now()}-BOT`,
            threadId: targetThreadId,
            channel: replyChannel,
            senderName: "Smart Parking AI Bot (+92 300 0000101)",
            direction: "incoming",
            text: replyText,
            timestamp: new Date().toISOString(),
            isRead: true,
          };

          return {
            ...prev,
            whatsappMessages: [botReply, ...prev.whatsappMessages],
          };
        });
      }, 450);
    },
    [preset, todayFormattedDate, updateData]
  );

  const triggerDemoWhatsappAlert = useCallback(
    (type: "visitor_hold" | "payment_slip" | "daily_summary") => {
      const nowIso = new Date().toISOString();
      const gateName = preset?.gateNames[0] ?? "Main Gate 1";

      if (type === "visitor_hold") {
        const randomNum = 1000 + (Date.now() % 8999);
        const plate = `LHR-${randomNum}`;
        const vehicleType =
          ALLOWED_VEHICLES[randomNum % ALLOWED_VEHICLES.length];
        const newLogId = `GL-${Date.now()}-WA`;
        const newLog: GateLogRecord = {
          id: newLogId,
          plate,
          vehicleType,
          gateName,
          direction: "IN",
          timestamp: nowIso,
          accessStatus: "Hold",
          gateAction: "Manual Hold",
        };
        const newMsg: WhatsAppMessageRecord = {
          id: `WA-${Date.now()}-VH`,
          channel: "Gate Alerts",
          senderName: `Parking AI Bot • ${gateName}`,
          direction: "incoming",
          text: `Visitor Hold: Unregistered ${vehicleType} (${plate}) arrived at ${gateName}. Approve or Reject entry?`,
          timestamp: nowIso,
          isRead: false,
          relatedLogId: newLogId,
          actionStatus: "pending",
        };
        updateData((prev) => ({
          ...prev,
          gateLogs: [newLog, ...prev.gateLogs],
          whatsappMessages: [newMsg, ...prev.whatsappMessages],
        }));
        return;
      }

      if (type === "payment_slip") {
        const newMsg: WhatsAppMessageRecord = {
          id: `WA-${Date.now()}-PAY`,
          channel: "Billing Bot",
          senderName: "Billing Automation Bot",
          direction: "incoming",
          text: `Payment Slip Received (${todayFormattedDate}): PKR 4,500 bank transfer uploaded by Tariq Mehmood (LEA-1100).`,
          timestamp: nowIso,
          isRead: false,
        };
        updateData((prev) => ({
          ...prev,
          whatsappMessages: [newMsg, ...prev.whatsappMessages],
        }));
        return;
      }

      const newMsg: WhatsAppMessageRecord = {
        id: `WA-${Date.now()}-SUM`,
        channel: "Daily Summary",
        senderName: "Parking AI Summary Bot",
        direction: "incoming",
        text: `Live Digest (${todayFormattedDate} • ${preset?.label ?? "Site"}): ${occupiedSlotsCount}/${preset?.totalSlots ?? 30} occupied, ${todayEntriesCount} gate logs recorded.`,
        timestamp: nowIso,
        isRead: false,
      };
      updateData((prev) => ({
        ...prev,
        whatsappMessages: [newMsg, ...prev.whatsappMessages],
      }));
    },
    [
      occupiedSlotsCount,
      preset,
      todayEntriesCount,
      todayFormattedDate,
      updateData,
    ]
  );

  const markBillPaid = useCallback(
    (billId: string) => {
      const nowIso = new Date().toISOString();
      updateData((prev) => {
        const target = prev.billingRecords.find((b) => b.id === billId);
        if (!target) return prev;

        const nextBilling = prev.billingRecords.map((b) =>
          b.id === billId
            ? { ...b, status: "Paid" as const, paidAt: nowIso }
            : b
        );

        const formattedFee = new Intl.NumberFormat("en-PK").format(
          target.monthlyFeePKR
        );
        const receiptMsg: WhatsAppMessageRecord = {
          id: `WA-${Date.now()}-PAID`,
          channel: "Billing Bot",
          senderName: "Billing Automation Bot",
          direction: "incoming",
          text: `Payment Received (${todayFormattedDate}): PKR ${formattedFee} collected from ${target.customerName} (${target.plate}) for ${target.billingMonth}. Receipt ${target.id} issued.`,
          timestamp: nowIso,
          isRead: false,
        };

        return {
          ...prev,
          billingRecords: nextBilling,
          whatsappMessages: [receiptMsg, ...prev.whatsappMessages],
        };
      });
    },
    [todayFormattedDate, updateData]
  );

  const markBillPending = useCallback(
    (billId: string) => {
      updateData((prev) => ({
        ...prev,
        billingRecords: prev.billingRecords.map((b) =>
          b.id === billId
            ? { ...b, status: "Pending" as const, paidAt: undefined }
            : b
        ),
      }));
    },
    [updateData]
  );

  const addBillingCustomer = useCallback(
    (input: {
      customerName: string;
      plate: string;
      vehicleType: AllowedVehicle;
      phone: string;
      planLabel: string;
      monthlyFeePKR: number;
      dueDate: string;
      syncToMasterSheet?: boolean;
    }) => {
      if (!isAllowedVehicle(input.vehicleType)) {
        throw new Error(
          `Policy violation: "${input.vehicleType}" is not an allowed vehicle.`
        );
      }
      const normalizedPlate = input.plate.trim().toUpperCase();
      const billingMonth = new Date().toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });

      const newBill: BillingRecord = {
        id: `BILL-${100 + (Date.now() % 900)}`,
        customerName: input.customerName.trim(),
        plate: normalizedPlate,
        vehicleType: input.vehicleType,
        phone: input.phone.trim() || "030176xxxxx",
        planLabel: input.planLabel.trim() || "Monthly Parking Pass",
        billingMonth,
        monthlyFeePKR: Math.max(500, Number(input.monthlyFeePKR) || 4500),
        dueDate: input.dueDate || getTodayDateKey(),
        status: "Pending",
      };

      updateData((prev) => {
        let nextMaster = prev.masterSheet;
        if (input.syncToMasterSheet) {
          const exists = prev.masterSheet.some(
            (m) => m.plate.toUpperCase() === normalizedPlate
          );
          if (!exists) {
            nextMaster = [
              {
                id: `MS-${Date.now()}`,
                plate: normalizedPlate,
                ownerName: newBill.customerName,
                phone: newBill.phone,
                category: "Monthly Pass",
                vehicleType: newBill.vehicleType,
                status: "Authorized",
              },
              ...prev.masterSheet,
            ];
          }
        }

        return {
          ...prev,
          masterSheet: nextMaster,
          billingRecords: [newBill, ...prev.billingRecords],
        };
      });
    },
    [updateData]
  );

  const sendBillingWhatsappMessage = useCallback(
    (billId: string, type: "reminder" | "receipt") => {
      const nowIso = new Date().toISOString();
      updateData((prev) => {
        const target = prev.billingRecords.find((b) => b.id === billId);
        if (!target) return prev;

        const formattedFee = new Intl.NumberFormat("en-PK").format(
          target.monthlyFeePKR
        );
        const text =
          type === "receipt"
            ? `WhatsApp Receipt Sent (${todayFormattedDate}): Dear ${target.customerName}, your parking fee of PKR ${formattedFee} for ${target.plate} (${target.billingMonth}) is PAID. Shukriya!`
            : `WhatsApp Reminder Sent (${todayFormattedDate}): Dear ${target.customerName}, your monthly parking fee of PKR ${formattedFee} for ${target.plate} (${target.billingMonth}) is ${target.status}. Please settle by ${target.dueDate}.`;

        const newMsg: WhatsAppMessageRecord = {
          id: `WA-${Date.now()}-${type === "receipt" ? "RCP" : "REM"}`,
          channel: "Billing Bot",
          senderName: "Billing Automation Bot",
          direction: "incoming",
          text,
          timestamp: nowIso,
          isRead: false,
        };

        return {
          ...prev,
          billingRecords: prev.billingRecords.map((b) =>
            b.id === billId ? { ...b, lastReminderSentAt: nowIso } : b
          ),
          whatsappMessages: [newMsg, ...prev.whatsappMessages],
        };
      });
    },
    [todayFormattedDate, updateData]
  );

  const sendBulkOverdueReminders = useCallback((): number => {
    const nowIso = new Date().toISOString();
    const dueCount = demoData.billingRecords.filter(
      (b) => b.status !== "Paid"
    ).length;
    if (dueCount === 0) return 0;

    updateData((prev) => {
      const dueList = prev.billingRecords.filter((b) => b.status !== "Paid");
      if (dueList.length === 0) return prev;

      const totalDuePKR = dueList.reduce((acc, b) => acc + b.monthlyFeePKR, 0);
      const formattedTotal = new Intl.NumberFormat("en-PK").format(totalDuePKR);

      const summaryMsg: WhatsAppMessageRecord = {
        id: `WA-${Date.now()}-BULK`,
        channel: "Billing Bot",
        senderName: "Billing Automation Bot",
        direction: "incoming",
        text: `Bulk Reminder Dispatch (${todayFormattedDate}): Sent ${dueList.length} WhatsApp fee reminders totaling PKR ${formattedTotal} to all Pending & Overdue subscribers.`,
        timestamp: nowIso,
        isRead: false,
      };

      return {
        ...prev,
        billingRecords: prev.billingRecords.map((b) =>
          b.status !== "Paid" ? { ...b, lastReminderSentAt: nowIso } : b
        ),
        whatsappMessages: [summaryMsg, ...prev.whatsappMessages],
      };
    });

    return dueCount;
  }, [demoData.billingRecords, todayFormattedDate, updateData]);

  const value = useMemo<ParkingDemoContextValue>(
    () => ({
      isHydrated,
      selectedSize,
      preset,
      todayDateKey,
      todayFormattedDate,
      schemaVersion: DEMO_SCHEMA_VERSION,
      lastCreatedAt: createdAt,
      nextResetRemainingLabel,
      masterSheet: demoData.masterSheet,
      gateLogs: demoData.gateLogs,
      whatsappMessages: demoData.whatsappMessages,
      billingRecords: demoData.billingRecords,
      vehiclesInside,
      occupiedSlotsCount,
      freeSlotsCount,
      todayEntriesCount,
      masterSheetCount,
      unreadWhatsappCount,
      pendingBillingCount,
      selectParkingSize,
      resetFreshDemo,
      clearSelectedSize,
      processGateScan,
      approveVisitorHold,
      rejectVisitorHold,
      addMasterVehicle,
      toggleMasterVehicleStatus,
      deleteMasterVehicle,
      markMessageRead,
      toggleMessageReadStatus,
      markAllMessagesRead,
      sendAdminWhatsappReply,
      triggerDemoWhatsappAlert,
      handleWhatsappGateAction,
      markBillPaid,
      markBillPending,
      addBillingCustomer,
      sendBillingWhatsappMessage,
      sendBulkOverdueReminders,
    }),
    [
      isHydrated,
      selectedSize,
      preset,
      todayDateKey,
      todayFormattedDate,
      createdAt,
      nextResetRemainingLabel,
      demoData,
      vehiclesInside,
      occupiedSlotsCount,
      freeSlotsCount,
      todayEntriesCount,
      masterSheetCount,
      unreadWhatsappCount,
      pendingBillingCount,
      selectParkingSize,
      resetFreshDemo,
      clearSelectedSize,
      processGateScan,
      approveVisitorHold,
      rejectVisitorHold,
      addMasterVehicle,
      toggleMasterVehicleStatus,
      deleteMasterVehicle,
      markMessageRead,
      toggleMessageReadStatus,
      markAllMessagesRead,
      sendAdminWhatsappReply,
      triggerDemoWhatsappAlert,
      handleWhatsappGateAction,
      markBillPaid,
      markBillPending,
      addBillingCustomer,
      sendBillingWhatsappMessage,
      sendBulkOverdueReminders,
    ]
  );

  return (
    <ParkingDemoContext.Provider value={value}>
      {children}
    </ParkingDemoContext.Provider>
  );
}

export function useParkingDemo(): ParkingDemoContextValue {
  const ctx = useContext(ParkingDemoContext);
  if (!ctx) {
    throw new Error("useParkingDemo must be used within a ParkingDemoProvider");
  }
  return ctx;
}
