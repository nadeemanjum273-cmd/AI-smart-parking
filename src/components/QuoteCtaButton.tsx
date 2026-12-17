"use client";

import React from "react";
import { track } from "@vercel/analytics";
import { MessageCircle } from "lucide-react";
import { buildQuoteWhatsappUrl } from "@/config/sales";

interface QuoteCtaButtonProps {
  sizeLabel: string;
  slots: string;
  gates: number;
  label?: string;
  sizeId?: string;
  variant?: "header" | "card" | "floating";
}

export function QuoteCtaButton({
  sizeLabel,
  slots,
  gates,
  label = "Get a Quote on WhatsApp",
  sizeId = "general",
  variant = "header",
}: QuoteCtaButtonProps) {
  const href = buildQuoteWhatsappUrl(sizeLabel, slots, gates);

  const handleClick = () => {
    track("quote_clicked", { size: sizeId });
  };

  if (variant === "floating") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        aria-label={label}
        title={label}
        className="lg:hidden fixed bottom-20 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xl hover:bg-emerald-700 transition-colors"
      >
        <MessageCircle className="h-5 w-5" />
      </a>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
    >
      <MessageCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </a>
  );
}
