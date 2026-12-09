"use client";

import { RotateCcw, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_APP_NAME,
  DEFAULT_CUSTOMER_ACCESS,
  DEFAULT_CUSTOMER_PUBLIC,
  DEFAULT_EMPLOYEE_ACCESS,
  DEFAULT_EMPLOYEE_PUBLIC,
  DEFAULT_SHORT_NAME,
  DEFAULT_TAGLINE,
  type AppNameSaved,
  type PublicCardCopy,
} from "@/lib/app-name-defaults";
import { saveAppName } from "./actions";

type Tab = "employee" | "customer";

type Props = {
  saved: AppNameSaved;
  ownerName: string;
  autoDealerLine: string;
  autoCard0Text: string;
};

const initialEmp = (saved: AppNameSaved["employee"]): AppNameSaved["employee"] => ({
  headline: saved.headline || DEFAULT_EMPLOYEE_PUBLIC.headline,
  subtitle: saved.subtitle,
  cards: [
    { title: saved.cards[0].title || DEFAULT_EMPLOYEE_PUBLIC.cards[0].title, text: saved.cards[0].text },
    { title: saved.cards[1].title || DEFAULT_EMPLOYEE_PUBLIC.cards[1].title, text: saved.cards[1].text || DEFAULT_EMPLOYEE_PUBLIC.cards[1].text },
    { title: saved.cards[2].title || DEFAULT_EMPLOYEE_PUBLIC.cards[2].title, text: saved.cards[2].text || DEFAULT_EMPLOYEE_PUBLIC.cards[2].text },
  ],
  access: saved.access,
});

const initialCust = (saved: AppNameSaved["customer"]): AppNameSaved["customer"] => ({
  headline: saved.headline || DEFAULT_CUSTOMER_PUBLIC.headline,
  subtitle: saved.subtitle || DEFAULT_CUSTOMER_PUBLIC.subtitle,
  cards: [
    { title: saved.cards[0].title || DEFAULT_CUSTOMER_PUBLIC.cards[0].title, text: saved.cards[0].text || DEFAULT_CUSTOMER_PUBLIC.cards[0].text },
    { title: saved.cards[1].title || DEFAULT_CUSTOMER_PUBLIC.cards[1].title, text: saved.cards[1].text || DEFAULT_CUSTOMER_PUBLIC.cards[1].text },
    { title: saved.cards[2].title || DEFAULT_CUSTOMER_PUBLIC.cards[2].title, text: saved.cards[2].text || DEFAULT_CUSTOMER_PUBLIC.cards[2].text },
  ],
  access: saved.access,
});

/**
 * Settings › App & sign-in pages:
 * - Employee | Customer tabs at the top
 * - Left showcase panel copy (excluding © 2026 D2W)
 * - Shared Common branding kept aside on the right
 */
