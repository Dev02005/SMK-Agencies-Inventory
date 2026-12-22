import type { Metadata } from "next";
import { SettingsBack } from "@/components/ui/page-settings";
import { OwnerPage } from "@/components/auth/owner-only";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { ExportMenu } from "@/components/ui/export-menu";
import { PageHeader } from "@/components/ui/page-header";
import { getDesignations, getGodowns, getProfiles } from "@/lib/data";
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
  const [profiles, designations, godowns] = await Promise.all([getProfiles(), getDesignations(), getGodowns()]);
  return (
    <div className="animate-fade-up mx-auto max-w-[760px] space-y-4">
      <PageHeader
        back={<SettingsBack href="/people" label="People" />}
        title="Users & roles"
        subtitle="Each person signs in with their mobile number or email; click any user to edit their role, screen access, and activity"
        actions={
          <div className="flex items-center gap-2">
            <ExportMenu title={"Users and roles"} />
            <AddUserButton godowns={godowns.map((g) => ({ id: g.id, name: g.name }))} />
          </div>
        }
      />
      <DataTable
        rows={profiles}
        rowKey={(p) => p.id}
        rowHref={(p) => `/people/${p.id}`}
        mobile={(p) => ({
          title: (
            <>
              {p.fullName}
            </>
          ),
          subtitle: [designations[p.id], `+91 ${p.mobile}`, p.email].filter(Boolean).join(" · "),
          meta: (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {p.accessPaths && <Chip tone="accent">Custom ({p.accessPaths.length})</Chip>}
              <Chip tone={p.role === "owner" ? "accent" : "neutral"}>{roleNames[p.role]}</Chip>
            </div>
          ),
        })}
        columns={[
          {
            key: "name",
            header: "Name",
            cell: (p) => (
              <span className="font-medium text-ink">
                {p.fullName}
              </span>
            ),
          },
          { key: "designation", header: "Designation", cell: (p) => designations[p.id] ?? "–", className: "text-ink-secondary" },
          { key: "mobile", header: "Mobile", cell: (p) => `+91 ${p.mobile}`, className: "tabular-nums text-ink-secondary" },
          { key: "email", header: "Email", cell: (p) => p.email ?? "–", className: "text-ink-secondary" },
          {
            key: "role",
            header: "Role & access",
            cell: (p) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <Chip tone={p.role === "owner" ? "accent" : "neutral"}>{roleNames[p.role]}</Chip>
                {p.accessPaths && <Chip tone="accent">Custom ({p.accessPaths.length})</Chip>}
              </div>
            ),
          },
          { key: "status", header: "", align: "right", cell: (p) => (p.active ? <Chip tone="good">Active</Chip> : <Chip>Inactive</Chip>) },
        ]}
      />
    </div>
  );
}
