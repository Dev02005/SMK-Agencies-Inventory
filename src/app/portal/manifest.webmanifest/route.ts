import type { MetadataRoute } from "next";
import { getAppName } from "@/lib/data";

/**
 * The customer app's own install file, apart from the staff app's (/manifest.webmanifest). Its own id and a scope of
 * /portal make it a separate app on the phone or computer: customer links open here, staff links in the staff app,
 * and both can be installed side by side. Public, like the customer storefront.
 */
export async function GET() {
  const app = await getAppName();
  const manifest: MetadataRoute.Manifest = {
    id: "/portal",
    name: `${app.name} · Customer`,
    short_name: `${app.shortName} Customer`,
    description: `Order cement and steel from ${app.name}, follow your orders and see your statement.`,
    lang: "en-IN",
    dir: "ltr",
    start_url: "/portal",
    scope: "/portal",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    launch_handler: { client_mode: "focus-existing" },
    prefer_related_applications: false,
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["shopping", "business"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "My orders", short_name: "Orders", url: "/portal?tab=orders", icons: [{ src: "/icon/192", sizes: "192x192" }] },
      { name: "Wallet", short_name: "Wallet", url: "/portal?tab=wallet", icons: [{ src: "/icon/192", sizes: "192x192" }] },
    ],
  };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
