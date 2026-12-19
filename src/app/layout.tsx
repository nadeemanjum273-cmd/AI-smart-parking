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
  title: "Smart Parking",
  description:
    "Single-site smart parking management demo with ANPR gate control, live slots, WhatsApp admin automation, and monthly PKR billing.",
  openGraph: {
    title: "Smart Parking",
    description: "Try the live Smart Parking demo.",
    type: "website",
  },
  icons: {
    icon: "/brand/smart-parking-mark.png",
    shortcut: "/brand/smart-parking-mark.png",
    apple: "/brand/smart-parking-mark.png",
  },
  openGraph: {
    title: "Smart Parking",
    description: "Try the live Smart Parking demo.",
    type: "website",
    images: ["/brand/smart-parking-logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/brand/smart-parking-logo.png"],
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
