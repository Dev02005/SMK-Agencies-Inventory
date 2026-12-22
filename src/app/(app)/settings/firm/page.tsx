import type { Metadata } from "next";
import { SettingsBack } from "@/components/ui/page-settings";
import { Suspense } from "react";
import { ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBankAccounts, getFirms } from "@/lib/data";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { removeFirm } from "./actions";
import { AddFirm } from "./add-firm";
import { FirmForm } from "./firm-form";

export const metadata: Metadata = { title: "Firm details" };

/**
 * Each firm with its own name, GSTIN and address. The primary firm is the one sales are billed from; purchases ask
 * which firm they are for. Saved on the computer running the app (local-data/firms.json) until Supabase is connected.
 */
export default function FirmSettingsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader
        back={<SettingsBack href="/settings" label="Settings" />}
        title="Firm details"
        subtitle="Printed on bills, quotations and statements. Sales are billed from the primary firm; purchases can be in any firm."
      />
      {/* The bank accounts are read at request time, so the firms stream in. */}
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Firms />
      </Suspense>
    </div>
  );
}

async function Firms() {
  const [firms, accounts] = await Promise.all([getFirms(), getBankAccounts("business")]);
  // Each firm picks its quotation bank from its own accounts (all of them while none is marked with a firm).
  const banksFor = (firmId: string) => {
    const own = accounts.filter((a) => a.firmId === firmId);
    return (own.length > 0 ? own : accounts).map((a) => ({ id: a.id, label: a.name || a.bank, hint: [a.bank, a.accountNo && `A/c ${a.accountNo}`, a.ifsc && `IFSC ${a.ifsc}`].filter(Boolean).join(" · ") }));
  };
  return (
    <div className="space-y-4">
      {firms.map((firm, i) => (
        <SectionCard
          key={firm.id}
          title={
            <span className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-accent text-[13px] font-semibold text-white">{i + 1}</span>
              Firm {i + 1}
            </span>
          }
        >
          {/* Keyed by the saved values, so the form starts afresh after a save (e.g. when the primary firm changes). */}
          <FirmForm key={[firm.name, firm.gstin, firm.phone, firm.address, firm.primary, firm.quoteBankId ?? "", firm.logoVersion ?? ""].join("|")} firm={firm} banks={banksFor(firm.id)} />
          {!firm.primary && firms.length > 1 && <ConfirmDelete what={firm.name} onDelete={removeFirm.bind(null, firm.id)} className="mt-4" />}
        </SectionCard>
      ))}
      <AddFirm next={firms.length + 1} />
    </div>
  );
}
