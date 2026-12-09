import type { Metadata } from "next";
import { OwnerPage } from "@/components/auth/owner-only";
import { BackLink } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBackupOverview } from "@/lib/data";
import { BackupPanel } from "./backup-panel";

export const metadata: Metadata = { title: "Backups" };

/** Owner-only database backups screen: save snapshots in the database or download backup files. */
export default function BackupsPage() {
  return (
    <OwnerPage what="backups">
      <BackupsContent />
    </OwnerPage>
  );
}

async function BackupsContent() {
  const overview = await getBackupOverview();
  if (!overview) return null;
  return (
    <div className="animate-fade-up mx-auto max-w-[920px] space-y-4">
      <PageHeader
        back={<BackLink href="/settings">Settings</BackLink>}
        title="Backups"
        subtitle="Save a backup inside the database or download a copy to your device"
      />
      <BackupPanel initial={overview} />
    </div>
  );
}
