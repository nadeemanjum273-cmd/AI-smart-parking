"use client";

import React from "react";
import { track } from "@vercel/analytics";
import {
  Building2,
  Camera,
  Car,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Ban,
} from "lucide-react";
import {
  PARKING_PRESETS,
  PARKING_SIZE_ORDER,
  type ParkingSize,
} from "@/config/parkingPresets";
import { ALLOWED_VEHICLES, EXCLUDED_VEHICLES } from "@/config/vehicles";
import { QuoteCtaButton } from "@/components/QuoteCtaButton";
import { useParkingDemo } from "@/context/ParkingDemoContext";

export function SizeSelectorModal() {
  const { selectParkingSize, todayFormattedDate } = useParkingDemo();

  const handleSelect = (size: ParkingSize) => {
    track("size_selected", { size });
    selectParkingSize(size);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Subtle radial accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.14),_transparent_55%)]"
      />

      <div className="relative mx-auto w-full max-w-5xl">
        {/* Top Badge & Heading */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300 mb-4">
            <Sparkles className="h-3.5 w-3.5" />
            <span>One-Time Sale • Single-Site Smart Parking AI Demo</span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-200">{todayFormattedDate}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Select Your Parking Site Capacity
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-400 max-w-2xl mx-auto">
            Choose a site preset below to launch your interactive single-site
            ANPR gate control, master whitelist, WhatsApp alerts, and monthly
            billing dashboard. You can switch sizes anytime from the header.
          </p>
        </div>

        {/* 3 Size Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
          {PARKING_SIZE_ORDER.map((sizeKey) => {
            const preset = PARKING_PRESETS[sizeKey];
            const isRecommended = sizeKey === "medium";

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelect(preset.id)}
                className={`group text-left rounded-2xl border p-6 transition-all duration-200 flex flex-col justify-between cursor-pointer ${
                  isRecommended
                    ? "border-emerald-500/60 bg-slate-900/90 shadow-lg shadow-emerald-950/50 hover:border-emerald-400 hover:-translate-y-0.5"
                    : "border-slate-800 bg-slate-900/70 hover:border-slate-600 hover:bg-slate-900 hover:-translate-y-0.5"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-emerald-400 group-hover:bg-emerald-500/20 transition-colors">
                      <Building2 className="h-5 w-5" />
                    </span>
                    {isRecommended ? (
                      <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        Most Popular
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                        Single-Site
                      </span>
                    )}
                  </div>

                  <h2 className="text-xl font-bold text-white">
                    {preset.label}
                  </h2>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-emerald-400">
                      {preset.displaySlots}
                    </span>
                    <span className="text-xs font-medium text-slate-400">
                      / {preset.gatesCount}{" "}
                      {preset.gatesCount === 1 ? "Gate" : "Gates"}
                    </span>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-400">
                    {preset.description}
                  </p>

                  {/* Gate List Preview */}
                  <div className="mt-4 space-y-1.5 border-t border-slate-800 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Gate Auto-Control
                    </p>
                    {preset.gateNames.map((gate) => (
                      <div
                        key={gate}
                        className="flex items-center gap-2 text-xs text-slate-300"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">{gate}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold text-emerald-400 group-hover:text-emerald-300">
                  <span>{preset.idealFor}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 shrink-0 ml-2" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Info Strip: Supported Vehicles & Gate Control Preview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400 shrink-0">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Supported Vehicles Policy
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ALLOWED_VEHICLES.map((vehicle) => (
                  <span
                    key={vehicle}
                    className="rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-200"
                  >
                    {vehicle}
                  </span>
                ))}
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
                <Ban className="h-3 w-3 text-rose-400 shrink-0" />
                <span>
                  Strictly excluded: {EXCLUDED_VEHICLES.join(", ")}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-sky-500/15 p-2 text-sky-400 shrink-0">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Gate Auto-Control & 24h Freshness
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                ANPR camera recognition automatically opens barriers for
                authorized plates, holds blacklisted vehicles, and syncs live
                metrics across all 4 operational tabs.
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Zero backend required • 24h auto-refresh enabled</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-center">
          <QuoteCtaButton
            sizeLabel="Smart Parking AI"
            slots="30–250+ Slots"
            gates={3}
            sizeId="welcome"
          />
        </div>
      </div>
    </div>
  );
}