export function AppNameForm({ saved, ownerName, autoDealerLine, autoCard0Text }: Props) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("employee");

  // Common fields kept aside
  const [name, setName] = useState(saved.name || DEFAULT_APP_NAME);
  const [shortName, setShortName] = useState(saved.shortName || DEFAULT_SHORT_NAME);
  const [tagline, setTagline] = useState(saved.tagline || DEFAULT_TAGLINE);
  const [proprietor, setProprietor] = useState(saved.proprietor || (ownerName ? `Proprietor: ${ownerName}` : ""));

  // Employee & Customer showcase copy (preserving saved access config)
  const [emp, setEmp] = useState(() => initialEmp(saved.employee));
  const [cust, setCust] = useState(() => initialCust(saved.customer));

  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const shownName = name.trim() || DEFAULT_APP_NAME;
  const shownShort = shortName.trim() || DEFAULT_SHORT_NAME;
  const shownTagline = tagline.trim() || DEFAULT_TAGLINE;
  const shownProprietor = proprietor.trim() || (ownerName ? `Proprietor: ${ownerName}` : "");

  const patchCards = (cards: [PublicCardCopy, PublicCardCopy, PublicCardCopy], index: 0 | 1 | 2, key: keyof PublicCardCopy, value: string) => {
    const next = [...cards] as [PublicCardCopy, PublicCardCopy, PublicCardCopy];
    next[index] = { ...next[index], [key]: value };
    return next;
  };
  const updateEmpCard = (index: 0 | 1 | 2, key: keyof PublicCardCopy, value: string) =>
    setEmp((prev) => ({ ...prev, cards: patchCards(prev.cards, index, key, value) }));
  const updateCustCard = (index: 0 | 1 | 2, key: keyof PublicCardCopy, value: string) =>
    setCust((prev) => ({ ...prev, cards: patchCards(prev.cards, index, key, value) }));

  function resetCurrentTab() {
    if (tab === "employee") {
      setEmp({
        ...DEFAULT_EMPLOYEE_PUBLIC,
        cards: [{ ...DEFAULT_EMPLOYEE_PUBLIC.cards[0] }, { ...DEFAULT_EMPLOYEE_PUBLIC.cards[1] }, { ...DEFAULT_EMPLOYEE_PUBLIC.cards[2] }],
        access: { ...DEFAULT_EMPLOYEE_ACCESS, allowedRoles: [...DEFAULT_EMPLOYEE_ACCESS.allowedRoles], blockedStaffIds: [] },
      });
      toast("Employee page reset to defaults. Save to apply.");
    } else {
      setCust({
        ...DEFAULT_CUSTOMER_PUBLIC,
        cards: [{ ...DEFAULT_CUSTOMER_PUBLIC.cards[0] }, { ...DEFAULT_CUSTOMER_PUBLIC.cards[1] }, { ...DEFAULT_CUSTOMER_PUBLIC.cards[2] }],
        access: { ...DEFAULT_CUSTOMER_ACCESS, blockedKinds: [], blockedPartyIds: [] },
      });
      toast("Customer page reset to defaults. Save to apply.");
    }
  }

  function handleSave() {
    setProblem(null);
    startTransition(async () => {
      const result = await saveAppName({
        name,
        shortName,
        tagline,
        proprietor,
        employee: emp,
        customer: cust,
      });
      if (!result.ok) {
        setProblem(result.problem);
        return;
      }
      toast("Settings saved");
      router.refresh();
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        handleSave();
      }}
    >
      {/* Top switcher: Employee vs Customer */}
      <div data-no-guard className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<Tab>
          label="Public page"
          value={tab}
          onChange={setTab}
          className="w-full sm:w-72"
          options={[
            { value: "employee", label: "Employee" },
            { value: "customer", label: "Customer" },
          ]}
        />
        <button type="button" onClick={resetCurrentTab} className="inline-flex items-center gap-1 text-[13px] text-ink-secondary hover:text-ink hover:underline">
          <RotateCcw size={13} aria-hidden />
          Reset defaults
        </button>
      </div>

      {/* Main layout: active Employee/Customer panels (left 2 cols) + Common fields kept aside (right 1 col) */}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {tab === "employee" ? (
            <>
              <SectionCard title="Employee showcase panel" action={<span className="text-[12px] text-ink-tertiary">/login · left panel</span>}>
                <div className="space-y-4">
                  <Field
                    label="Headline"
                    htmlFor={`${id}-emp-headline`}
                    hint="Wrap words in *stars* for italic highlight (e.g. Every shipment, *flawlessly* managed.)."
                  >
                    <input
                      id={`${id}-emp-headline`}
                      className={inputClass}
                      value={emp.headline}
                      onChange={(e) => setEmp({ ...emp, headline: e.target.value })}
                      maxLength={120}
                      placeholder={DEFAULT_EMPLOYEE_PUBLIC.headline}
                    />
                  </Field>
                  <Field
                    label="Subtitle / dealer line"
                    htmlFor={`${id}-emp-sub`}
                    hint="Leave blank to list your active brands, own godown places and firm phone automatically."
                  >
                    <textarea
                      id={`${id}-emp-sub`}
                      rows={2}
                      className={`${inputClass} h-auto py-2.5`}
                      value={emp.subtitle}
                      onChange={(e) => setEmp({ ...emp, subtitle: e.target.value })}
                      maxLength={220}
                      placeholder={autoDealerLine || "Dealer brands, godown locations and contact number"}
                    />
                  </Field>

                  <div className="space-y-3 pt-1">
                    <p className="text-[13px] font-semibold text-ink-secondary">Highlight cards (3)</p>
                    {([0, 1, 2] as const).map((i) => (
                      <div key={i} className="grid gap-3 rounded-xl border border-hairline bg-card-subtle/60 p-3 sm:grid-cols-5">
                        <Field label={`Card ${i + 1} title`} htmlFor={`${id}-emp-c${i}-t`} className="sm:col-span-2">
                          <input
                            id={`${id}-emp-c${i}-t`}
                            className={inputClass}
                            value={emp.cards[i].title}
                            onChange={(e) => updateEmpCard(i, "title", e.target.value)}
                            maxLength={60}
                            placeholder={DEFAULT_EMPLOYEE_PUBLIC.cards[i].title}
                          />
                        </Field>
                        <Field label="Description" htmlFor={`${id}-emp-c${i}-d`} className="sm:col-span-3">
                          <input
                            id={`${id}-emp-c${i}-d`}
                            className={inputClass}
                            value={emp.cards[i].text}
                            onChange={(e) => updateEmpCard(i, "text", e.target.value)}
                            maxLength={160}
                            placeholder={i === 0 ? autoCard0Text : DEFAULT_EMPLOYEE_PUBLIC.cards[i].text}
                          />
                        </Field>
                      </div>
                    ))}
                  </div>
                </div>
              </SectionCard>
          ) : (
              <SectionCard title="Customer showcase panel" action={<span className="text-[12px] text-ink-tertiary">/portal/login · left panel</span>}>
                <div className="space-y-4">
                  <Field
                    label="Headline"
                    htmlFor={`${id}-cust-headline`}
                    hint="Wrap words in *stars* for italic highlight (e.g. Your account, *always* in reach.)."
                  >
                    <input
                      id={`${id}-cust-headline`}
                      className={inputClass}
                      value={cust.headline}
                      onChange={(e) => setCust({ ...cust, headline: e.target.value })}
                      maxLength={120}
                      placeholder={DEFAULT_CUSTOMER_PUBLIC.headline}
                    />
                  </Field>
                  <Field label="Subtitle" htmlFor={`${id}-cust-sub`}>
                    <textarea
                      id={`${id}-cust-sub`}
                      rows={2}
                      className={`${inputClass} h-auto py-2.5`}
                      value={cust.subtitle}
                      onChange={(e) => setCust({ ...cust, subtitle: e.target.value })}
                      maxLength={220}
                      placeholder={DEFAULT_CUSTOMER_PUBLIC.subtitle}
                    />
                  </Field>

                  <div className="space-y-3 pt-1">
                    <p className="text-[13px] font-semibold text-ink-secondary">Highlight cards (3)</p>
                    {([0, 1, 2] as const).map((i) => (
                      <div key={i} className="grid gap-3 rounded-xl border border-hairline bg-card-subtle/60 p-3 sm:grid-cols-5">
                        <Field label={`Card ${i + 1} title`} htmlFor={`${id}-cust-c${i}-t`} className="sm:col-span-2">
                          <input
                            id={`${id}-cust-c${i}-t`}
                            className={inputClass}
                            value={cust.cards[i].title}
                            onChange={(e) => updateCustCard(i, "title", e.target.value)}
                            maxLength={60}
                            placeholder={DEFAULT_CUSTOMER_PUBLIC.cards[i].title}
                          />
                        </Field>
                        <Field label="Description" htmlFor={`${id}-cust-c${i}-d`} className="sm:col-span-3">
                          <input
                            id={`${id}-cust-c${i}-d`}
                            className={inputClass}
                            value={cust.cards[i].text}
                            onChange={(e) => updateCustCard(i, "text", e.target.value)}
                            maxLength={160}
                            placeholder={DEFAULT_CUSTOMER_PUBLIC.cards[i].text}
                          />
                        </Field>
                      </div>
                    ))}
                  </div>
                </div>
              </SectionCard>
          )}
        </div>

        {/* Common fields kept aside */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <SectionCard title="Common" icon={Users} iconTone="accent" action={<span className="text-[12px] text-ink-tertiary">Both pages</span>}>
            <div className="space-y-4">
              <Field label="App name" htmlFor={`${id}-name`} hint="Changing Firm details does not change this.">
                <input
                  id={`${id}-name`}
                  className={inputClass}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  placeholder={DEFAULT_APP_NAME}
                  required
                />
              </Field>
              <Field label="Short name" htmlFor={`${id}-short`} hint="After browser tab titles and under the app icon (up to 12 letters).">
                <input
                  id={`${id}-short`}
                  className={inputClass}
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  maxLength={12}
                  placeholder={DEFAULT_SHORT_NAME}
                />
              </Field>
              <Field label="Tagline" htmlFor={`${id}-tagline`} hint="Shown under the app name on both Employee and Customer sign-in pages.">
                <input
                  id={`${id}-tagline`}
                  className={inputClass}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  maxLength={100}
                  placeholder={DEFAULT_TAGLINE}
                />
              </Field>
              <Field label="Proprietor line" htmlFor={`${id}-prop`} hint="Leave blank to use the owner name from Users.">
                <input
                  id={`${id}-prop`}
                  className={inputClass}
                  value={proprietor}
                  onChange={(e) => setProprietor(e.target.value)}
                  maxLength={80}
                  placeholder={ownerName ? `Proprietor: ${ownerName}` : "Proprietor name"}
                />
              </Field>

              <div className="space-y-1 rounded-xl bg-card-subtle px-3.5 py-3 text-[12.5px] text-ink-secondary">
                <p>
                  Tab: <span className="font-medium text-ink">Sales · {shownShort}</span>
                </p>
                <p className="truncate">
                  Header: <span className="font-medium text-ink">{shownName}</span>
                </p>
                <p className="truncate">
                  Tagline: <span className="text-ink">{shownTagline}</span>
                </p>
                {shownProprietor && (
                  <p className="truncate">
                    Line: <span className="text-ink">{shownProprietor}</span>
                  </p>
                )}
                <p className="pt-1 text-[11.5px] text-ink-tertiary">Copyright stays fixed: © 2026 D2W</p>
              </div>

              {problem && (
                <p role="alert" className="text-[13px] text-danger">
                  {problem}
                </p>
              )}

              <Button type="submit" disabled={pending} className="w-full">
                {pending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </SectionCard>
        </aside>
      </div>
    </form>
  );
}
