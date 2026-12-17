import { PARKING_PRESETS, type ParkingSize } from "@/config/parkingPresets";
import {
  ALLOWED_VEHICLES,
  isAllowedVehicle,
  type AllowedVehicle,
} from "@/config/vehicles";
import { getTodayDateKey } from "@/lib/demoStorage";
import type {
  BillingRecord,
  BillingStatus,
  GateAction,
  GateAccessStatus,
  GateLogRecord,
  MasterSheetRecord,
  MasterVehicleCategory,
  MasterVehicleStatus,
  ParkingDemoData,
  WhatsAppChannel,
  WhatsAppMessageRecord,
} from "@/types/parking";

const OWNER_NAMES = [
  "Tariq Mehmood",
  "Ayesha Siddiqui",
  "Bilal Ahmed",
  "Zainab Raza",
  "Usman Farooq",
  "Sanaullah Khan",
  "Hina Javed",
  "Kamran Qureshi",
  "Faisal Iqbal",
  "Mariam Nawaz",
  "Hamza Sheikh",
  "Nadia Hussain",
  "Salman Mirza",
  "Rabia Butt",
  "Imran Malik",
  "Omer Chaudhry",
  "Sadia Anwar",
  "Adnan Gillani",
  "Farhan Abbasi",
  "Kiran Shah",
];

const PLATE_PREFIXES = ["LEA", "KHI", "ISB", "LHR", "RWP", "MLN"];

const MONTHLY_FEE_BY_VEHICLE: Record<AllowedVehicle, number> = {
  Car: 4500,
  Motorcycle: 1500,
  SUV: 6000,
  "Van / Pickup": 5500,
  "Rickshaw / Loader": 2500,
};

function assertAllowedVehicle(vehicle: string): AllowedVehicle {
  if (!isAllowedVehicle(vehicle)) {
    throw new Error(`Policy violation: "${vehicle}" is not an allowed vehicle.`);
  }
  return vehicle;
}

/**
 * Generates an ISO timestamp on today's local calendar date
 * offset backwards by `minutesAgo` from the current time (clamped to today 00:05).
 */
function relativeTodayIso(now: Date, minutesAgo: number): string {
  const startOfDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    5,
    0,
    0
  );
  const target = new Date(now.getTime() - minutesAgo * 60 * 1000);
  const clamped = target < startOfDay ? startOfDay : target;
  return clamped.toISOString();
}

/**
 * Generates a YYYY-MM-DD date string offset by `dayOffset` relative to today.
 */
function relativeDateKey(now: Date, dayOffset: number): string {
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + dayOffset
  );
  return getTodayDateKey(target);
}

function buildPlate(index: number): string {
  const prefix = PLATE_PREFIXES[index % PLATE_PREFIXES.length];
  const num = 1100 + ((index * 137) % 8800);
  return `${prefix}-${num}`;
}

function buildPhone(index: number): string {
  const prefix = ["0300", "0321", "0333", "0345", "0312"][index % 5];
  const tail = String(1204500 + index * 3191).slice(0, 7);
  return `${prefix}-${tail}`;
}

function pickAllowedVehicle(index: number): AllowedVehicle {
  const candidate = ALLOWED_VEHICLES[index % ALLOWED_VEHICLES.length];
  return assertAllowedVehicle(candidate);
}

interface ScaleProfile {
  masterCount: number;
  occupiedTarget: number;
  exitedCount: number;
  holdCount: number;
  whatsappCount: number;
  billingCount: number;
}

const SCALE_PROFILES: Record<ParkingSize, ScaleProfile> = {
  small: {
    masterCount: 24,
    occupiedTarget: 18,
    exitedCount: 4,
    holdCount: 2,
    whatsappCount: 6,
    billingCount: 10,
  },
  medium: {
    masterCount: 68,
    occupiedTarget: 62,
    exitedCount: 10,
    holdCount: 4,
    whatsappCount: 11,
    billingCount: 18,
  },
  large: {
    masterCount: 140,
    occupiedTarget: 168,
    exitedCount: 18,
    holdCount: 6,
    whatsappCount: 16,
    billingCount: 28,
  },
};

