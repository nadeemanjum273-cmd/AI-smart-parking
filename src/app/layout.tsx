import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ParkingDemoProvider } from "@/context/ParkingDemoContext";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Smart Parking AI — Automated Gate, WhatsApp & Billing Demo",
  description:
    "Single-site, one-time sale Smart Parking AI interactive demo with ANPR gate control, live slots, WhatsApp admin automation, and monthly PKR billing.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ParkingDemoProvider>{children}</ParkingDemoProvider>
      </body>
    </html>
  );
}
