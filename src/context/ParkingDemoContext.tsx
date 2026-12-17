"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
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
import { generateSeedData } from "@/lib/seedGenerator";
import type {
  BarrierStatus,
  BillingRecord,
  GateAction,
  GateAccessStatus,
  GateLogRecord,
  GateScanInput,
  GateScanOutcome,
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
  approveVisitorHold: (logId: string) => void;
  rejectVisitorHold: (logId: string) => void;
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
  sendAdminWhatsappReply: (text: string) => void;
  triggerDemoWhatsappAlert: (
    type: "visitor_hold" | "payment_slip" | "daily_summary"
  ) => void;
  handleWhatsappGateAction: (
    messageId: string,
    decision: "approve" | "reject"
  ) => void;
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
  const [isHydrated, setIsHydrated] = useState(false);
  const [selectedSize, setSelectedSize] = useState<ParkingSize | null>(null);
  const [demoData, setDemoData] = useState<ParkingDemoData>(EMPTY_DATA);
  const [createdAt, setCreatedAt] = useState<number | null>(null);
  const [todayDateKey, setTodayDateKey] = useState<string>("");
  const [todayFormattedDate, setTodayFormattedDate] = useState<string>("");
  const [nextResetRemainingLabel, setNextResetRemainingLabel] =
    useState<string>("Resets in 24h 00m");

  // Initial load from localStorage with strict version + date + 24h TTL validation
  useEffect(() => {
    const stored = loadDemoFromStorage();
    const now = new Date();
    setTodayDateKey(getTodayDateKey(now));
    setTodayFormattedDate(getFormattedDate(now));

    if (stored && stored.selectedSize) {
      const freshData =
        stored.state ?? generateSeedData(stored.selectedSize, now);
      setSelectedSize(stored.selectedSize);
      setDemoData(freshData);
      setCreatedAt(stored.createdAt);
      setNextResetRemainingLabel(getRemainingResetLabel(stored.createdAt));
      if (!stored.state) {
        saveDemoToStorage(stored.selectedSize, freshData, stored.createdAt);
      }
    } else {
      setSelectedSize(null);
      setDemoData(EMPTY_DATA);
      setCreatedAt(null);
      setNextResetRemainingLabel("Resets in 24h 00m");
    }
    setIsHydrated(true);
  }, []);

  // Periodic + tab-focus freshness check for midnight rollover or 24h TTL expiry
  useEffect(() => {
    if (!isHydrated) return;

    const verifyFreshness = () => {
      const now = new Date();
      const currentKey = getTodayDateKey(now);
      setTodayDateKey(currentKey);
      setTodayFormattedDate(getFormattedDate(now));
      setNextResetRemainingLabel(getRemainingResetLabel(createdAt));

      if (!selectedSize || createdAt === null) return;

      const fresh = isPayloadFresh({
        version: DEMO_SCHEMA_VERSION,
        dateKey: todayDateKey,
        createdAt,
        selectedSize,
        state: demoData,
      });

      if (!fresh || currentKey !== todayDateKey) {
        clearDemoStorage();
        const regenerated = generateSeedData(selectedSize, now);
        const saved = saveDemoToStorage(selectedSize, regenerated);
        setDemoData(regenerated);
        setCreatedAt(saved.createdAt);
        setNextResetRemainingLabel(getRemainingResetLabel(saved.createdAt));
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
  }, [isHydrated, selectedSize, createdAt, todayDateKey, demoData]);

  const selectParkingSize = useCallback((size: ParkingSize) => {
    const now = new Date();
    const freshData = generateSeedData(size, now);
    const saved = saveDemoToStorage(size, freshData);
    setSelectedSize(size);
    setDemoData(freshData);
    setCreatedAt(saved.createdAt);
    setNextResetRemainingLabel(getRemainingResetLabel(saved.createdAt));
    setTodayDateKey(getTodayDateKey(now));
    setTodayFormattedDate(getFormattedDate(now));
  }, []);

  const resetFreshDemo = useCallback(() => {
    const now = new Date();
    clearDemoStorage();
    setTodayDateKey(getTodayDateKey(now));
    setTodayFormattedDate(getFormattedDate(now));

    if (selectedSize) {
      const freshData = generateSeedData(selectedSize, now);
      const saved = saveDemoToStorage(selectedSize, freshData);
      setDemoData(freshData);
      setCreatedAt(saved.createdAt);
      setNextResetRemainingLabel(getRemainingResetLabel(saved.createdAt));
    } else {
      setDemoData(EMPTY_DATA);
      setCreatedAt(null);
      setNextResetRemainingLabel("Resets in 24h 00m");
    }
  }, [selectedSize]);

  const clearSelectedSize = useCallback(() => {
    clearDemoStorage();
    setSelectedSize(null);
    setDemoData(EMPTY_DATA);
    setCreatedAt(null);
  }, []);

  const persistNextData = useCallback(
    (nextData: ParkingDemoData) => {
      if (selectedSize) {
        saveDemoToStorage(selectedSize, nextData, createdAt ?? undefined);
      }
    },
    [selectedSize, createdAt]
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
        reason = matched
          ? `Exit cleared for ${matched.ownerName}`
          : "Visitor exit cleared — Barrier auto-opened";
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

      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
          ...prev,
          gateLogs: [newLog, ...prev.gateLogs],
          whatsappMessages: newAlert
            ? [newAlert, ...prev.whatsappMessages]
            : prev.whatsappMessages,
        };
        persistNextData(nextData);
        return nextData;
      });

      return {
        log: newLog,
        matchedOwner: matched?.ownerName,
        barrierStatus,
        reason,
      };
    },
    [demoData.masterSheet, persistNextData]
  );

  const approveVisitorHold = useCallback(
    (logId: string) => {
      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
          ...prev,
          gateLogs: prev.gateLogs.map((log) =>
            log.id === logId
              ? {
                  ...log,
                  accessStatus: "Authorized",
                  gateAction: "Guard Approved",
                }
              : log
          ),
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
  );

  const rejectVisitorHold = useCallback(
    (logId: string) => {
      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
          ...prev,
          gateLogs: prev.gateLogs.map((log) =>
            log.id === logId
              ? {
                  ...log,
                  accessStatus: "Blacklisted",
                  gateAction: "Blocked",
                }
              : log
          ),
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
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

      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
          ...prev,
          masterSheet: [newRecord, ...prev.masterSheet],
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
  );

  const toggleMasterVehicleStatus = useCallback(
    (id: string) => {
      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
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
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
  );

  const deleteMasterVehicle = useCallback(
    (id: string) => {
      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
          ...prev,
          masterSheet: prev.masterSheet.filter((record) => record.id !== id),
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
  );

  const markMessageRead = useCallback(
    (id: string) => {
      setDemoData((prev) => {
        const target = prev.whatsappMessages.find((m) => m.id === id);
        if (!target || target.isRead) return prev;
        const nextData: ParkingDemoData = {
          ...prev,
          whatsappMessages: prev.whatsappMessages.map((m) =>
            m.id === id ? { ...m, isRead: true } : m
          ),
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
  );

  const toggleMessageReadStatus = useCallback(
    (id: string) => {
      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
          ...prev,
          whatsappMessages: prev.whatsappMessages.map((m) =>
            m.id === id ? { ...m, isRead: !m.isRead } : m
          ),
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
  );

  const markAllMessagesRead = useCallback(() => {
    setDemoData((prev) => {
      const nextData: ParkingDemoData = {
        ...prev,
        whatsappMessages: prev.whatsappMessages.map((m) => ({
          ...m,
          isRead: true,
        })),
      };
      persistNextData(nextData);
      return nextData;
    });
  }, [persistNextData]);

  const preset = useMemo<ParkingPreset | null>(
    () => (selectedSize ? PARKING_PRESETS[selectedSize] : null),
    [selectedSize]
  );

  // Derived metrics computed strictly from state arrays
  const occupiedSlotsCount = useMemo(() => {
    if (!preset) return 0;
    let netInside = 0;
    for (const log of demoData.gateLogs) {
      if (
        log.gateAction !== "Auto Opened" &&
        log.gateAction !== "Guard Approved"
      ) {
        continue;
      }
      if (log.direction === "IN") netInside += 1;
      else if (log.direction === "OUT") netInside -= 1;
    }
    return Math.max(0, Math.min(preset.totalSlots, netInside));
  }, [demoData.gateLogs, preset]);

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

  const sendAdminWhatsappReply = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const nowIso = new Date().toISOString();
      const outgoingMsg: WhatsAppMessageRecord = {
        id: `WA-${Date.now()}-ADM`,
        channel: "Daily Summary",
        senderName: "Site Admin (You)",
        direction: "outgoing",
        text: trimmed,
        timestamp: nowIso,
        isRead: true,
      };

      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
          ...prev,
          whatsappMessages: [...prev.whatsappMessages, outgoingMsg],
        };
        persistNextData(nextData);
        return nextData;
      });

      const lower = trimmed.toLowerCase();
      window.setTimeout(() => {
        setDemoData((prev) => {
          let netInside = 0;
          for (const log of prev.gateLogs) {
            if (
              log.gateAction !== "Auto Opened" &&
              log.gateAction !== "Guard Approved"
            ) {
              continue;
            }
            if (log.direction === "IN") netInside += 1;
            else if (log.direction === "OUT") netInside -= 1;
          }
          const totalCap = preset?.totalSlots ?? 30;
          const liveOccupied = Math.max(0, Math.min(totalCap, netInside));
          const liveFree = Math.max(0, totalCap - liveOccupied);
          const liveEntries = prev.gateLogs.length;
          const livePendingBills = prev.billingRecords.filter(
            (b) => b.status !== "Paid"
          ).length;

          let replyText = "";
          let replyChannel: WhatsAppMessageRecord["channel"] = "Daily Summary";

          if (lower.includes("slot") || lower.includes("free")) {
            replyText = `Live Capacity (${preset?.label ?? "Site"} • ${todayFormattedDate}): ${liveOccupied}/${totalCap} slots occupied, ${liveFree} free slots available.`;
          } else if (lower.includes("bill") || lower.includes("due")) {
            replyChannel = "Billing Bot";
            replyText = `Billing Status (${todayFormattedDate}): ${livePendingBills} pending/overdue invoices out of ${prev.billingRecords.length} monthly subscribers.`;
          } else {
            replyText = `Today's Summary (${todayFormattedDate} • ${preset?.label ?? "Site"}): ${liveOccupied}/${totalCap} occupied (${liveFree} free), ${liveEntries} gate events today, ${livePendingBills} pending bills.`;
          }

          const botReply: WhatsAppMessageRecord = {
            id: `WA-${Date.now()}-BOT`,
            channel: replyChannel,
            senderName: "Smart Parking AI Bot",
            direction: "incoming",
            text: replyText,
            timestamp: new Date().toISOString(),
            isRead: true,
          };

          const nextData: ParkingDemoData = {
            ...prev,
            whatsappMessages: [...prev.whatsappMessages, botReply],
          };
          persistNextData(nextData);
          return nextData;
        });
      }, 450);
    },
    [persistNextData, preset, todayFormattedDate]
  );

  const triggerDemoWhatsappAlert = useCallback(
    (type: "visitor_hold" | "payment_slip" | "daily_summary") => {
      const nowIso = new Date().toISOString();
      const gateName = preset?.gateNames[0] ?? "Main Gate 1";

      if (type === "visitor_hold") {
        const randomNum = 1000 + (Date.now() % 8999);
        const plate = `LHR-${randomNum}`;
        const vehicleType = ALLOWED_VEHICLES[randomNum % ALLOWED_VEHICLES.length];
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
        setDemoData((prev) => {
          const nextData: ParkingDemoData = {
            ...prev,
            gateLogs: [newLog, ...prev.gateLogs],
            whatsappMessages: [newMsg, ...prev.whatsappMessages],
          };
          persistNextData(nextData);
          return nextData;
        });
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
        setDemoData((prev) => {
          const nextData: ParkingDemoData = {
            ...prev,
            whatsappMessages: [newMsg, ...prev.whatsappMessages],
          };
          persistNextData(nextData);
          return nextData;
        });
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
      setDemoData((prev) => {
        const nextData: ParkingDemoData = {
          ...prev,
          whatsappMessages: [newMsg, ...prev.whatsappMessages],
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [
      occupiedSlotsCount,
      persistNextData,
      preset,
      todayEntriesCount,
      todayFormattedDate,
    ]
  );

  const handleWhatsappGateAction = useCallback(
    (messageId: string, decision: "approve" | "reject") => {
      setDemoData((prev) => {
        const targetMsg = prev.whatsappMessages.find((m) => m.id === messageId);
        const linkedLogId = targetMsg?.relatedLogId;

        const nextGateLogs = linkedLogId
          ? prev.gateLogs.map((log) =>
              log.id === linkedLogId
                ? {
                    ...log,
                    accessStatus: (decision === "approve"
                      ? "Authorized"
                      : "Blacklisted") as GateAccessStatus,
                    gateAction: (decision === "approve"
                      ? "Guard Approved"
                      : "Blocked") as GateAction,
                  }
                : log
            )
          : prev.gateLogs;

        const confirmMsg: WhatsAppMessageRecord = {
          id: `WA-${Date.now()}-CFM`,
          channel: "Gate Alerts",
          senderName: "Parking AI Bot",
          direction: "incoming",
          text:
            decision === "approve"
              ? "Confirmed via WhatsApp: Boom barrier opened and occupied slots updated."
              : "Confirmed via WhatsApp: Entry rejected and barrier kept locked.",
          timestamp: new Date().toISOString(),
          isRead: true,
        };

        const nextMessages = prev.whatsappMessages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                isRead: true,
                actionStatus: (decision === "approve"
                  ? "approved"
                  : "rejected") as WhatsAppMessageRecord["actionStatus"],
              }
            : m
        );

        const nextData: ParkingDemoData = {
          ...prev,
          gateLogs: nextGateLogs,
          whatsappMessages: [...nextMessages, confirmMsg],
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
  );

  const markBillPaid = useCallback(
    (billId: string) => {
      const nowIso = new Date().toISOString();
      setDemoData((prev) => {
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

        const nextData: ParkingDemoData = {
          ...prev,
          billingRecords: nextBilling,
          whatsappMessages: [receiptMsg, ...prev.whatsappMessages],
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData, todayFormattedDate]
  );

  const markBillPending = useCallback(
    (billId: string) => {
      setDemoData((prev) => {
        const nextBilling = prev.billingRecords.map((b) =>
          b.id === billId
            ? { ...b, status: "Pending" as const, paidAt: undefined }
            : b
        );
        const nextData: ParkingDemoData = {
          ...prev,
          billingRecords: nextBilling,
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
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
        phone: input.phone.trim() || "0300-0000000",
        planLabel: input.planLabel.trim() || "Monthly Parking Pass",
        billingMonth,
        monthlyFeePKR: Math.max(500, Number(input.monthlyFeePKR) || 4500),
        dueDate: input.dueDate || getTodayDateKey(),
        status: "Pending",
      };

      setDemoData((prev) => {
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

        const nextData: ParkingDemoData = {
          ...prev,
          masterSheet: nextMaster,
          billingRecords: [newBill, ...prev.billingRecords],
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData]
  );

  const sendBillingWhatsappMessage = useCallback(
    (billId: string, type: "reminder" | "receipt") => {
      const nowIso = new Date().toISOString();
      setDemoData((prev) => {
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

        const nextBilling = prev.billingRecords.map((b) =>
          b.id === billId ? { ...b, lastReminderSentAt: nowIso } : b
        );

        const nextData: ParkingDemoData = {
          ...prev,
          billingRecords: nextBilling,
          whatsappMessages: [newMsg, ...prev.whatsappMessages],
        };
        persistNextData(nextData);
        return nextData;
      });
    },
    [persistNextData, todayFormattedDate]
  );

  const sendBulkOverdueReminders = useCallback((): number => {
    const nowIso = new Date().toISOString();
    const dueCount = demoData.billingRecords.filter(
      (b) => b.status !== "Paid"
    ).length;
    if (dueCount === 0) return 0;

    setDemoData((prev) => {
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

      const nextBilling = prev.billingRecords.map((b) =>
        b.status !== "Paid" ? { ...b, lastReminderSentAt: nowIso } : b
      );

      const nextData: ParkingDemoData = {
        ...prev,
        billingRecords: nextBilling,
        whatsappMessages: [summaryMsg, ...prev.whatsappMessages],
      };
      persistNextData(nextData);
      return nextData;
    });

    return dueCount;
  }, [demoData.billingRecords, persistNextData, todayFormattedDate]);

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
