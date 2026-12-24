import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { AppWindowGuard } from "@/components/shell/app-window-guard";
import { NoPinchZoom } from "@/components/shell/no-pinch-zoom";
import { ServiceWorker } from "@/components/shell/service-worker";
import { ToastProvider } from "@/components/ui/toast";
import { getAppName, getFirm } from "@/lib/data";
import { siteDescriptionFor, siteNameFor, siteUrl } from "@/lib/site";
import "./globals.css";

// Apple devices use their own SF Pro first (see --font-sans); Inter is the close match everywhere else.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

/** Titles and share previews use the app's name (Settings › App name); the description names the firm. */
export async function generateMetadata(): Promise<Metadata> {
  const [firm, app] = await Promise.all([getFirm(), getAppName()]);
  const siteName = siteNameFor(app);
  const siteDescription = siteDescriptionFor(firm);
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: siteName,
      template: `%s · ${app.shortName}`,
    },
    description: siteDescription,
    applicationName: app.shortName,
    category: "business",
    openGraph: {
      type: "website",
      siteName,
      title: siteName,
      description: siteDescription,
      locale: "en_IN",
      url: "/",
    },
    twitter: { card: "summary_large_image", title: siteName, description: siteDescription },
    // Amounts and bill numbers must not turn into phone or address links on iPhone.
    formatDetection: { telephone: false, email: false, address: false },
    appleWebApp: {
      capable: true,
      title: app.shortName,
      statusBarStyle: "default",
    },
  };
}

// Light theme only: tell the browser not to apply any dark styling.
export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#ffffff",
  // Lets the app use the full screen on phones with a notch or home bar; the bars pad themselves with the safe areas.
  viewportFit: "cover",
};

/** Bare root: the app chrome lives in (app)/layout.tsx so the login screen stays clean. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Browser extensions (password managers, cursor and translate tools) add their own attributes to <html> and
    // <body> before the app starts; this tells React to ignore those two tags' attributes only, not the page inside.
    <html lang="en-IN" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full" suppressHydrationWarning>
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorker />
        <NoPinchZoom />
        {/* Reads the address, so it streams in apart from the page (Cache Components). */}
        <Suspense fallback={null}>
          <AppWindowGuard />
        </Suspense>
      </body>
    </html>
  );
}
