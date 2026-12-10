import type { Metadata } from "next";
import { OwnerPage } from "@/components/auth/owner-only";
import { BackLink } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { ExportMenu } from "@/components/ui/export-menu";
import { PageHeader } from "@/components/ui/page-header";
import { getDesignations, getProfiles } from "@/lib/data";
import { roleLabels as roleNames } from "@/lib/labels";
import { AddUserButton } from "./add-user-button";

export const metadata: Metadata = { title: "Users & roles" };

export default function UserSettingsPage() {
  return (
    <OwnerPage what="users and roles">
      <UserSettings />
    </OwnerPage>
  );
}

async function UserSettings() {
  const [profiles, designations] = await Promise.all([getProfiles(), getDesignations()]);
  return (
    <div className="animate-fade-up mx-auto max-w-[760px] space-y-4">
      <PageHeader
        back={<BackLink href="/settings">Settings</BackLink>}
        title="Users & roles"
        subtitle="Each person signs in with their mobile number or email; their first password is their mobile number"
        actions={
          <div className="flex items-center gap-2">
            <ExportMenu title={"Users and roles"} />
            <AddUserButton />
          </div>
        }
      />
      <DataTable
        rows={profiles}
        rowKey={(p) => p.id}
        mobile={(p) => ({
          title: (
            <>
              {p.fullName}
            </>
          ),
          subtitle: [designations[p.id], `+91 ${p.mobile}`, p.email].filter(Boolean).join(" · "),
          meta: <Chip tone={p.role === "owner" ? "accent" : "neutral"}>{roleNames[p.role]}</Chip>,
        })}
        columns={[
          {
            key: "name",
            header: "Name",
            cell: (p) => (
              <>
                {p.fullName}
              </>
            ),
          },
          { key: "designation", header: "Designation", cell: (p) => designations[p.id] ?? "–", className: "text-ink-secondary" },
          { key: "mobile", header: "Mobile", cell: (p) => `+91 ${p.mobile}`, className: "tabular-nums text-ink-secondary" },
          { key: "email", header: "Email", cell: (p) => p.email ?? "–", className: "text-ink-secondary" },
          { key: "role", header: "Role", cell: (p) => <Chip tone={p.role === "owner" ? "accent" : "neutral"}>{roleNames[p.role]}</Chip> },
          { key: "status", header: "", align: "right", cell: (p) => (p.active ? <Chip tone="good">Active</Chip> : <Chip>Inactive</Chip>) },
        ]}
      />
    </div>
  );
}
