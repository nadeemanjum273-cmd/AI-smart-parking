"use client";

import React, { useState } from "react";
import { track } from "@vercel/analytics";
import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { DashboardTab } from "@/types/parking";

export const TOUR_STORAGE_KEY = "smart_parking_tour_v1_done";

const STEPS: Array<{
  tab: DashboardTab;
  titleKey:
    | "tourStep1Title"
    | "tourStep2Title"
    | "tourStep3Title"
    | "tourStep4Title"
    | "tourStep5Title";
  bodyKey:
    | "tourStep1Body"
    | "tourStep2Body"
    | "tourStep3Body"
    | "tourStep4Body"
    | "tourStep5Body";
}> = [
  { tab: "live-gate", titleKey: "tourStep1Title", bodyKey: "tourStep1Body" },
  { tab: "live-gate", titleKey: "tourStep2Title", bodyKey: "tourStep2Body" },
  { tab: "whatsapp", titleKey: "tourStep3Title", bodyKey: "tourStep3Body" },
  { tab: "master-sheet", titleKey: "tourStep4Title", bodyKey: "tourStep4Body" },
  { tab: "billing", titleKey: "tourStep5Title", bodyKey: "tourStep5Body" },
];

export function DemoTour({
  onNavigate,
}: {
  onNavigate: (tab: DashboardTab) => void;
}) {
  const { lang, t } = useLanguage();
  const [step, setStep] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(TOUR_STORAGE_KEY) ? null : 0;
    } catch {
      return 0;
    }
  });

  if (step === null) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const finish = (completed: boolean) => {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    if (completed) {
      track("tour_completed");
    }
    setStep(null);
  };

  const go = (next: number) => {
    setStep(next);
    onNavigate(STEPS[next].tab);
  };

  return (
    <div className="fixed bottom-20 left-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-emerald-500/40 bg-slate-900 text-white p-4 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
          <Compass className="h-3.5 w-3.5" />
          <span>
            Step {step + 1} of {STEPS.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => finish(false)}
          aria-label="Skip tour"
          className="rounded p-0.5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        dir={lang === "ur" ? "rtl" : "ltr"}
        className={lang === "ur" ? "font-[family-name:var(--font-urdu)]" : ""}
      >
        <h4 className="mt-1.5 text-sm font-bold text-white">
          {t(current.titleKey)}
        </h4>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          {t(current.bodyKey)}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => finish(false)}
          className="text-[11px] font-medium text-slate-400 hover:text-white cursor-pointer"
        >
          Skip
        </button>

        <div className="flex items-center gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => go(step - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? finish(true) : go(step + 1))}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <span>{isLast ? "Finish" : "Next"}</span>
            {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
