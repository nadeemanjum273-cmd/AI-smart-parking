"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileSpreadsheet,
  Menu,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  PARKING_PRESETS,
  PARKING_SIZE_ORDER,
  type ParkingSize,
} from "@/config/parkingPresets";
import { ALLOWED_VEHICLES, type AllowedVehicle } from "@/config/vehicles";
import { GateControllerPanel } from "@/components/GateControllerPanel";
import { GateLogsTable } from "@/components/GateLogsTable";
import { MasterSheetTab } from "@/components/MasterSheetTab";
import { MonthlyBillingTab } from "@/components/MonthlyBillingTab";
import { ParkingSlotsGrid } from "@/components/ParkingSlotsGrid";
import { ParkingVideoFeed } from "@/components/ParkingVideoFeed";
import { WhatsAppAdminTab } from "@/components/WhatsAppAdminTab";
import { useParkingDemo } from "@/context/ParkingDemoContext";
import { exportFullParkingWorkbook } from "@/lib/exportReports";
import type {
  BarrierStatus,
  DashboardTab,
  GateDirection,
  GateScanOutcome,
} from "@/types/parking";

export function DashboardShell() {
  const {
    selectedSize,
    preset,
    todayDateKey,
    todayFormattedDate,
    nextResetRemainingLabel,
    gateLogs,
    billingRecords,
    occupiedSlotsCount,
    freeSlotsCount,
    masterSheetCount,
    unreadWhatsappCount,
    pendingBillingCount,
    selectParkingSize,
    resetFreshDemo,
    processGateScan,
    approveVisitorHold,
    rejectVisitorHold,
  } = useParkingDemo();

  const [activeTab, setActiveTab] = useState<DashboardTab>("live-gate");
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  // Live Gate & Barrier Animation State
  const [selectedGate, setSelectedGate] = useState<string>("");
  const [barrierStatus, setBarrierStatus] = useState<BarrierStatus>("CLOSED");
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);
  const [activeOutcome, setActiveOutcome] = useState<GateScanOutcome | null>(
    null
  );

  const openTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);

  const clearBarrierTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  };

  // Sync selectedGate whenever parking preset changes
  useEffect(() => {
    if (!preset) return;
    setSelectedGate((prev) =>
      preset.gateNames.includes(prev) ? prev : preset.gateNames[0]
    );
    clearBarrierTimers();
    setBarrierStatus("CLOSED");
    setCountdownSeconds(0);
    setActiveOutcome(null);
  }, [preset]);

  useEffect(() => {
    return () => clearBarrierTimers();
  }, []);

  if (!preset || !selectedSize) return null;

  const activeGate = preset.gateNames.includes(selectedGate)
    ? selectedGate
    : preset.gateNames[0];

  const startAutoCloseCountdown = () => {
    clearBarrierTimers();
    setBarrierStatus("OPENING");
    setCountdownSeconds(5);

    openTimerRef.current = window.setTimeout(() => {
      setBarrierStatus("OPEN");
    }, 350);

    countdownIntervalRef.current = window.setInterval(() => {
      setCountdownSeconds((prev) => {
        if (prev <= 1) {
          clearBarrierTimers();
          setBarrierStatus("CLOSED");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleRunScan = (params: {
    plate: string;
    vehicleType: AllowedVehicle;
    gateName: string;
    direction: GateDirection;
  }) => {
    const outcome = processGateScan(params);
    setActiveOutcome(outcome);

    if (outcome.barrierStatus === "OPENING") {
      startAutoCloseCountdown();
    } else {
      clearBarrierTimers();
      setCountdownSeconds(0);
      setBarrierStatus(outcome.barrierStatus);
    }
  };

  const handleApproveHold = (logId: string) => {
    approveVisitorHold(logId);
    setActiveOutcome((prev) =>
      prev && prev.log.id === logId
        ? {
            ...prev,
            barrierStatus: "OPENING",
            reason: "Guard Approved Visitor — Opening barrier",
            log: {
              ...prev.log,
              accessStatus: "Authorized",
              gateAction: "Guard Approved",
            },
          }
        : prev
    );
    startAutoCloseCountdown();
  };

  const handleRejectHold = (logId: string) => {
    rejectVisitorHold(logId);
    clearBarrierTimers();
    setCountdownSeconds(0);
    setBarrierStatus("BLACKLISTED");
    setActiveOutcome((prev) =>
      prev && prev.log.id === logId
        ? {
            ...prev,
            barrierStatus: "BLACKLISTED",
            reason: "Entry Rejected by Guard — Barrier locked",
            log: {
              ...prev.log,
              accessStatus: "Blacklisted",
              gateAction: "Blocked",
            },
          }
        : prev
    );
  };

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeText: string;
    badgeClass: string;
  }> = [
    {
      id: "live-gate",
      label: "Live Gate & Slots",
      icon: Activity,
      badgeText: `${occupiedSlotsCount}/${preset.totalSlots}`,
      badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/30",
    },
    {
      id: "master-sheet",
      label: "Master Sheet",
      icon: FileSpreadsheet,
      badgeText: String(masterSheetCount),
      badgeClass: "bg-slate-700/80 text-slate-200 border-slate-600",
    },
    {
      id: "whatsapp",
      label: "WhatsApp Alerts",
      icon: MessageSquare,
      badgeText: `${unreadWhatsappCount}`,
      badgeClass:
        unreadWhatsappCount > 0
          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
          : "bg-slate-800 text-slate-400 border-slate-700",
    },
    {
      id: "billing",
      label: "Monthly Billing",
      icon: CreditCard,
      badgeText: `${pendingBillingCount}`,
      badgeClass:
        pendingBillingCount > 0
          ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
          : "bg-slate-800 text-slate-400 border-slate-700",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Left Sidebar (Slide-over drawer on mobile, fixed column on lg+) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-slate-950 text-slate-100 flex flex-col justify-between shrink-0 border-r border-slate-800 transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          {/* Brand */}
          <div className="px-5 py-5 border-b border-slate-800/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-white">
                  Smart Parking AI
                </h1>
                <p className="text-[11px] text-slate-400">
                  Single-Site • One-Time Sale
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 4 Navigation Tabs with Derived Live Badges */}
          <nav className="p-3 space-y-1.5" aria-label="Dashboard Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-slate-800/90 text-white shadow-sm ring-1 ring-slate-700"
                      : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-emerald-400" : "text-slate-500"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${item.badgeClass}`}
                  >
                    {item.badgeText}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Allowed Vehicles Policy */}
        <div className="p-4 m-3 rounded-xl bg-slate-900/80 border border-slate-800 hidden lg:block">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Allowed Vehicle Policy
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ALLOWED_VEHICLES.map((v) => (
              <span
                key={v}
                className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300"
              >
                {v}
              </span>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Clickable Active Parking Size Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setSizeMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-900 text-white px-3.5 py-2 text-xs font-semibold shadow-sm hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Building2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  {preset.label} ({preset.displaySlots} • {preset.gatesCount}{" "}
                  {preset.gatesCount === 1 ? "Gate" : "Gates"})
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {sizeMenuOpen && (
                <div className="absolute left-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-xl p-1.5 z-30">
                  {PARKING_SIZE_ORDER.map((sizeKey: ParkingSize) => {
                    const option = PARKING_PRESETS[sizeKey];
                    const selected = option.id === selectedSize;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          selectParkingSize(option.id);
                          setSizeMenuOpen(false);
                        }}
                        className={`w-full text-left rounded-lg px-3 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                          selected
                            ? "bg-emerald-50 text-emerald-900 font-semibold"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <div>
                          <div>{option.label}</div>
                          <div className="text-[11px] text-slate-500">
                            {option.displaySlots} • {option.gatesCount}{" "}
                            {option.gatesCount === 1 ? "Gate" : "Gates"}
                          </div>
                        </div>
                        {selected && (
                          <span className="text-[10px] font-bold text-emerald-600">
                            ACTIVE
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Today's Date */}
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <span>{todayFormattedDate}</span>
            </div>

            {/* 24h Auto-Refresh Active Pill with Countdown */}
            <div
              title={nextResetRemainingLabel}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span>24h Auto-Refresh • {nextResetRemainingLabel}</span>
            </div>
          </div>

          {/* Header Right Actions: Download Excel + Reset Fresh Demo */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const filename = exportFullParkingWorkbook({
                  preset,
                  todayDateKey,
                  todayFormattedDate,
                  occupiedSlotsCount,
                  freeSlotsCount,
                  gateLogs,
                  billingRecords,
                });
                showToast(`Downloaded 3-sheet Excel report: ${filename}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Download Excel Report</span>
            </button>

            <button
              type="button"
              onClick={() => {
                clearBarrierTimers();
                setBarrierStatus("CLOSED");
                setCountdownSeconds(0);
                setActiveOutcome(null);
                resetFreshDemo();
                showToast("Fresh demo data regenerated for today.");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
              <span>Reset Fresh Demo</span>
            </button>
          </div>
        </header>

        {/* Non-Intrusive Toast Notification Banner */}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-2xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="ml-1 rounded p-0.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Tab Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {activeTab === "live-gate" && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Live AI Gate Control & Slot Occupancy
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Active Gates: {preset.gateNames.join(" • ")}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  Phase 2 Interactive ANPR Engine
                </span>
              </div>

              {/* Video Feed + Boom Barrier & Test Controls */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-7">
                  <ParkingVideoFeed
                    selectedGate={activeGate}
                    onSelectGate={setSelectedGate}
                    barrierStatus={barrierStatus}
                    activeOutcome={activeOutcome}
                  />
                </div>
                <div className="xl:col-span-5">
                  <GateControllerPanel
                    selectedGate={activeGate}
                    onSelectGate={setSelectedGate}
                    barrierStatus={barrierStatus}
                    countdownSeconds={countdownSeconds}
                    activeOutcome={activeOutcome}
                    onRunScan={handleRunScan}
                    onApproveHold={handleApproveHold}
                    onRejectHold={handleRejectHold}
                  />
                </div>
              </div>

              {/* Live Parking Slots Visual Map */}
              <ParkingSlotsGrid />

              {/* Enhanced Live Gate IN/OUT Activity Log */}
              <GateLogsTable />
            </section>
          )}

          {activeTab === "master-sheet" && <MasterSheetTab />}

          {activeTab === "whatsapp" && <WhatsAppAdminTab />}

          {activeTab === "billing" && <MonthlyBillingTab onNotify={showToast} />}
        </main>

        {/* Subtle Single-Site One-Time Sale Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-3 text-center sm:text-left flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="font-semibold text-slate-700">
            Smart Parking AI • One-Time Sale Demo
          </span>
          <span>
            Single-Site License • {preset.label} ({preset.displaySlots}) •{" "}
            {todayFormattedDate}
          </span>
        </footer>
      </div>
    </div>
  );
}
