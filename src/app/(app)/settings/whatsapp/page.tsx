import type { Metadata } from "next";
import { SettingsBack } from "@/components/ui/page-settings";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getWhatsAppConfig, getWhatsAppMessages } from "@/lib/whatsapp/service";
import { WhatsAppCenter } from "./whatsapp-center";

export const metadata: Metadata = { title: "WhatsApp Bot & Messaging" };

export default function WhatsAppSettingsPage() {
  return (
    <RoleGuard roles={["owner", "office"]}>
      <div className="animate-fade-up mx-auto max-w-[980px] space-y-4">
        <PageHeader
          back={<SettingsBack href="/settings" label="Settings" />}
          title="WhatsApp Bot & Reminders"
          subtitle="Automated payment receipts, balance reminders, and 2-way Telugu customer bot"
        />
        <Suspense fallback={<ListSkeleton rows={8} />}>
          <WhatsAppSettingsData />
        </Suspense>
      </div>
    </RoleGuard>
  );
}

async function WhatsAppSettingsData() {
  const [config, messages] = await Promise.all([
    getWhatsAppConfig(),
    getWhatsAppMessages(),
  ]);

  return <WhatsAppCenter initialConfig={config} initialMessages={messages} />;
}
