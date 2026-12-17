import type { MetadataRoute } from "next";
import { getAppName } from "@/lib/data";
import { siteNameFor } from "@/lib/site";

/**
 * The staff app's install file. The installed app's name follows Settings › App name (the primary firm's name until one
 * is saved). Its scope is the whole site, but the customer pages (/portal) have their own install file with a narrower
 * scope, so phones and browsers open customer links in the customer app when it is installed.
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const app = await getAppName();
  return {
    id: "/",
    name: siteNameFor(app),
    // "SKA Staff" beside the customer app's "SKA Customer" (app/portal/manifest.webmanifest), so the two icons differ.
    short_name: `${app.shortName} Staff`,
    description: `Sales, money, stock, staff and personal records for ${app.name}.`,
    lang: "en-IN",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    // Opening the app again (or a shortcut) reuses the window that is already open.
    launch_handler: { client_mode: "focus-existing" },
    prefer_related_applications: false,
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    // Long-press the installed icon for these.
    shortcuts: [
      { name: "New bill", short_name: "Bill", url: "/sales/new", icons: [{ src: "/icon/192", sizes: "192x192" }] },
      { name: "Record receipt", short_name: "Receipt", url: "/money/receipts/new", icons: [{ src: "/icon/192", sizes: "192x192" }] },
      { name: "Notifications", short_name: "Alerts", url: "/notifications", icons: [{ src: "/icon/192", sizes: "192x192" }] },
    ],
  };
}
