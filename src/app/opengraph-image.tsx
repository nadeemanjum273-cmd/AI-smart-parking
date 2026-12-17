import { ImageResponse } from "next/og";

export const alt =
  "Smart Parking AI — Automated Gate, WhatsApp & Billing Demo";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(135deg, #020617 0%, #064e3b 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, color: "#34d399", marginBottom: 16 }}>
          One-Time Sale • Single-Site Demo
        </div>
        <div style={{ fontSize: 72, fontWeight: 800 }}>Smart Parking AI</div>
        <div style={{ fontSize: 34, color: "#cbd5e1", marginTop: 20 }}>
          ANPR Auto Gate • Live Slots • WhatsApp Alerts • PKR Billing & Excel
        </div>
      </div>
    ),
    size
  );
}
