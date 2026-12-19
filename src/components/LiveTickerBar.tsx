"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  Car,
  CreditCard,
  MessageSquare,
  Radio,
  ShieldAlert,
} from "lucide-react";
import { useParkingDemo } from "@/context/ParkingDemoContext";
import type { DashboardTab } from "@/types/parking";

interface TickerItem {
  id: string;
  badge: string;
  text: string;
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

    // 1. Live Slots Available
    if (freeSlotsCount === 0) {
      list.push({
        id: "slots-full",
        badge: "HOT • FULL",
        text: `PARKING FULL: 0 Free Slots (${occupiedSlotsCount}/${preset.totalSlots} Occupied at ${preset.label})`,
        tone: "rose",
        tab: "live-gate",
      });
    } else {
      list.push({
        id: "slots-live",
        badge: "SLOTS LIVE",
        text: `${freeSlotsCount} Free Slots Available (${occupiedSlotsCount}/${preset.totalSlots} Occupied • ${preset.label})`,
        tone: "emerald",
        tab: "live-gate",
      });
    }

    // 2. Security / Blacklist Hot Issues
    const latestBlacklist = gateLogs.find(
      (l) => l.accessStatus === "Blacklisted"
    );
    if (latestBlacklist) {
      list.push({
        id: `blk-${latestBlacklist.id}`,
        badge: "SECURITY",
        text: `Blacklisted ${latestBlacklist.vehicleType} (${latestBlacklist.plate}) blocked at ${latestBlacklist.gateName}`,
        tone: "rose",
        tab: "live-gate",
      });
    }

    // 3. Pending Gate Hold / Anti-Passback Issues
    const activeHolds = gateLogs.filter(
      (l) =>
        l.gateAction === "Manual Hold" || l.gateAction === "Anti-Passback"
    );
    if (activeHolds.length > 0) {
      const latestHold = activeHolds[0];
      list.push({
        id: `hold-${latestHold.id}`,
        badge: "GATE ISSUE",
        text: `${activeHolds.length} Gate Hold${
          activeHolds.length > 1 ? "s" : ""
        }: ${latestHold.plate} (${latestHold.gateAction}) at ${
          latestHold.gateName
        }`,
        tone: "amber",
        tab: "live-gate",
      });
    }

    // 4. Unread WhatsApp Admin Alerts
    if (unreadWhatsappCount > 0) {
      list.push({
        id: "wa-unread",
        badge: "WHATSAPP",
        text: `${unreadWhatsappCount} Unread Admin Alert${
          unreadWhatsappCount > 1 ? "s" : ""
        } awaiting review`,
        tone: "sky",
        tab: "whatsapp",
      });
    }

    // 5. Hot Overdue Billing Issue
    const overdueBills = billingRecords.filter((b) => b.status === "Overdue");
    if (overdueBills.length > 0) {
      const overduePKR = overdueBills.reduce(
        (sum, b) => sum + b.monthlyFeePKR,
        0
      );
      list.push({
        id: "billing-overdue",
        badge: "HOT • BILLING",
        text: `${overdueBills.length} Overdue Account${
          overdueBills.length > 1 ? "s" : ""
        } (PKR ${new Intl.NumberFormat("en-PK").format(
          overduePKR
        )}) — Reminder Recommended`,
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
    { pill: string; dot: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    emerald: {
      pill: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      dot: "bg-emerald-400",
      icon: Car,
    },
    amber: {
      pill: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      dot: "bg-amber-400",
      icon: AlertTriangle,
    },
    rose: {
      pill: "bg-rose-500/20 text-rose-300 border-rose-500/40",
      dot: "bg-rose-400",
      icon: ShieldAlert,
    },
    sky: {
      pill: "bg-sky-500/15 text-sky-300 border-sky-500/30",
      dot: "bg-sky-400",
      icon: MessageSquare,
    },
  };

  return (
    <div
      role="region"
      aria-label="Live Parking Status Ticker"
      className="fixed bottom-3 left-3 right-3 lg:left-[18.75rem] z-30 pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto max-w-7xl rounded-2xl border border-slate-700/80 bg-slate-950/92 text-white shadow-[0_12px_36px_rgba(2,6,23,0.45)] backdrop-blur-md overflow-hidden flex items-center">
        {/* Left Fixed Live Label */}
        <div className="shrink-0 flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-emerald-500 px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-950 z-10">
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          <span className="hidden sm:inline">Live Feed</span>
        </div>

        {/* Right-to-Left Smooth Marquee Track (duplicated for seamless loop) */}
        <div className="ticker-group flex-1 overflow-hidden py-2">
          <div className="animate-ticker-rtl items-center">
            {[0, 1].map((dupIndex) => (
              <div
                key={dupIndex}
                className="flex items-center gap-6 pr-6 shrink-0"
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
                      className="inline-flex items-center gap-2 text-xs font-medium text-slate-100 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wide ${style.pill}`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{item.badge}</span>
                      </span>
                      <span>{item.text}</span>
                      <span
                        aria-hidden="true"
                        className={`ml-2 h-1.5 w-1.5 rounded-full ${style.dot} opacity-70`}
                      />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
