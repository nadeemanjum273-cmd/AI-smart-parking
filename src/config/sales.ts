export const SALES_WHATSAPP_NUMBER = "923001234567"; // TODO: replace with your real WhatsApp number (country code, no + or dashes)
export const PRODUCT_NAME = "Smart Parking AI";

export function buildQuoteWhatsappUrl(
  sizeLabel: string,
  slots: string,
  gates: number
): string {
  const text = `Assalam o Alaikum! I tried the ${PRODUCT_NAME} demo and I'm interested in the ${sizeLabel} (${slots}, ${gates} ${
    gates === 1 ? "Gate" : "Gates"
  }) one-time setup. Please share a quotation.`;
  return `https://wa.me/${SALES_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}
