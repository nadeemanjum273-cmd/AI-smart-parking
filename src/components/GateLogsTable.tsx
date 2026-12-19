"use client";

import React, { useMemo, useState } from "react";
import { Car, Download, Filter } from "lucide-react";
import { useParkingDemo } from "@/context/ParkingDemoContext";
import { formatLocalTime } from "@/lib/demoStorage";
import { exportGateLogsCsv } from "@/lib/exportReports";

type LogFilter = "All" | "IN" | "OUT" | "Authorized" | "Hold" | "Blacklisted";

const LOG_FILTERS: LogFilter[] = [
  "All",
  "IN",
  "OUT",
  "Authorized",
  "Hold",
  "Blacklisted",
];

export function GateLogsTable() {
  const { gateLogs, todayDateKey, todayFormattedDate, todayEntriesCount } =
    useParkingDemo();
  const [filter, setFilter] = useState<LogFilter>("All");

  const filteredLogs = useMemo(() => {
    if (filter === "All") return gateLogs;
    if (filter === "IN" || filter === "OUT") {
      return gateLogs.filter((l) => l.direction === filter);
    }
    return gateLogs.filter((l) => l.accessStatus === filter);
  }, [gateLogs, filter]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Today&apos;s ANPR Gate Activity Log ({todayEntriesCount} total)
          </h3>
          <p className="text-[11px] text-slate-500">
            Showing {filteredLogs.length} entries for {todayFormattedDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-slate-400 mr-1" />
          {LOG_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                filter === f
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {f}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              exportGateLogsCsv(gateLogs, todayDateKey, todayFormattedDate)
            }
            className="ml-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3 w-3 text-slate-500" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[420px]">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 font-semibold">Timestamp</th>
              <th className="px-4 py-3 font-semibold">Plate Number</th>
              <th className="px-4 py-3 font-semibold">Vehicle Type</th>
              <th className="px-4 py-3 font-semibold">Gate Name</th>
              <th className="px-4 py-3 font-semibold">Direction</th>
              <th className="px-4 py-3 font-semibold">Access Status</th>
              <th className="px-4 py-3 font-semibold">Gate Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredLogs.map((log, index) => (
              <tr key={log.id} className="activity-row hover:bg-slate-50/80" style={{ "--row-index": Math.min(index, 12) } as React.CSSProperties}>
                <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                  {todayFormattedDate} • {formatLocalTime(log.timestamp)}
                </td>
                <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">
                  {log.plate}
                </td>
                <td className="px-4 py-2.5 text-slate-700">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    <Car className="h-3 w-3 text-slate-500" />
                    {log.vehicleType}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-slate-600">{log.gateName}</td>
                <td className="px-4 py-2.5">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      log.direction === "IN"
                        ? "bg-sky-50 text-sky-700 border border-sky-200"
                        : "bg-slate-100 text-slate-700 border border-slate-200"
                    }`}
                  >
                    {log.direction}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      log.accessStatus === "Authorized"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : log.accessStatus === "Blacklisted"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {log.accessStatus}
                  </span>
                </td>
                <td className="px-4 py-2.5 font-medium text-slate-700">
                  {log.gateAction}
                </td>
              </tr>
            ))}
            {filteredLogs.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-xs text-slate-500"
                >
                  No gate logs match the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
