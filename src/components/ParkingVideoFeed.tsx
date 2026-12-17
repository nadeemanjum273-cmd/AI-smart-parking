"use client";

import React, { useEffect, useState } from "react";
import { Camera, Radio, ScanLine, Video } from "lucide-react";
import { useParkingDemo } from "@/context/ParkingDemoContext";
import type { BarrierStatus, GateScanOutcome } from "@/types/parking";

interface VideoFeedOption {
  id: string;
  label: string;
  src: string;
  hintPath: string;
}

const VIDEO_FEEDS: VideoFeedOption[] = [
  {
    id: "gate-entry",
    label: "Gate Entry & Exit (Day)",
    src: "/videos/gate_entry.mp4",
    hintPath: "public/videos/gate_entry.mp4",
  },
  {
    id: "parking-slots",
    label: "Parking Slots & Bays",
    src: "/videos/parking_slots.mp4",
    hintPath: "public/videos/parking_slots.mp4",
  },
  {
    id: "evening-gate",
    label: "Evening / Low-Light Gate",
    src: "/videos/evening_gate.mp4",
    hintPath: "public/videos/evening_gate.mp4",
  },
];

interface ParkingVideoFeedProps {
  selectedGate: string;
  onSelectGate: (gate: string) => void;
  barrierStatus: BarrierStatus;
  activeOutcome: GateScanOutcome | null;
}

