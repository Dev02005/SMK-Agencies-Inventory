/** "+91 98765 43210", "+919876543210", "09876543210" and "9876543210" are the same mobile number: these 10 digits. */
export function mobileOf(text: string) {
  const digits = text.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

/**
 * For a mobile number field's onChange: typing "+91" first (or a leading 0) is never required, and works the same as
 * typing the plain 10 digits. Kept to 12 raw digits while typing, not cut down to 10 until a complete 91- or 0-
 * prefixed number is seen — cutting early would bake a half-typed "91" permanently into the first 10 characters and
 * leave the field stuck, since the digits typed after it would have nowhere left to go.
 */
export function typedMobile(raw: string) {
  return mobileOf(raw.replace(/\D/g, "").slice(0, 12));
}