export function generateSeedData(
  size: ParkingSize,
  referenceDate: Date = new Date()
): ParkingDemoData {
  const preset = PARKING_PRESETS[size];
  const profile = SCALE_PROFILES[size];

  // 1. Master Sheet (Registered Vehicles)
  const masterSheet: MasterSheetRecord[] = Array.from(
    { length: profile.masterCount },
    (_, i) => {
      const vehicleType = pickAllowedVehicle(i);
      const category: MasterVehicleCategory =
        i % 5 === 0 ? "VIP / Staff" : i % 4 === 0 ? "Resident" : "Monthly Pass";
      const status: MasterVehicleStatus =
        i > 0 && i % 19 === 0 ? "Blocked" : "Authorized";

      return {
        id: `MS-${size.toUpperCase()}-${String(i + 1).padStart(3, "0")}`,
        plate: buildPlate(i),
        ownerName: OWNER_NAMES[i % OWNER_NAMES.length],
        phone: buildPhone(i),
        category,
        vehicleType,
        status,
      };
    }
  );

  // 2. Today's Gate Logs (Deterministic IN/OUT records matching occupiedTarget)
  const gateLogs: GateLogRecord[] = [];
  let logSeq = 1;

  // Currently parked vehicles (IN with Auto Opened)
  for (let i = 0; i < profile.occupiedTarget; i++) {
    const masterMatch = masterSheet[i % masterSheet.length];
    const isRegistered = i < masterSheet.length && masterMatch.status === "Authorized";
    const plate = isRegistered ? masterMatch.plate : buildPlate(500 + i);
    const vehicleType = isRegistered
      ? assertAllowedVehicle(masterMatch.vehicleType)
      : pickAllowedVehicle(i + 2);

    gateLogs.push({
      id: `GL-${String(logSeq++).padStart(4, "0")}`,
      plate,
      vehicleType,
      gateName: preset.gateNames[i % preset.gateNames.length],
      direction: "IN",
      timestamp: relativeTodayIso(referenceDate, 10 + i * 3),
      accessStatus: "Authorized",
      gateAction: "Auto Opened",
    });
  }

  // Vehicles that entered and already exited today (1 IN + 1 OUT pair)
  for (let i = 0; i < profile.exitedCount; i++) {
    const plate = buildPlate(800 + i);
    const vehicleType = pickAllowedVehicle(i + 1);
    const gateName = preset.gateNames[i % preset.gateNames.length];

    gateLogs.push({
      id: `GL-${String(logSeq++).padStart(4, "0")}`,
      plate,
      vehicleType,
      gateName,
      direction: "IN",
      timestamp: relativeTodayIso(referenceDate, 180 + i * 12),
      accessStatus: "Authorized",
      gateAction: "Auto Opened",
    });

    gateLogs.push({
      id: `GL-${String(logSeq++).padStart(4, "0")}`,
      plate,
      vehicleType,
      gateName: preset.gateNames[(i + 1) % preset.gateNames.length],
      direction: "OUT",
      timestamp: relativeTodayIso(referenceDate, 25 + i * 7),
      accessStatus: "Authorized",
      gateAction: "Auto Opened",
    });
  }

  // Vehicles placed on Hold / Blacklisted at gate (do not occupy slots)
  for (let i = 0; i < profile.holdCount; i++) {
    const isBlacklisted = i % 2 === 0;
    const accessStatus: GateAccessStatus = isBlacklisted
      ? "Blacklisted"
      : "Hold";
    const gateAction: GateAction = "Manual Hold";

    gateLogs.push({
      id: `GL-${String(logSeq++).padStart(4, "0")}`,
      plate: buildPlate(950 + i),
      vehicleType: pickAllowedVehicle(i + 3),
      gateName: preset.gateNames[0],
      direction: "IN",
      timestamp: relativeTodayIso(referenceDate, 6 + i * 14),
      accessStatus,
      gateAction,
    });
  }

  // Sort gate logs newest first
  gateLogs.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  // 3. WhatsApp Admin Feed (Mix of Unread & Read, linked to real Hold logs)
  const holdLog = gateLogs.find((l) => l.accessStatus === "Hold");
  const blacklistLog = gateLogs.find((l) => l.accessStatus === "Blacklisted");

  const whatsappTemplates: Array<{
    senderName: string;
    text: string;
    channel: WhatsAppChannel;
    isRead: boolean;
    relatedLogId?: string;
    actionStatus?: "pending";
  }> = [
    {
      senderName: `Parking AI Bot • ${preset.gateNames[0]}`,
      text: `Visitor Hold: Unregistered ${holdLog?.vehicleType ?? "Van / Pickup"} (${holdLog?.plate ?? buildPlate(951)}) waiting at ${preset.gateNames[0]}. Approve or Reject entry?`,
      channel: "Gate Alerts",
      isRead: false,
      relatedLogId: holdLog?.id,
      actionStatus: holdLog ? "pending" : undefined,
    },
    {
      senderName: `Security Alert System`,
      text: `URGENT: Blacklisted plate ${blacklistLog?.plate ?? buildPlate(950)} detected at ${preset.gateNames[0]}. Boom barrier locked closed.`,
      channel: "Security",
      isRead: false,
    },
    {
      senderName: "Billing Automation Bot",
      text: `Monthly pass due reminder queued for ${OWNER_NAMES[2]} (${buildPlate(2)}) — PKR 4,500.`,
      channel: "Billing Bot",
      isRead: false,
    },
    {
      senderName: "Parking AI Summary Bot",
      text: `Morning shift calibrated for ${preset.label} (${preset.displaySlots}). ${profile.occupiedTarget} slots currently occupied.`,
      channel: "Daily Summary",
      isRead: true,
    },
    {
      senderName: "Billing Automation Bot",
      text: `Payment confirmed: PKR 4,500 received from ${OWNER_NAMES[0]} (${buildPlate(0)}). Receipt logged.`,
      channel: "Billing Bot",
      isRead: true,
    },
    {
      senderName: `Parking AI Bot • ${preset.gateNames[0]}`,
      text: `VIP vehicle ${buildPlate(5)} auto-cleared in 1.2s via ANPR whitelist.`,
      channel: "Gate Alerts",
      isRead: true,
    },
    {
      senderName: "Parking AI Summary Bot",
      text: `ANPR Camera health check passed across ${preset.gatesCount} ${preset.gatesCount === 1 ? "gate" : "gates"}.`,
      channel: "Daily Summary",
      isRead: true,
    },
  ];

  const whatsappMessages: WhatsAppMessageRecord[] = Array.from(
    { length: profile.whatsappCount },
    (_, i) => {
      const tpl = whatsappTemplates[i % whatsappTemplates.length];
      // First 3 are always unread; rest follow template read/unread mix
      const isRead = i < 3 ? false : tpl.isRead;
      return {
        id: `WA-${String(i + 1).padStart(3, "0")}`,
        channel: tpl.channel,
        senderName: tpl.senderName,
        direction: "incoming",
        text: tpl.text,
        timestamp: relativeTodayIso(referenceDate, 4 + i * 19),
        isRead,
        relatedLogId: i === 0 ? tpl.relatedLogId : undefined,
        actionStatus: i === 0 ? tpl.actionStatus : undefined,
      };
    }
  );

  // 4. Monthly Billing Records (Dynamic billingMonth & dueDate relative to today)
  const PLAN_LABEL_BY_VEHICLE: Record<AllowedVehicle, string> = {
    Car: "Monthly Car Pass",
    Motorcycle: "Monthly Bike Pass",
    SUV: "VIP Reserved Bay",
    "Van / Pickup": "Commercial Van Pass",
    "Rickshaw / Loader": "Loader Bay Pass",
  };

  const currentBillingMonth = referenceDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const billingRecords: BillingRecord[] = Array.from(
    { length: profile.billingCount },
    (_, i) => {
      const subscriber = masterSheet[i % masterSheet.length];
      const safeVehicle = assertAllowedVehicle(subscriber.vehicleType);
      let status: BillingStatus = "Paid";
      let dayOffset = 5;

      if (i % 5 === 1) {
        status = "Pending";
        dayOffset = 2 + (i % 4);
      } else if (i % 7 === 2) {
        status = "Overdue";
        dayOffset = -(1 + (i % 5));
      } else {
        status = "Paid";
        dayOffset = -(i % 3);
      }

      return {
        id: `BILL-${101 + i}`,
        customerName: subscriber.ownerName,
        plate: subscriber.plate,
        vehicleType: safeVehicle,
        phone: subscriber.phone,
        planLabel:
          subscriber.category === "VIP / Staff"
            ? "VIP Reserved Bay"
            : PLAN_LABEL_BY_VEHICLE[safeVehicle],
        billingMonth: currentBillingMonth,
        monthlyFeePKR: MONTHLY_FEE_BY_VEHICLE[safeVehicle],
        dueDate: relativeDateKey(referenceDate, dayOffset),
        paidAt:
          status === "Paid"
            ? relativeTodayIso(referenceDate, 40 + i * 15)
            : undefined,
        status,
      };
    }
  );

  return {
    masterSheet,
    gateLogs,
    whatsappMessages,
    billingRecords,
  };
}
