import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TargetBar } from "@/components/people/target-bar";
import { ListSkeleton, SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { Today } from "@/components/ui/today";
import { getCurrentUser, getTargets } from "@/lib/data";
import { formatINR, formatNumber } from "@/lib/format";
import { OwnerPage } from "@/components/auth/owner-only";
import { EditTarget } from "./edit-target";

export const metadata: Metadata = { title: "Targets" };

function TargetsPageContent() {
  return (
    <>
      <PageHeader
        title={<>Targets · <Today as="month" fallback="this month" /></>}
        subtitle="Sales and collections for each staff member's parties. The thin line marks how much of the month has gone."
      />
      <Suspense fallback={<ListSkeleton />}>
        <Targets />
      </Suspense>
    </>
  );
}

async function Targets() {
  const [targets, user] = await Promise.all([getTargets(), getCurrentUser()]);
  const canSet = user.role === "owner" || user.role === "office";
  const sum = (key: "sales" | "salesActual" | "collections" | "collectionsActual") => targets.reduce((s, t) => s + t[key], 0);
  // No targets set means nothing to compare against, so show a dash rather than a made-up percentage.
  const share = (actual: number, target: number) => (target > 0 ? `${Math.round((actual / target) * 100)}%` : "–");

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="Sales vs target" value={share(sum("salesActual"), sum("sales"))} hint={`${formatINR(sum("salesActual"))} of ${formatINR(sum("sales"))}`} />
        <StatCard label="Collections vs target" value={share(sum("collectionsActual"), sum("collections"))} hint={`${formatINR(sum("collectionsActual"))} of ${formatINR(sum("collections"))}`} />
        <StatCard label="Month gone" value={`${Math.round((targets[0]?.monthElapsed ?? 0) * 100)}%`} />
      </StatRow>

      {targets.length === 0 ? (
        <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No field staff with parties assigned yet.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {targets.map((t) => (
            <SectionCard
              key={t.profileId}
              title={
                <Link href={`/people/${t.profileId}`} className="hover:text-link">
                  {t.name}
                </Link>
              }
              action={
                <span className="flex items-center gap-1.5">
                  <span className="text-[13px] text-ink-secondary">{formatNumber(t.bagsActual)} bags sold</span>
                  {canSet && <EditTarget profileId={t.profileId} sales={t.sales} collections={t.collections} />}
                </span>
              }
            >
              <div className="space-y-4">
                <TargetBar label="Sales" actual={t.salesActual} target={t.sales} elapsed={t.monthElapsed} />
                <TargetBar label="Collections" actual={t.collectionsActual} target={t.collections} elapsed={t.monthElapsed} />
              </div>
            </SectionCard>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TargetsPage() {
  return (
    <OwnerPage what="people records">
      <TargetsPageContent />
    </OwnerPage>
  );
}
