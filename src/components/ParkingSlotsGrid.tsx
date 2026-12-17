"use client";

import React, { useMemo, useState } from "react";
import { Car, LayoutGrid } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useParkingDemo } from "@/context/ParkingDemoContext";

const SLOTS_PER_ZONE = 50;

export function ParkingSlotsGrid() {
  const { preset, occupiedSlotsCount, freeSlotsCount } = useParkingDemo();
  const { t } = useLanguage();
  const [selectedZoneIndex, setSelectedZoneIndex] = useState(0);

  const zones = useMemo(() => {
    if (!preset) return [];
    const total = preset.totalSlots;
    const zoneCount = Math.ceil(total / SLOTS_PER_ZONE);
    return Array.from({ length: zoneCount }, (_, zIdx) => {
      const start = zIdx * SLOTS_PER_ZONE;
      const end = Math.min(total, start + SLOTS_PER_ZONE);
      const letter = String.fromCharCode(65 + zIdx); // A, B, C, D, E
      return {
        index: zIdx,
        label: `Zone ${letter}`,
        letter,
        start,
        end,
      };
    });
  }, [preset]);

  if (!preset || zones.length === 0) return null;

  const safeZoneIdx =
    selectedZoneIndex < zones.length ? selectedZoneIndex : 0;
  const activeZone = zones[safeZoneIdx];
  const occupancyPct = Math.round(
    (occupiedSlotsCount / preset.totalSlots) * 100
  );

  const visibleSlots = Array.from(
    { length: activeZone.end - activeZone.start },
    (_, i) => {
      const globalIndex = activeZone.start + i;
      const localNumber = String(i + 1).padStart(2, "0");
      const bayCode = `${activeZone.letter}-${localNumber}`;
      const isOccupied = globalIndex < occupiedSlotsCount;
      return { bayCode, isOccupied };
    }
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      {/* Top KPIs & Occupancy Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-slate-900 p-2 text-emerald-400">
            <LayoutGrid className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Live Parking Slots Map
            </h3>
            <p className="text-[11px] text-slate-500">
              Synced 100% with Sidebar ({occupiedSlotsCount}/{preset.totalSlots})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5">
            <span className="text-slate-500">{t("totalSlots")}: </span>
            <span className="font-bold text-slate-900">
              {preset.displaySlots}
            </span>
          </div>
          <div className="rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-1.5">
            <span className="text-indigo-700">{t("occupiedSlots")}: </span>
            <span className="font-bold text-indigo-900 tabular-nums">
              {occupiedSlotsCount}
            </span>
          </div>
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5">
            <span className="text-emerald-700">{t("freeSlots")}: </span>
            <span className="font-bold text-emerald-900 tabular-nums">
              {freeSlotsCount}
            </span>
          </div>
        </div>
      </div>

      {/* Occupancy % Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
          <span>Site Occupancy</span>
          <span className="font-bold text-slate-900 tabular-nums">
            {occupancyPct}%
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              occupancyPct >= 90
                ? "bg-rose-500"
                : occupancyPct >= 70
                ? "bg-amber-500"
                : "bg-emerald-500"
            }`}
            style={{ width: `${occupancyPct}%` }}
          />
        </div>
      </div>

      {/* Zone Tabs (shown when > 1 zone, i.e., Medium 100 & Large 250+) */}
      {zones.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {zones.map((zone) => {
            const isActive = zone.index === safeZoneIdx;
            const zoneOccupied = Math.max(
              0,
              Math.min(
                zone.end - zone.start,
                occupiedSlotsCount - zone.start
              )
            );
            return (
              <button
                key={zone.label}
                type="button"
                onClick={() => setSelectedZoneIndex(zone.index)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {zone.label} ({zoneOccupied}/{zone.end - zone.start})
              </button>
            );
          })}
        </div>
      )}

      {/* Visual Slot Bays Grid */}
      <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2">
        {visibleSlots.map((slot) => (
          <div
            key={slot.bayCode}
            title={`${slot.bayCode} — ${slot.isOccupied ? "Occupied" : "Free"}`}
            className={`rounded-xl border px-2 py-2 text-center transition-colors ${
              slot.isOccupied
                ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                : "border-emerald-200 bg-emerald-50/70 text-emerald-800"
            }`}
          >
            <div className="flex items-center justify-center mb-0.5">
              <Car
                className={`h-3.5 w-3.5 ${
                  slot.isOccupied ? "text-indigo-600" : "text-emerald-500/60"
                }`}
              />
            </div>
            <div className="text-[10px] font-mono font-bold">
              {slot.bayCode}
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded bg-indigo-500" />
          Occupied Bay
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded bg-emerald-500" />
          Free Bay
        </span>
      </div>
    </div>
  );
}
