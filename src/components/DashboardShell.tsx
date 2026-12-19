"use client";

import React, { useEffect, useRef, useState } from "react";
import { track } from "@vercel/analytics";
import {
  Activity,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Compass,
  CreditCard,
  FileSpreadsheet,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  MessageSquare,
  RefreshCw,
  X,
} from "lucide-react";
import {
  PARKING_PRESETS,
  PARKING_SIZE_ORDER,
  type ParkingSize,
} from "@/config/parkingPresets";
import { ALLOWED_VEHICLES, type AllowedVehicle } from "@/config/vehicles";
import { DemoTour, TOUR_STORAGE_KEY } from "@/components/DemoTour";
import { GateControllerPanel } from "@/components/GateControllerPanel";
import { GateLogsTable } from "@/components/GateLogsTable";
import { LiveTickerBar } from "@/components/LiveTickerBar";
import { MasterSheetTab } from "@/components/MasterSheetTab";
import { MonthlyBillingTab } from "@/components/MonthlyBillingTab";
import { ParkingSlotsGrid } from "@/components/ParkingSlotsGrid";
import { ParkingVideoFeed } from "@/components/ParkingVideoFeed";
import { QuoteCtaButton } from "@/components/QuoteCtaButton";
import { WhatsAppAdminTab } from "@/components/WhatsAppAdminTab";
import { useLanguage } from "@/context/LanguageContext";
import {
  useParkingDemo,
  type WhatsappGateActionResult,
} from "@/context/ParkingDemoContext";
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

  const { lang, setLang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<DashboardTab>("live-gate");
  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [tourKey, setTourKey] = useState(0);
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

  const resetBarrierUi = () => {
    clearBarrierTimers();
    setBarrierStatus("CLOSED");
    setCountdownSeconds(0);
    setActiveOutcome(null);
  };

  const handleManualOpenGate = () => {
    clearBarrierTimers();
    setCountdownSeconds(0);
    setBarrierStatus("OPEN");
    showToast(`${activeGate} manually opened.`);
  };

  const handleManualCloseGate = () => {
    clearBarrierTimers();
    setCountdownSeconds(0);
    setBarrierStatus("CLOSED");
    showToast(`${activeGate} manually closed.`);
  };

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
    track("gate_scan", { result: outcome.log.accessStatus });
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
    const result = approveVisitorHold(logId);
    if (result === "full") {
      clearBarrierTimers();
      setCountdownSeconds(0);
      setBarrierStatus("FULL");
      setActiveOutcome((prev) =>
        prev && prev.log.id === logId
          ? {
              ...prev,
              barrierStatus: "FULL",
              reason: "Parking FULL — cannot approve entry",
              log: { ...prev.log, gateAction: "Parking Full" },
            }
          : prev
      );
      showToast("Parking is FULL — cannot approve visitor entry.");
      return;
    }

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

  const handleWhatsappGateDecision = (
    decision: WhatsappGateActionResult | null
  ) => {
    if (!decision) return;
    if (decision.result === "approve") {
      showToast("Visitor approved via WhatsApp — gate opened.");
    } else if (decision.result === "reject") {
      showToast("Visitor entry rejected via WhatsApp.");
    } else {
      showToast("Parking is FULL — cannot approve via WhatsApp.");
    }

    if (activeOutcome?.log.id === decision.logId) {
      if (decision.result === "approve") {
        startAutoCloseCountdown();
      } else if (decision.result === "reject") {
        clearBarrierTimers();
        setCountdownSeconds(0);
        setBarrierStatus("BLACKLISTED");
      } else {
        clearBarrierTimers();
        setCountdownSeconds(0);
        setBarrierStatus("FULL");
      }
    }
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
      label: t("liveGate"),
      icon: Activity,
      badgeText: `${occupiedSlotsCount}/${preset.totalSlots}`,
      badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/30",
    },
    {
      id: "master-sheet",
      label: t("masterSheet"),
      icon: FileSpreadsheet,
      badgeText: String(masterSheetCount),
      badgeClass: "bg-slate-700/80 text-slate-200 border-slate-600",
    },
    {
      id: "whatsapp",
      label: t("whatsapp"),
      icon: MessageSquare,
      badgeText: `${unreadWhatsappCount}`,
      badgeClass:
        unreadWhatsappCount > 0
          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
          : "bg-slate-800 text-slate-400 border-slate-700",
    },
    {
      id: "billing",
      label: t("billing"),
      icon: CreditCard,
      badgeText: `${pendingBillingCount}`,
      badgeClass:
        pendingBillingCount > 0
          ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
          : "bg-slate-800 text-slate-400 border-slate-700",
    },
  ];

  const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);
    const count = gateLogs.filter((log) => {
      const timestamp = new Date(log.timestamp).getTime();
      return timestamp >= date.getTime() && timestamp < nextDate.getTime();
    }).length;
    return {
      label: date.toLocaleDateString(undefined, { weekday: "short" }),
      count,
    };
  });
  const maxWeeklyActivity = Math.max(1, ...weeklyActivity.map((day) => day.count));
  const occupancyPercent = preset
    ? Math.round((occupiedSlotsCount / preset.totalSlots) * 100)
    : 0;

  return (
    <div className="app-shell min-h-screen bg-[#f3f7f4] text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="mobile-backdrop fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Left Sidebar (Slide-over drawer on mobile, fixed column on lg+) */}
      <aside
        className={`app-sidebar fixed inset-y-0 left-0 z-40 ${sidebarCollapsed ? "w-[5.25rem]" : "w-64"} bg-[#eaf2ec] text-slate-800 flex flex-col justify-between shrink-0 border-r border-[#d6e3d9] transform transition-[width,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform lg:sticky lg:top-0 lg:h-screen lg:self-start lg:translate-x-0 ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
      >
        <div>
          {/* Brand */}
          <div className={`px-3 py-5 border-b border-[#d6e3d9] flex items-center ${sidebarCollapsed ? "justify-center" : "justify-between"}`}>
            <div className="flex items-center gap-3">
              <div className="flex items-center">
                <img
                  src={sidebarCollapsed ? "/brand/smart-parking-mark.png" : "/brand/smart-parking-logo.png"}
                  alt="Smart Parking"
                  className={sidebarCollapsed ? "h-10 w-10 object-contain" : "h-10 w-[180px] object-contain object-left"}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 4 Navigation Tabs with Derived Live Badges */}
          <nav className="p-2 pt-5 space-y-2" aria-label="Dashboard Navigation">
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
                  title={item.label} aria-label={item.label}
                  className={`w-full flex items-center ${sidebarCollapsed ? "justify-center" : "justify-start"} gap-3 rounded-xl px-3 py-3 text-sm font-medium cursor-pointer transition-[background-color,color,box-shadow,transform] duration-200 ease-out ${
                    isActive
                      ? "bg-white text-emerald-800 shadow-sm ring-1 ring-[#d4e4d8]"
                      : "text-slate-600 hover:bg-white/80 hover:text-slate-950"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-emerald-700" : "text-slate-500"
                      }`}
                    />
                    <span className={sidebarCollapsed ? "sr-only" : "truncate"}>{item.label}</span>
                  </span>
                  <span
                    className="hidden shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                  >
                    {item.badgeText}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Allowed Vehicles Policy */}
        <div className={`p-3 m-2 rounded-2xl bg-white/70 border border-[#d6e3d9] hidden lg:block ${sidebarCollapsed ? "hidden" : "text-center"}`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Allowed Vehicle Policy
          </p>
          <div className="flex flex-wrap gap-1.5">
            {ALLOWED_VEHICLES.map((v) => (
              <span
                key={v}
                className="rounded bg-[#e7eee9] px-2 py-0.5 text-[10px] font-medium text-slate-600"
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
        <header className="app-header sticky top-0 z-20 bg-white/90 backdrop-blur-xl border-b border-[#e2ebe5] px-4 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mobile Menu Button */}
            <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={sidebarCollapsed} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} className="hidden lg:inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 cursor-pointer">{sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4"/> : <PanelLeftClose className="h-4 w-4"/>}</button>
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
                          track("size_selected", { size: option.id });
                          selectParkingSize(option.id);
                          resetBarrierUi();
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

          {/* Header Right Actions: Lang Toggle + Tour + Quote + Excel + Reset */}
          <div className="flex flex-wrap items-center gap-2">
            {/* EN | اردو Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                  lang === "en"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang("ur")}
                className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                  lang === "ur"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                اردو
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.removeItem(TOUR_STORAGE_KEY);
                } catch {
                  // Ignore storage errors
                }
                setActiveTab("live-gate");
                setTourKey((prev) => prev + 1);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t("startTour")}</span>
            </button>

            <div className="hidden sm:inline-flex">
              <QuoteCtaButton
                sizeLabel={preset.label}
                slots={preset.displaySlots}
                gates={preset.gatesCount}
                sizeId={selectedSize}
                label={t("getQuote")}
              />
            </div>

            <button
              type="button"
              onClick={async () => {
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
                showToast(`Downloaded 3-sheet Excel report: ${filename}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
              <span>{t("downloadExcel")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetBarrierUi();
                resetFreshDemo();
                showToast("Fresh demo data regenerated for today.");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
              <span>{t("resetDemo")}</span>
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
        <main key={activeTab} className="app-workspace flex-1 p-4 sm:p-7 max-w-[1760px] w-full mx-auto space-y-5 pb-24">
          {activeTab === "live-gate" && (
            <>
          <section
            aria-label="Parking site information"
            className="flex flex-col gap-4 rounded-2xl border border-[#e1eae3] bg-white p-5 shadow-[0_1px_3px_rgba(16,37,24,0.04)] sm:flex-row sm:items-center sm:justify-between sm:p-6"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Parking site / Overview</p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-950">{preset.label}</h1>
              <p className="mt-1 text-sm text-slate-500">Monitor capacity, vehicle activity and access operations.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {preset.gatesCount} {preset.gatesCount === 1 ? "Gate" : "Gates"} configured
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">{todayFormattedDate}</span>
            </div>
          </section>

          <section aria-label="Parking site summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="summary-card flex min-h-[148px] flex-col justify-between rounded-2xl border border-[#e1eae3] bg-white p-5 shadow-[0_1px_3px_rgba(16,37,24,0.04)]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Total capacity</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Building2 className="h-4 w-4" /></span>
              </div>
              <div><p className="text-3xl font-semibold tracking-tight text-slate-950 tabular-nums">{preset.displaySlots}</p><p className="mt-1 text-xs text-slate-500">Parking spaces in this site</p></div>
            </div>
            <div className="summary-card flex min-h-[148px] flex-col justify-between rounded-2xl border border-[#e1eae3] bg-white p-5 shadow-[0_1px_3px_rgba(16,37,24,0.04)]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Occupied bays</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Activity className="h-4 w-4" /></span>
              </div>
              <div><p className="text-3xl font-semibold tracking-tight text-slate-950 tabular-nums">{occupiedSlotsCount}</p><p className="mt-1 text-xs text-slate-500">Currently in use</p></div>
            </div>
            <div className="summary-card flex min-h-[148px] flex-col justify-between rounded-2xl border border-[#d7eee0] bg-white p-5 shadow-[0_1px_3px_rgba(16,37,24,0.04)] sm:col-span-2 xl:col-span-1">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Available bays</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-4 w-4" /></span>
              </div>
              <div><p className="text-3xl font-semibold tracking-tight text-emerald-700 tabular-nums">{freeSlotsCount}</p><p className="mt-1 text-xs text-slate-500">Ready for incoming vehicles</p></div>
            </div>
          </section>
            </>
          )}

          {activeTab === "live-gate" && (
            <section className="grid grid-cols-1 xl:grid-cols-[1.8fr_1fr] gap-4" aria-label="Parking analytics">
              <div className="rounded-2xl border border-[#e1eae3] bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="text-xs font-medium text-slate-500">PERFORMANCE</p><h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Gate activity</h2><p className="mt-1 text-xs text-slate-500">Recorded vehicle scans over the last seven days</p></div>
                  <span className="rounded-lg bg-[#f6f8f6] px-3 py-1.5 text-xs font-medium text-slate-600">Last 7 days</span>
                </div>
                <div className="mt-7 flex h-48 items-end gap-3 sm:gap-5 border-b border-slate-100 pb-2">
                  {weeklyActivity.map((day) => (
                    <div key={day.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-[11px] font-semibold tabular-nums text-slate-600">{day.count}</span>
                      <div className="flex w-full flex-1 items-end justify-center">
                        <div className="w-full max-w-10 rounded-t-md bg-[#d7e9df]" style={{ height: day.count === 0 ? "3px" : `${Math.max(8, (day.count / maxWeeklyActivity) * 100)}%` }} />
                      </div>
                      <span className="text-[11px] text-slate-500">{day.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-[#e1eae3] bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2"><div><p className="text-xs font-medium text-slate-500">CAPACITY</p><h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Parking occupancy</h2></div><span className="text-xs text-slate-500">Current</span></div>
                <div className="flex flex-col items-center py-5">
                  <div className="relative grid h-40 w-40 place-items-center rounded-full" style={{ background: `conic-gradient(#168653 ${occupancyPercent}%, #edf1ee 0)` }}>
                    <div className="grid h-32 w-32 place-content-center rounded-full bg-white text-center"><span className="text-3xl font-semibold tracking-tight text-slate-950 tabular-nums">{occupancyPercent}%</span><span className="mt-1 text-[11px] text-slate-500">occupied</span></div>
                  </div>
                </div>
                <div className="space-y-3 border-t border-slate-100 pt-4 text-xs">
                  <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-slate-600"><span className="h-2.5 w-2.5 rounded-sm bg-[#168653]"/>Occupied</span><strong className="tabular-nums text-slate-900">{occupiedSlotsCount}</strong></div>
                  <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-slate-600"><span className="h-2.5 w-2.5 rounded-sm bg-[#edf1ee]"/>Available</span><strong className="tabular-nums text-slate-900">{freeSlotsCount}</strong></div>
                  <div className="flex items-center justify-between"><span className="text-slate-600">Total capacity</span><strong className="tabular-nums text-slate-900">{preset.displaySlots}</strong></div>
                </div>
              </div>
            </section>
          )}

          {activeTab === "live-gate" && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700">Operations / Overview</p>
                  <h2 className="text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-slate-950">
                    Live gate control
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Monitor access, manage the barrier, and review site activity.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                  <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" /></span>
                  {preset.gateNames.length} {preset.gateNames.length === 1 ? "gate" : "gates"} configured
                </div>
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
                    onManualOpen={handleManualOpenGate}
                    onManualClose={handleManualCloseGate}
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

          {activeTab === "whatsapp" && (
            <WhatsAppAdminTab onGateDecision={handleWhatsappGateDecision} />
          )}

          {activeTab === "billing" && <MonthlyBillingTab onNotify={showToast} />}
        </main>

        {/* Subtle Single-Site One-Time Sale Footer (padded for floating ticker bar) */}
        <footer className="border-t border-[#e2ebe5] bg-white px-4 sm:px-7 pt-4 pb-24 text-center sm:text-left flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="font-semibold text-slate-700">
            Smart Parking • One-Time Sale Demo
          </span>
          <span>
            Single-Site License • {preset.label} ({preset.displaySlots}) •{" "}
            {todayFormattedDate}
          </span>
        </footer>

        <LiveTickerBar onNavigate={setActiveTab} />

        <QuoteCtaButton
          sizeLabel={preset.label}
          slots={preset.displaySlots}
          gates={preset.gatesCount}
          sizeId={selectedSize}
          label={t("getQuote")}
          variant="floating"
        />

        <DemoTour key={tourKey} onNavigate={setActiveTab} />
      </div>
    </div>
  );
}
