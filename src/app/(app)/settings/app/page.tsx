import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getAppName } from "@/lib/data";
import { DEFAULT_APP_NAME, DEFAULT_SHORT_NAME } from "@/lib/data/app-name";
import { AppNameForm } from "./app-name-form";

export const metadata: Metadata = { title: "App name" };

/** The app's own name, apart from the firm's details: changing it leaves bills and statements as they are. */
export default function AppNameSettingsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader
        back={<BackLink href="/settings">Settings</BackLink>}
        title="App name"
        subtitle="Shown on the sign-in page, the sidebar, the browser tab and the installed app. Bills, quotations and statements keep the firm name."
      />
      <RoleGuard roles={["owner", "office"]}>
        <SectionCard>
          <Suspense fallback={<ListSkeleton rows={2} />}>
            <Form />
          </Suspense>
        </SectionCard>
      </RoleGuard>
    </div>
  );
}

async function Form() {
  const app = await getAppName();
  // Filled with the name in use now, so it is clear what to change.
  return <AppNameForm key={`${app.name}|${app.shortName}`} name={app.name} shortName={app.shortName} defaultName={DEFAULT_APP_NAME} defaultShort={DEFAULT_SHORT_NAME} />;
}
