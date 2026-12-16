/**
 * Where a firm's logo is: its uploaded one (Settings › Firm details), served at /firm-logo/{id}, or the app's own file
 * when none is uploaded. "primary" is the primary firm's, for the app's own screens (sidebar, sign-in, customer page).
 */
export function firmLogoUrl(firm?: { id: string; logoVersion?: string }): string {
  return firm?.logoVersion ? `/firm-logo/${firm.id}?v=${firm.logoVersion}` : "/logo.png";
}

/** The primary firm's logo, wherever the app shows its own brand. */
export const PRIMARY_LOGO = "/firm-logo/primary";
