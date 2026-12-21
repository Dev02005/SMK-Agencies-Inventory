import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { MidnightSignOut, SignedInSync } from "@/components/shell/midnight-sign-out";
import { UnsavedGuard } from "@/components/shell/unsaved-guard";
import { PartyTypesProvider } from "@/components/party-types";
import { AssistantBot } from "@/components/assistant/assistant-bot";
import { isAssistantConnected } from "@/lib/assistant-config";
import { canUserOpen } from "@/lib/access";
import { requireSession } from "@/lib/auth";
import { getAppName, getCurrentUser, getPartyTypes, getShellProfiles } from "@/lib/data";
import { getMyNotifications } from "@/lib/notifications";

/** Everything behind sign-in holds business records, so search engines are told not to list or follow it. */
export const metadata: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

/**
 * The owner gets the staff list and every role's notices, because "View as" picks the role in the browser; anyone
 * else gets only their own profile and notices. Both depend on who is signed in, so they stream in.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  // The sidebar is headed by the app's name (Settings › App name), not the firm's details.
  // The party types (Customer, Sub-dealer, Mason…) stream inside Suspense so they don't block prerendering.
  const app = await getAppName();
  return (
    <>
      <AppShell people={getShellProfiles()} firmName={app.name} shortName={app.shortName} notices={getMyNotifications()}>
        <Suspense fallback={<PartyTypesProvider types={[]}>{children}</PartyTypesProvider>}>
          <WithPartyTypes>{children}</WithPartyTypes>
        </Suspense>
      </AppShell>
      <UnsavedGuard />
      <Suspense>
        <SessionCheck />
      </Suspense>
      <Suspense>
        <Assistant />
      </Suspense>
    </>
  );
}

async function WithPartyTypes({ children }: { children: ReactNode }) {
  return <PartyTypesProvider types={await getPartyTypes()}>{children}</PartyTypesProvider>;
}

/** The admin's own assistant (bottom-left); nobody else sees it. */
async function Assistant() {
  const user = await getCurrentUser();
  if (user.role !== "owner") return null;
  return <AssistantBot connected={isAssistantConnected()} firstName={user.fullName.split(" ")[0] || "there"} />;
}

async function SessionCheck() {
  const [{ until, isSysAdmin }, user, headerStore] = await Promise.all([requireSession(), getCurrentUser(), headers()]);
  const currentPath = headerStore.get("x-ska-path");
  if (!isSysAdmin) {
    if (user.role === "driver" && !(user.accessPaths?.length)) redirect("/login");
    if (currentPath && !canUserOpen(user.role, currentPath, user.accessPaths)) redirect("/");
  }
  return (
    <>
      <MidnightSignOut until={until} loginPath={isSysAdmin ? "/sysadmin/login" : "/login"} />
      <SignedInSync id={user.id} role={user.role} accessPaths={user.accessPaths} />
    </>
  );
}
