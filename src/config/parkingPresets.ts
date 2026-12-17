/**
 * Single-Site Parking Size Presets for Smart Parking AI.
 * Strictly single-site architecture: no multi-branch or multi-city abstractions.
 */

export type ParkingSize = "small" | "medium" | "large";

export interface ParkingPreset {
  id: ParkingSize;
  label: string;
  totalSlots: number;
  displaySlots: string;
  gatesCount: number;
  gateNames: string[];
  description: string;
  idealFor: string;
}

export const PARKING_PRESETS: Record<ParkingSize, ParkingPreset> = {
  small: {
    id: "small",
    label: "Small Parking",
    totalSlots: 30,
    displaySlots: "30 Slots",
    gatesCount: 1,
    gateNames: ["Main Gate 1"],
    description: "Compact single-entry automated barrier & ANPR camera setup.",
    idealFor: "Clinics, Boutique Plazas & Private Offices",
  },
  medium: {
    id: "medium",
    label: "Medium Parking",
    totalSlots: 100,
    displaySlots: "100 Slots",
    gatesCount: 2,
    gateNames: ["Gate 1 (Entry/Exit)", "Gate 2 (Main Lot)"],
    description: "Dual-gate traffic flow with automated whitelist & WhatsApp alerts.",
    idealFor: "Commercial Towers, Hospitals & Shopping Centers",
  },
  large: {
    id: "large",
    label: "Large Parking",
    totalSlots: 250,
    displaySlots: "250+ Slots",
    gatesCount: 3,
    gateNames: [
      "Gate 1 (VIP/Staff)",
      "Gate 2 (General Entry)",
      "Gate 3 (Exit/Overflow)",
    ],
    description: "High-volume 3-gate AI surveillance with VIP lane & overflow control.",
    idealFor: "Mega Malls, Business Parks & Residential Societies",
  },
};

export const PARKING_SIZE_ORDER: ParkingSize[] = ["small", "medium", "large"];
