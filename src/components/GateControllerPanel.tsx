"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  DoorClosed,
  DoorOpen,
  LogIn,
  LogOut,
  Scan,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  ALLOWED_VEHICLES,
  isAllowedVehicle,
  type AllowedVehicle,
} from "@/config/vehicles";
import { useLanguage } from "@/context/LanguageContext";
import { useParkingDemo } from "@/context/ParkingDemoContext";
import type {
  BarrierStatus,
  GateDirection,
  GateScanOutcome,
} from "@/types/parking";

interface GateControllerPanelProps {
  selectedGate: string;
  onSelectGate: (gate: string) => void;
  barrierStatus: BarrierStatus;
  countdownSeconds: number;
  activeOutcome: GateScanOutcome | null;
  onRunScan: (params: {
    plate: string;
    vehicleType: AllowedVehicle;
    gateName: string;
    direction: GateDirection;
  }) => void;
  onApproveHold: (logId: string) => void;
  onRejectHold: (logId: string) => void;
  onManualOpen: () => void;
  onManualClose: () => void;
}

const VISITOR_SAMPLE_PLATES = [
  "LHR-9241",
  "MNA-4418",
  "KHI-7732",
  "ISB-5094",
  "RWP-8812",
];

export function GateControllerPanel({
  selectedGate,
  onSelectGate,
  barrierStatus,
  countdownSeconds,
  activeOutcome,
  onRunScan,
  onApproveHold,
  onRejectHold,
  onManualOpen,
  onManualClose,
}: GateControllerPanelProps) {
  const { preset, masterSheet, gateLogs, vehiclesInside } = useParkingDemo();
  const { lang, t } = useLanguage();

  const [customPlate, setCustomPlate] = useState("LEA-1100");
  const [customDirection, setCustomDirection] = useState<GateDirection>("IN");
  const [customVehicleType, setCustomVehicleType] =
    useState<AllowedVehicle>("Car");
  const [simIndex, setSimIndex] = useState(0);

  if (!preset) return null;

  const isArmOpen = barrierStatus === "OPENING" || barrierStatus === "OPEN";
  const isHold = barrierStatus === "HOLD";
  const isBlacklisted = barrierStatus === "BLACKLISTED";
  const isFull = barrierStatus === "FULL";
  const liveLog = activeOutcome
    ? gateLogs.find((l) => l.id === activeOutcome.log.id)
    : undefined;

  const handleSimulateAuthorized = () => {
    const authorizedList = masterSheet.filter((m) => m.status === "Authorized");
    const target = authorizedList[simIndex % Math.max(1, authorizedList.length)];
    setSimIndex((prev) => prev + 1);
    onRunScan({
      plate: target ? target.plate : "LEA-1100",
      vehicleType: target ? target.vehicleType : "Car",
      gateName: selectedGate,
      direction: "IN",
    });
  };

  const handleSimulateVisitor = () => {
    const masterSet = new Set(masterSheet.map((m) => m.plate.toUpperCase()));
    const candidate =
      VISITOR_SAMPLE_PLATES.find((p) => !masterSet.has(p)) ??
      `VST-${1000 + ((simIndex * 97) % 8999)}`;
    setSimIndex((prev) => prev + 1);
    onRunScan({
      plate: candidate,
      vehicleType: ALLOWED_VEHICLES[simIndex % ALLOWED_VEHICLES.length],
      gateName: selectedGate,
      direction: "IN",
    });
  };

  const handleSimulateBlacklisted = () => {
    const blocked = masterSheet.find((m) => m.status === "Blocked");
    if (blocked) {
      onRunScan({
        plate: blocked.plate,
        vehicleType: blocked.vehicleType,
        gateName: selectedGate,
        direction: "IN",
      });
      return;
    }
    // Fallback if user unblocked all records
    onRunScan({
      plate: "BLK-9999",
      vehicleType: "SUV",
      gateName: selectedGate,
      direction: "IN",
    });
  };

  const handleSimulateExit = () => {
    const insideList = Array.from(vehiclesInside);
    if (insideList.length === 0) return;
    const plate = insideList[Math.floor(Math.random() * insideList.length)];
    const lastIn = gateLogs.find(
      (l) => l.plate.toUpperCase() === plate && l.direction === "IN"
    );
    onRunScan({
      plate,
      vehicleType: lastIn?.vehicleType ?? "Car",
      gateName: selectedGate,
      direction: "OUT",
    });
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customPlate.trim().toUpperCase();
    if (!cleaned || !isAllowedVehicle(customVehicleType)) return;
    onRunScan({
      plate: cleaned,
      vehicleType: customVehicleType,
      gateName: selectedGate,
      direction: customDirection,
    });
  };

  return (
    <div className="space-y-4">
      {/* Visual Boom Barrier Animation Card */}
      <div
        className={`rounded-2xl border p-5 transition-colors shadow-xs ${
          isArmOpen
            ? "border-emerald-300 bg-emerald-50/70"
            : isHold
            ? "border-amber-300 bg-amber-50/80"
            : isBlacklisted
            ? "border-rose-400 bg-rose-50/90"
            : isFull
            ? "border-violet-400 bg-violet-50/80"
            : "border-slate-200 bg-white"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Boom Barrier Controller • {selectedGate}
            </p>
            <h3 className="mt-1 text-base font-bold text-slate-900 flex items-center gap-2">
              {isArmOpen && (
                <>
                  <DoorOpen className="h-5 w-5 text-emerald-600" />
                  <span className="text-emerald-800">
                    {t("barrierOpen")} → {barrierStatus}
                  </span>
                </>
              )}
              {isHold && (
                <>
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                  <span className="text-amber-900">{t("barrierHold")}</span>
                </>
              )}
              {isBlacklisted && (
                <>
                  <ShieldAlert className="h-5 w-5 text-rose-600 animate-pulse" />
                  <span className="text-rose-800">
                    {t("barrierBlacklisted")}
                  </span>
                </>
              )}
              {isFull && (
                <>
                  <Ban className="h-5 w-5 text-violet-700" />
                  <span className="text-violet-900">{t("barrierFull")}</span>
                </>
              )}
              {barrierStatus === "CLOSED" && (
                <>
                  <DoorClosed className="h-5 w-5 text-slate-600" />
                  <span>{t("barrierClosed")}</span>
                </>
              )}
            </h3>
          </div>

          {isArmOpen && countdownSeconds > 0 && (
            <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white tabular-nums">
              Auto-Close in {countdownSeconds}s
            </span>
          )}
        </div>

        {/* Boom Barrier Arm Graphic */}
        <div className="mt-4 rounded-xl bg-slate-900 p-4 relative overflow-hidden">
          <div className="flex items-end justify-between h-20 relative">
            {/* Barrier Pedestal */}
            <div className="w-10 h-14 rounded-t-lg bg-slate-700 border border-slate-600 flex flex-col items-center justify-center shrink-0 z-10">
              <div
                className={`h-2.5 w-2.5 rounded-full ${
                  isArmOpen
                    ? "bg-emerald-400 shadow-[0_0_10px_#34d399]"
                    : isHold
                    ? "bg-amber-400 shadow-[0_0_10px_#fbbf24]"
                    : isBlacklisted
                    ? "bg-rose-500 shadow-[0_0_12px_#f43f5e] animate-ping"
                    : "bg-slate-400"
                }`}
              />
              <span className="text-[9px] font-mono text-slate-300 mt-1">
                AI
              </span>
            </div>

            {/* Rotating Boom Arm */}
            <div className="flex-1 relative h-14 flex items-center pl-1">
              <div
                className={`h-3 w-full origin-left rounded-r-full transition-transform duration-500 ease-out ${
                  isArmOpen
                    ? "-rotate-[62deg] bg-gradient-to-r from-emerald-400 via-white to-emerald-400"
                    : isBlacklisted
                    ? "rotate-0 bg-gradient-to-r from-rose-500 via-rose-200 to-rose-500"
                    : isHold
                    ? "rotate-0 bg-gradient-to-r from-amber-400 via-amber-100 to-amber-400"
                    : "rotate-0 bg-gradient-to-r from-rose-500 via-white to-rose-500"
                }`}
              />
            </div>

            {/* Catch Post */}
            <div className="w-3 h-10 rounded-t bg-slate-700 border border-slate-600 shrink-0" />
          </div>

          {activeOutcome && (
            <p className="mt-2 text-[11px] font-medium text-slate-200 truncate">
              Last Scan:{" "}
              <span className="font-mono font-bold text-white">
                {activeOutcome.log.plate}
              </span>{" "}
              — {activeOutcome.reason}
            </p>
          )}
        </div>

        {/* Simple Manual Open / Close Gate Controls */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onManualOpen}
            disabled={barrierStatus === "OPEN"}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            <span>Manual Open Gate</span>
          </button>
          <button
            type="button"
            onClick={onManualClose}
            disabled={barrierStatus === "CLOSED"}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <DoorClosed className="h-3.5 w-3.5" />
            <span>Manual Close Gate</span>
          </button>
        </div>

        {/* 1-Click Guard Approval Controls when on Manual Hold */}
        {isHold && activeOutcome && liveLog?.gateAction === "Manual Hold" && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onApproveHold(activeOutcome.log.id)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <UserCheck className="h-4 w-4" />
              <span>Approve & Open (Visitor)</span>
            </button>
            <button
              type="button"
              onClick={() => onRejectHold(activeOutcome.log.id)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
            >
              <XCircle className="h-4 w-4" />
              <span>Reject Entry</span>
            </button>
          </div>
        )}
      </div>

      {/* Interactive Client Test Controls ("Test Gate AI Now") */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Test Gate AI Now
            </h3>
            <p className="text-[11px] text-slate-500">
              Simulate live arrivals or scan any custom plate against Master
              Sheet
            </p>
          </div>
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
        </div>

        {/* 4 Quick-Test Buttons */}
        <div
          dir={lang === "ur" ? "rtl" : "ltr"}
          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
        >
          <button
            type="button"
            onClick={handleSimulateAuthorized}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>{t("simAuthorized")}</span>
          </button>

          <button
            type="button"
            onClick={handleSimulateVisitor}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span>{t("simVisitor")}</span>
          </button>

          <button
            type="button"
            onClick={handleSimulateBlacklisted}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-rose-600 shrink-0" />
            <span>{t("simBlacklisted")}</span>
          </button>

          <button
            type="button"
            onClick={handleSimulateExit}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 text-sky-600 shrink-0" />
            <span>{t("simExit")}</span>
          </button>
        </div>

        {/* Custom Plate Tester Form */}
        <form
          onSubmit={handleCustomSubmit}
          className="pt-3 border-t border-slate-100 space-y-2.5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Custom Plate Scanner
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={customPlate}
              onChange={(e) => setCustomPlate(e.target.value)}
              placeholder="Plate e.g. LEA-4520"
              required
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono font-semibold uppercase text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <select
              aria-label="Vehicle Type"
              value={customVehicleType}
              onChange={(e) => {
                if (isAllowedVehicle(e.target.value)) {
                  setCustomVehicleType(e.target.value);
                }
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none cursor-pointer"
            >
              {ALLOWED_VEHICLES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              aria-label="Direction"
              value={customDirection}
              onChange={(e) =>
                setCustomDirection(e.target.value as GateDirection)
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="IN">IN (Entry)</option>
              <option value="OUT">OUT (Exit)</option>
            </select>

            <select
              aria-label="Gate"
              value={selectedGate}
              onChange={(e) => onSelectGate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none cursor-pointer"
            >
              {preset.gateNames.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {customDirection === "IN" ? (
                <LogIn className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Scan className="h-3.5 w-3.5 text-sky-400" />
              )}
              <span>Scan at Gate</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
