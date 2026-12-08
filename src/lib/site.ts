/** Public address used in page metadata, share previews, robots.txt and the sitemap. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** "SKA · <app name>", for page titles and share previews; both come from Settings › App name. */
export const siteNameFor = (app: { name: string; shortName: string }) => (app.shortName === app.name ? app.name : `${app.shortName} · ${app.name}`);

export function siteDescriptionFor(firm: { name: string; address: string }) {
  return `${firm.name}${firm.address ? `, ${firm.address}` : ""}: wholesale cement and TMT steel. Staff sign in here for sales, money, stock and deliveries.`;
}
