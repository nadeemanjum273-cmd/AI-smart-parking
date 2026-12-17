"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { SizeSelectorModal } from "@/components/SizeSelectorModal";
import { useParkingDemo } from "@/context/ParkingDemoContext";

export default function HomePage() {
  const { isHydrated, selectedSize } = useParkingDemo();

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3.5 text-sm font-medium">
          <ShieldCheck className="h-5 w-5 text-emerald-400 animate-pulse" />
          <span>Initializing Smart Parking AI Demo...</span>
        </div>
      </div>
    );
  }

  if (selectedSize === null) {
    return <SizeSelectorModal />;
  }

  return <DashboardShell />;
}
