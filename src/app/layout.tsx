import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Geist, Geist_Mono, Noto_Nastaliq_Urdu } from "next/font/google";
import { LanguageProvider } from "@/context/LanguageContext";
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

const notoUrdu = Noto_Nastaliq_Urdu({
  variable: "--font-urdu",
  subsets: ["arabic"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000"
  ),
  title: "Smart Parking AI — Automated Gate, WhatsApp & Billing Demo",
  description:
    "Single-site, one-time sale Smart Parking AI interactive demo with ANPR gate control, live slots, WhatsApp admin automation, and monthly PKR billing.",
  openGraph: {
    title: "Smart Parking AI — Automated Gate, WhatsApp & Billing Demo",
    description: "Try the live single-site Smart Parking AI demo.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${notoUrdu.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ParkingDemoProvider>
          <LanguageProvider>{children}</LanguageProvider>
        </ParkingDemoProvider>
        <Analytics />
      </body>
    </html>
  );
}
