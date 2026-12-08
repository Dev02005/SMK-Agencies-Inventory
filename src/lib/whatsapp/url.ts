/**
 * Builds a WhatsApp Click-to-Chat URL using `api.whatsapp.com/send` instead of `wa.me` so WhatsApp's short-link
 * redirector does not corrupt emojis into replacement characters (U+FFFD) on desktop browsers.
 */
export function whatsappUrl(text: string, phone?: string | null): string {
  const digits = phone ? phone.replace(/\D/g, "").slice(-10) : "";
  const target = digits.length === 10 ? `phone=91${digits}&` : "";
  return `https://api.whatsapp.com/send?${target}text=${encodeURIComponent(text)}`;
}
