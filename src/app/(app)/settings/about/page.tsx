import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getAboutUs, getCurrentUser, getFirm } from "@/lib/data";
import { AboutManager } from "./about-manager";

export const metadata: Metadata = { title: "About us" };

/** Settings › About us: company profile, story, service coverage and highlights shown in Settings and the Customer App. */
export default function AboutSettingsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader
        back={<BackLink href="/settings">Settings</BackLink>}
        title="About us"
        subtitle="Business story, service area, support hours, and highlights shown across the app and Customer App."
      />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <AboutContent />
      </Suspense>
    </div>
  );
}

async function AboutContent() {
  const [content, firm, me] = await Promise.all([getAboutUs(), getFirm(), getCurrentUser()]);
  const canEdit = me.role === "owner" || me.role === "office";
  return (
    <AboutManager
      initial={content}
      firm={{ name: firm.name, address: firm.address, phone: firm.phone, gstin: firm.gstin }}
      canEdit={canEdit}
    />
  );
}
