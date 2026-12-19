"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  Car,
  CreditCard,
  MessageSquare,
  ShieldAlert,
} from "lucide-react";
import { useParkingDemo } from "@/context/ParkingDemoContext";
import type { DashboardTab } from "@/types/parking";

interface TickerItem {
  id: string;
  label: string;
  value: string;
  statusChip: string;
  tone: "emerald" | "amber" | "rose" | "sky";
  tab: DashboardTab;
}

export function LiveTickerBar({
  onNavigate,
}: {
  onNavigate: (tab: DashboardTab) => void;
}) {
  const {
    preset,
    occupiedSlotsCount,
    freeSlotsCount,
    gateLogs,
    billingRecords,
    unreadWhatsappCount,
  } = useParkingDemo();

  const items = useMemo<TickerItem[]>(() => {
    if (!preset) return [];
    const list: TickerItem[] = [];

    if (freeSlotsCount === 0) {
      list.push({
        id: "slots-full",
        label: "Slots Status:",
        value: `0 Free • ${occupiedSlotsCount}/${preset.totalSlots} Occupied (${preset.label})`,
        statusChip: "Parking Full",
        tone: "rose",
        tab: "live-gate",
      });
    } else {
      list.push({
        id: "slots-live",
        label: "Slots Live:",
        value: `${freeSlotsCount} Free • ${occupiedSlotsCount}/${preset.totalSlots} Occupied (${preset.label})`,
        statusChip: "Stable",
        tone: "emerald",
        tab: "live-gate",
      });
    }

    const latestBlacklist = gateLogs.find(
      (l) => l.accessStatus === "Blacklisted"
    );
    if (latestBlacklist) {
      list.push({
        id: `blk-${latestBlacklist.id}`,
        label: "Security Alert:",
        value: `${latestBlacklist.vehicleType} (${latestBlacklist.plate}) at ${latestBlacklist.gateName}`,
        statusChip: "Blocked",
        tone: "rose",
        tab: "live-gate",
      });
    }

    const activeHolds = gateLogs.filter(
      (l) =>
        l.gateAction === "Manual Hold" || l.gateAction === "Anti-Passback"
    );
    if (activeHolds.length > 0) {
      const latestHold = activeHolds[0];
      list.push({
        id: `hold-${latestHold.id}`,
        label: "Gate Hold:",
        value: `${activeHolds.length} Pending (${latestHold.plate} at ${latestHold.gateName})`,
        statusChip: "Guard Check",
        tone: "amber",
        tab: "live-gate",
      });
    }

    if (unreadWhatsappCount > 0) {
      list.push({
        id: "wa-unread",
        label: "WhatsApp Inbox:",
        value: `${unreadWhatsappCount} Unread Admin Alert${
          unreadWhatsappCount > 1 ? "s" : ""
        }`,
        statusChip: "Healthy Levels",
        tone: "sky",
        tab: "whatsapp",
      });
    }

    const overdueBills = billingRecords.filter((b) => b.status === "Overdue");
    if (overdueBills.length > 0) {
      const overduePKR = overdueBills.reduce(
        (sum, b) => sum + b.monthlyFeePKR,
        0
      );
      list.push({
        id: "billing-overdue",
        label: "Overdue Billing:",
        value: `${overdueBills.length} Account${
          overdueBills.length > 1 ? "s" : ""
        } • PKR ${new Intl.NumberFormat("en-PK").format(overduePKR)}`,
        statusChip: "Action Due",
        tone: "amber",
        tab: "billing",
      });
    }

    return list;
  }, [
    preset,
    occupiedSlotsCount,
    freeSlotsCount,
    gateLogs,
    billingRecords,
    unreadWhatsappCount,
  ]);

  if (!preset || items.length === 0) return null;

  const toneStyles: Record<
    TickerItem["tone"],
    {
      iconBg: string;
      label: string;
      chip: string;
      icon: React.ComponentType<{ className?: string }>;
    }
  > = {
    emerald: {
      iconBg: "bg-emerald-500/15 text-emerald-400",
      label: "text-emerald-400",
      chip: "bg-emerald-500/15 text-emerald-300 border-emerald-500/45",
      icon: Car,
    },
    amber: {
      iconBg: "bg-amber-500/15 text-amber-400",
      label: "text-amber-400",
      chip: "bg-amber-500/15 text-amber-300 border-amber-500/45",
      icon: AlertTriangle,
    },
    rose: {
      iconBg: "bg-rose-500/15 text-rose-400",
      label: "text-rose-400",
      chip: "bg-rose-500/15 text-rose-300 border-rose-500/45",
      icon: ShieldAlert,
    },
    sky: {
      iconBg: "bg-indigo-500/20 text-indigo-300",
      label: "text-indigo-300",
      chip: "bg-indigo-500/20 text-indigo-200 border-indigo-400/45",
      icon: MessageSquare,
    },
  };

  return (
    <div
      role="region"
      aria-label="Live Parking Status Ticker"
      className="fixed bottom-0 left-0 right-0 lg:left-72 z-30 border-t border-slate-800 bg-[#0d1829]/98 backdrop-blur-md shadow-[0_-8px_24px_rgba(2,6,23,0.35)]"
    >
      <div className="ticker-group w-full overflow-hidden py-2">
        <div className="animate-ticker-rtl items-center">
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              className="flex items-center gap-3 pr-3 shrink-0"
            >
              {items.map((item) => {
                const style = toneStyles[item.tone];
                const Icon =
                  item.tab === "billing" ? CreditCard : style.icon;
                return (
                  <button
                    key={`${dupIndex}-${item.id}`}
                    type="button"
                    onClick={() => onNavigate(item.tab)}
                    className="inline-flex items-center gap-2.5 rounded-full border border-slate-700/80 bg-[#142236] px-3.5 py-1.5 text-xs hover:border-slate-500 hover:bg-[#192b44] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {/* Circular Icon Badge */}
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full shrink-0 ${style.iconBg}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>

                    {/* Colored Bold Label */}
                    <span className={`font-bold ${style.label}`}>
                      {item.label}
                    </span>

                    {/* Crisp White Value */}
                    <span className="font-semibold text-white">
                      {item.value}
                    </span>

                    {/* Outlined Status Chip */}
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${style.chip}`}
                    >
                      {item.statusChip}
                    </span>

                    {/* Subtle Diamond Separator */}
                    <span
                      aria-hidden="true"
                      className="text-[10px] text-slate-600 ml-0.5"
                    >
                      ◆
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
