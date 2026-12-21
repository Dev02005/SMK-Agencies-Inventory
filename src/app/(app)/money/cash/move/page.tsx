import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getCashMoveOptions } from "@/lib/data";
import { CashMoveForm } from "./cash-move-form";

export const metadata: Metadata = { title: "Give or take back cash" };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** Money › Cash & expenses › Give or take back cash (?from= and ?to= start it, e.g. from a person's cash book). */
export default function CashMovePage({ searchParams }: PageProps<"/money/cash/move">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/money/cash/move">["searchParams"] }) {
  const [params, options] = await Promise.all([searchParams, getCashMoveOptions()]);
  const from = one(params.from);
  const to = one(params.to);
  // Back to the person it was opened for, or to the list.
  const person = [from, to].find((h) => h && h !== "office" && h !== "admin" && !h.startsWith("bank:"));
  const backHref = person ? `/money/cash/${person}` : "/money/cash";
  return (
    <>
      <PageHeader
        back={<BackLink href={backHref}>Cash & expenses</BackLink>}
        title={options.canRecordAny ? "Give or take back cash" : "Hand over cash"}
        subtitle={options.canRecordAny ? "Every rupee moved between people is written down, so each person's cash tallies." : "Give the cash you hold to the office or to someone else."}
      />
      <CashMoveForm options={options} startFrom={from} startTo={to} backHref={backHref} />
    </>
  );
}
