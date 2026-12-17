/**
 * Strict Vehicle Policy for Smart Parking AI (Single-Site Demo).
 * Only approved light/commercial urban vehicles are permitted.
 * Heavy or non-motorized transport is strictly excluded.
 */

export const ALLOWED_VEHICLES = [
  "Car",
  "Motorcycle",
  "SUV",
  "Van / Pickup",
  "Rickshaw / Loader",
] as const;

export const EXCLUDED_VEHICLES = [
  "Bus",
  "Truck",
  "Cart",
  "Ghada Rehri",
  "Bail Rehri",
  "Tractor Trolley",
] as const;

export type AllowedVehicle = (typeof ALLOWED_VEHICLES)[number];
export type ExcludedVehicle = (typeof EXCLUDED_VEHICLES)[number];

const ALLOWED_VEHICLE_SET = new Set<string>(ALLOWED_VEHICLES);
const EXCLUDED_VEHICLE_SET = new Set<string>(
  EXCLUDED_VEHICLES.map((item) => item.toLowerCase())
);

/**
 * Type guard ensuring only vehicles in ALLOWED_VEHICLES can enter
 * seed data, gate simulations, or UI dropdowns.
 */
export function isAllowedVehicle(type: string): type is AllowedVehicle {
  const normalized = type.trim();
  if (EXCLUDED_VEHICLE_SET.has(normalized.toLowerCase())) {
    return false;
  }
  return ALLOWED_VEHICLE_SET.has(normalized);
}