export function ParkingVideoFeed({
  selectedGate,
  onSelectGate,
  barrierStatus,
  activeOutcome,
}: ParkingVideoFeedProps) {
  const { preset, todayFormattedDate } = useParkingDemo();
  const [selectedFeedId, setSelectedFeedId] = useState<string>(
    VIDEO_FEEDS[0].id
  );
  const [videoErrorMap, setVideoErrorMap] = useState<Record<string, boolean>>(
    {}
  );
  const [liveTimeStr, setLiveTimeStr] = useState<string>("--:--:--");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setLiveTimeStr(
        now.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!preset) return null;

  const activeFeed =
    VIDEO_FEEDS.find((f) => f.id === selectedFeedId) ?? VIDEO_FEEDS[0];
  const hasVideoError = Boolean(videoErrorMap[activeFeed.id]);

  // Barrier line glow styling based on live barrier state
  const barrierLineClass =
    barrierStatus === "OPENING" || barrierStatus === "OPEN"
      ? "bg-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.95)]"
      : barrierStatus === "HOLD"
      ? "bg-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.95)]"
      : barrierStatus === "BLACKLISTED"
      ? "bg-rose-500 shadow-[0_0_28px_rgba(244,63,94,0.95)] animate-pulse"
      : barrierStatus === "FULL"
      ? "bg-violet-500 shadow-[0_0_24px_rgba(139,92,246,0.95)]"
      : "bg-sky-400/70 shadow-[0_0_12px_rgba(56,189,248,0.6)]";

  const detectionPillClass =
    barrierStatus === "OPENING" || barrierStatus === "OPEN"
      ? "border-emerald-400/60 bg-emerald-950/85 text-emerald-100"
      : barrierStatus === "HOLD"
      ? "border-amber-400/60 bg-amber-950/85 text-amber-100"
      : barrierStatus === "BLACKLISTED"
      ? "border-rose-500/70 bg-rose-950/90 text-rose-100"
      : barrierStatus === "FULL"
      ? "border-violet-400/60 bg-violet-950/90 text-violet-100"
      : "border-slate-600/70 bg-slate-900/85 text-slate-100";

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-950 text-white shadow-sm overflow-hidden">
      {/* Camera Feed Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900/95 border-b border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Video className="h-4 w-4 text-emerald-400" />
          <span>CCTV Camera Feed</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {VIDEO_FEEDS.map((feed) => {
            const isActive = feed.id === activeFeed.id;
            return (
              <button
                key={feed.id}
                type="button"
                onClick={() => setSelectedFeedId(feed.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-emerald-500 text-slate-950 font-semibold"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {feed.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 16:9 CCTV Viewport with Live AI HUD */}
      <div className="relative aspect-video w-full bg-slate-950 overflow-hidden">
        {!hasVideoError ? (
          <video
            key={activeFeed.src}
            src={activeFeed.src}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            onError={() =>
              setVideoErrorMap((prev) => ({ ...prev, [activeFeed.id]: true }))
            }
            className="h-full w-full object-cover opacity-85"
          />
        ) : (
          /* Graceful Animated Radar / Simulated CCTV Preview Fallback */
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(16,185,129,0.16),_rgba(2,6,23,0.98)_70%)] p-6 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20 bg-[linear-gradient(to_right,rgba(148,163,184,0.2)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.2)_1px,transparent_1px)] bg-[size:36px_36px]"
            />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 mb-3">
              <span className="absolute inset-0 rounded-full border border-emerald-400/40 animate-ping" />
              <Camera className="h-8 w-8 text-emerald-400" />
            </div>
            <p className="relative text-xs sm:text-sm font-semibold text-slate-100">
              Simulated AI CCTV Stream — {activeFeed.label}
            </p>
            <p className="relative mt-1 text-[11px] text-slate-400 max-w-md">
              Live ANPR simulation active. Drop MP4 at{" "}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-emerald-300">
                {activeFeed.hintPath}
              </code>{" "}
              to stream recorded camera footage.
            </p>
          </div>
        )}

        {/* Subtle CCTV Scan Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(15,23,42,0.35)_0%,transparent_25%,transparent_70%,rgba(2,6,23,0.8)_100%)]"
        />

        {/* HUD Top-Left: Dynamic Gate Selector + Pulsing LIVE AI • ANPR */}
        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 z-10">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/80 border border-rose-500/40 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white backdrop-blur-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-80" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
              </span>
              <span>LIVE AI • ANPR</span>
            </div>

            <select
              aria-label="Select Active Gate"
              value={selectedGate}
              onChange={(e) => onSelectGate(e.target.value)}
              className="rounded-lg bg-slate-950/85 border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-100 backdrop-blur-xs focus:outline-none focus:border-emerald-400 cursor-pointer"
            >
              {preset.gateNames.map((gate) => (
                <option key={gate} value={gate} className="bg-slate-900">
                  {gate}
                </option>
              ))}
            </select>
          </div>

          {/* HUD Top-Right: Live Date & PKT Time */}
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/80 border border-slate-700/80 px-2.5 py-1 text-[11px] font-mono text-slate-200 backdrop-blur-xs">
            <Radio className="h-3 w-3 text-emerald-400" />
            <span>
              {todayFormattedDate} • {liveTimeStr} PKT
            </span>
          </div>
        </div>

        {/* HUD Center-Bottom: Virtual Barrier Line + Live ANPR Detection Box */}
        <div className="absolute bottom-3 left-4 right-4 flex flex-col items-center gap-2.5 z-10">
          {/* Live ANPR Detection Pill */}
          <div
            className={`inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs backdrop-blur-md shadow-lg transition-all ${detectionPillClass}`}
          >
            <ScanLine className="h-4 w-4 shrink-0" />
            {activeOutcome ? (
              <>
                <span className="font-mono font-bold tracking-wider">
                  {activeOutcome.log.plate}
                </span>
                <span className="text-white/40">•</span>
                <span className="font-medium">
                  {activeOutcome.log.vehicleType}
                </span>
                <span className="text-white/40">•</span>
                <span className="font-semibold">
                  {activeOutcome.log.accessStatus} (
                  {activeOutcome.log.gateAction})
                </span>
              </>
            ) : (
              <span className="text-slate-300">
                ANPR Ready on{" "}
                <strong className="text-white">{selectedGate}</strong> — Waiting
                for vehicle scan
              </span>
            )}
          </div>

          {/* Virtual Entry Barrier Line Graphic */}
          <div className="w-full max-w-md flex flex-col items-center gap-1">
            <div
              className={`h-1.5 w-full rounded-full transition-all duration-300 ${barrierLineClass}`}
            />
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-300/90">
              Virtual Barrier Line • {barrierStatus}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
