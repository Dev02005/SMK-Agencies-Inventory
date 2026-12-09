import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getAppName, getFirm, getGodowns, getOwnerName, getProducts } from "@/lib/data";
import { AppNameForm } from "./app-name-form";

export const metadata: Metadata = { title: "App name" };

/** App branding and public showcase copy for Employee (/login) and Customer (/portal/login). */
export default function AppNameSettingsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1040px]">
      <PageHeader
        back={<BackLink href="/settings">Settings</BackLink>}
        title="App & sign-in pages"
        subtitle="Your app name and sign-in page details"
      />
      <RoleGuard roles={["owner", "office"]}>
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Form />
        </Suspense>
      </RoleGuard>
    </div>
  );
}

async function Form() {
  const [app, owner, products, godowns, firm] = await Promise.all([
    getAppName(),
    getOwnerName(),
    getProducts(),
    getGodowns(),
    getFirm(),
  ]);
  const brands = [...new Set(products.filter((p) => p.active && !/^others?$/i.test(p.brand.trim())).map((p) => p.brand).filter(Boolean))];
  const places = [...new Set(godowns.filter((g) => g.own).map((g) => g.place || g.name).filter(Boolean))];
  const autoDealerLine = [brands.length > 0 && `Dealer: ${brands.join(", ")}`, places.length > 0 && `Godowns at ${places.join(" & ")}`, firm.phone]
    .filter(Boolean)
    .join(", ");
  const autoCard0Text = `Live stock tracking across ${places.length > 0 ? `${places.join(", ")} and ` : "our own and "}company depot godowns`;

  return (
    <AppNameForm
      key={`${app.name}|${app.shortName}|${app.tagline}|${app.proprietor}`}
      saved={app.saved}
      ownerName={owner ?? ""}
      autoDealerLine={autoDealerLine}
      autoCard0Text={autoCard0Text}
    />
  );
}
