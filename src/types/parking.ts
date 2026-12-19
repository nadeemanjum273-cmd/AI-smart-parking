import type { ParkingSize } from "@/config/parkingPresets";
import type { AllowedVehicle } from "@/config/vehicles";

export type MasterVehicleCategory =
  | "Monthly Pass"
  | "VIP / Staff"
  | "Resident"
  | "Staff"
  | "VIP";
export type MasterVehicleStatus = "Authorized" | "Blocked";

export interface MasterSheetRecord {
  id: string;
  plate: string;
  ownerName: string;
  phone: string;
  category: MasterVehicleCategory;
  vehicleType: AllowedVehicle;
  status: MasterVehicleStatus;
}

export type GateDirection = "IN" | "OUT";
export type GateAccessStatus = "Authorized" | "Hold" | "Blacklisted";
export type GateAction =
  | "Auto Opened"
  | "Guard Approved"
  | "Manual Hold"
  | "Blocked"
  | "Parking Full"
  | "Anti-Passback";

export type BarrierStatus =
  | "CLOSED"
  | "OPENING"
  | "OPEN"
  | "HOLD"
  | "BLACKLISTED"
  | "FULL";

export type HoldDecisionResult = "approve" | "reject" | "full";

export interface GateScanInput {
  plate: string;
  vehicleType: AllowedVehicle;
  gateName: string;
  direction: GateDirection;
}

export interface GateScanOutcome {
  log: GateLogRecord;
  matchedOwner?: string;
  barrierStatus: BarrierStatus;
  reason: string;
}

export interface GateLogRecord {
  id: string;
  plate: string;
  vehicleType: AllowedVehicle;
  gateName: string;
  direction: GateDirection;
  timestamp: string; // ISO string generated dynamically relative to today
  accessStatus: GateAccessStatus;
  gateAction: GateAction;
}

export type WhatsAppChannel =
  | "Gate Alerts"
  | "Daily Summary"
  | "Billing Bot"
  | "Security";

export type WhatsAppDirection = "incoming" | "outgoing";
export type WhatsAppActionStatus = "pending" | "approved" | "rejected";

export interface WhatsAppMessageRecord {
  id: string;
  threadId?: string;
  channel: WhatsAppChannel;
  senderName: string;
  direction: WhatsAppDirection;
  text: string;
  timestamp: string; // ISO string generated dynamically relative to today
  isRead: boolean;
  relatedLogId?: string;
  actionStatus?: WhatsAppActionStatus;
}

export type BillingStatus = "Paid" | "Pending" | "Overdue";

export interface BillingRecord {
  id: string;
  customerName: string;
  plate: string;
  vehicleType: AllowedVehicle;
  phone: string;
  planLabel: string;
  billingMonth: string;
  monthlyFeePKR: number;
  dueDate: string; // YYYY-MM-DD generated dynamically relative to today
  paidAt?: string;
  status: BillingStatus;
  lastReminderSentAt?: string;
}

export interface ParkingDemoData {
  masterSheet: MasterSheetRecord[];
  gateLogs: GateLogRecord[];
  whatsappMessages: WhatsAppMessageRecord[];
  billingRecords: BillingRecord[];
}

export interface StoredParkingDemoPayload {
  version: string;
  dateKey: string;
  createdAt: number;
  selectedSize: ParkingSize | null;
  state: ParkingDemoData | null;
}

export type DashboardTab = "live-gate" | "master-sheet" | "whatsapp" | "billing";
