import type { GateLogRecord } from "@/types/parking";

const CLEARED_ACTIONS = new Set<string>(["Auto Opened", "Guard Approved"]);

/**
 * Returns uppercase plates currently inside the parking lot,
 * by replaying cleared IN/OUT gate logs chronologically.
 */
export function getVehiclesInside(gateLogs: GateLogRecord[]): Set<string> {
  const chronological = [...gateLogs].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const inside = new Set<string>();
  for (const log of chronological) {
    if (!CLEARED_ACTIONS.has(log.gateAction)) continue;
    const plate = log.plate.toUpperCase();
    if (log.direction === "IN") inside.add(plate);
    else inside.delete(plate);
  }
  return inside;
}
