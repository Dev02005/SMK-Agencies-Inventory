import type { Metadata } from "next";
import { getAppName } from "@/lib/data";

/**
 * Every customer page points at the customer app's own install file, so installing from here adds the customer app
 * (not the staff app), and on iPhone the home-screen name says Customer.
 */
export async function generateMetadata(): Promise<Metadata> {
  const app = await getAppName();
  return {
    manifest: "/portal/manifest.webmanifest",
    appleWebApp: { capable: true, title: `${app.shortName} Customer`, statusBarStyle: "default" },
  };
}

export default function PortalLayout({ children }: LayoutProps<"/portal">) {
  return children;
}
