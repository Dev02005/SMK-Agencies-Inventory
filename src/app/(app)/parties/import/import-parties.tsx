"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { usePartyTypes } from "@/components/party-types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { inputClass } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/filters";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { areaIn, planImport, regionFromFileName, rowsFromSheet, type ExistingParty, type ImportRow, type ImportStatus } from "@/lib/party-import";
import { readSheet } from "@/lib/sheet-read";
import { createRegion, importParties } from "../actions";

const statusInfo: Record<ImportStatus, { label: string; tone: ChipTone }> = {
  add: { label: "New", tone: "accent" },
  merge: { label: "Repeat", tone: "neutral" },
  exists: { label: "Already saved", tone: "good" },
  skip: { label: "Skipped", tone: "neutral" },
};

type Show = "add" | "merge" | "exists" | "all";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const cellClass = cn(inputClass, "h-10 rounded-lg px-3 text-[15px]");

/**
 * Parties › Import from Excel: pick one or more sheets, check every row (new, a repeat of an earlier row, or already
 * saved), change names, places and party types, then import the ticked rows in one save. Nothing is saved before
 * Import is tapped.
 */
export function ImportParties({ existing, regions }: { existing: ExistingParty[]; regions: { name: string; areas: string[] }[] }) {
  const types = usePartyTypes();
  const typeOptions = types.map((t) => ({ value: t.value, label: t.label }));
  const router = useRouter();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fallbackKind, setFallbackKind] = useState(types.find((t) => t.value === "sub_dealer")?.value ?? types[0]?.value ?? "customer");
  // Rows from a file whose name doesn't name a saved region go to this one ("" = no region).
  const [fallbackRegion, setFallbackRegion] = useState("");
  const regionOptions = [{ value: "", label: "No region" }, ...regions.map((r) => ({ value: r.name, label: r.name }))];
  const addRegion = (typed: string, then: (name: string) => void) => {
    if (!typed.trim()) return;
    createRegion(typed).then((result) => {
      if (!result.ok) return toast(result.problem, "error");
      toast(result.added ? `${result.name} added to regions` : `${result.name} is already a region`);
      then(result.name);
      router.refresh();
    });
  };
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [show, setShow] = useState<Show>("add");
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState<{ added: number; skipped: string[] } | null>(null);

  async function readFiles(list: FileList | null) {
    if (!list?.length) return;
    setReading(true);
    setProblem("");
    setDone(null);
    try {
      const all: Omit<ImportRow, "status">[] = [];
      for (const file of [...list]) {
        const region = regionFromFileName(file.name, regions) || fallbackRegion;
        all.push(...rowsFromSheet(file.name, await readSheet(file), types, fallbackKind, region).map((r) => ({ ...r, place: areaIn(r.place, region, regions) })));
      }
      if (all.length === 0) throw new Error("No rows with a name were found in these files.");
      const planned = planImport(all, existing);
      setRows(planned);
      setFiles([...list].map((f) => f.name));
      setPicked(new Set(planned.filter((r) => r.status === "add").map((r) => r.key)));
      setShow("add");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Couldn't read this file.");
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const change = (key: string, patch: Partial<ImportRow>) => setRows((rs) => rs && rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const toggle = (key: string, on: boolean) =>
    setPicked((p) => {
      const next = new Set(p);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const counts = useMemo(() => {
    const c = { add: 0, merge: 0, exists: 0, all: rows?.length ?? 0 };
    for (const r of rows ?? []) if (r.status !== "skip") c[r.status]++;
    return c;
  }, [rows]);
  const chosen = (rows ?? []).filter((r) => picked.has(r.key));

  // Names must differ from each other and from saved parties; numbers too.
  const clashes = useMemo(() => {
    const saved = new Set(existing.map((p) => norm(p.name)));
    const seen = new Map<string, number>();
    for (const r of chosen) seen.set(norm(r.name), (seen.get(norm(r.name)) ?? 0) + 1);
    return new Set(chosen.filter((r) => r.name.trim().length < 2 || saved.has(norm(r.name)) || (seen.get(norm(r.name)) ?? 0) > 1).map((r) => r.key));
  }, [chosen, existing]);

  const listed = (rows ?? []).filter((r) => show === "all" || r.status === show);

  async function save() {
    if (!chosen.length || clashes.size) return;
    setSaving(true);
    setProblem("");
    const result = await importParties(chosen.map((r) => ({ name: r.name.trim(), place: r.place.trim(), mobile: r.mobile, kind: r.kind, region: r.region })));
    setSaving(false);
    if (!result.ok) {
      setProblem(result.problem);
      return;
    }
    setDone({ added: result.added, skipped: result.skipped });
    setRows(null);
    setFiles([]);
    setPicked(new Set());
    toast(`${result.added} ${result.added === 1 ? "party" : "parties"} imported`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <section className="surface space-y-4 p-5 md:p-6">
        <div className="flex items-start gap-3">
          <FileSpreadsheet size={22} className="mt-0.5 shrink-0 text-accent" aria-hidden />
          <div className="text-[15px] text-ink-secondary">
            <p>
              Choose one or more Excel (.xlsx) or CSV files. Each needs a heading row with a <b className="font-medium text-ink">Name</b> column; Village or
              Area, Phone or Mobile, and Type columns are picked up when there. A file named after a region (like &quot;SKA GARA…&quot; for Gara) goes into that
              region, and its villages become the region&apos;s areas.
            </p>
            <p className="mt-1">Nothing is saved until you tap Import.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-[240px]">
            <p className="mb-1.5 text-[13px] text-ink-secondary">Type for rows with no type</p>
            <Select value={fallbackKind} onChange={setFallbackKind} options={typeOptions} label="Type for rows with no type" size="sm" />
          </div>
          <div className="w-full sm:w-[240px]">
            <p className="mb-1.5 text-[13px] text-ink-secondary">Region, when the file name has none</p>
            <Select
              value={fallbackRegion}
              onChange={setFallbackRegion}
              options={regionOptions}
              label="Region, when the file name has none"
              size="sm"
              searchable
              action={{ label: "Add region", onPick: (typed) => addRegion(typed, setFallbackRegion) }}
            />
          </div>
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            multiple
            className="sr-only"
            aria-label="Choose Excel or CSV files"
            onChange={(e) => readFiles(e.target.files)}
          />
          <Button icon={Upload} loading={reading} onClick={() => fileInput.current?.click()}>
            {rows ? "Choose other files" : "Choose files"}
          </Button>
        </div>
        {files.length > 0 && <p className="text-[13px] text-ink-secondary">Read: {files.join(", ")}</p>}
        {problem && <p className="text-[14px] text-danger">{problem}</p>}
        {done && (
          <div className="rounded-xl bg-good-soft/50 px-4 py-3 text-[15px] text-ink">
            {done.added} {done.added === 1 ? "party" : "parties"} imported.{" "}
            {done.skipped.length > 0 && <span className="text-ink-secondary">Left out because the name or number was already saved: {done.skipped.join(", ")}. </span>}
            <Link href="/parties" className="font-medium text-accent">
              Open Parties
            </Link>
          </div>
        )}
      </section>

      {rows && (
        <section className="surface space-y-4 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterChips<Show>
              label="Rows to show"
              value={show}
              onChange={setShow}
              options={[
                { value: "add", label: "New", count: counts.add },
                { value: "merge", label: "Repeats", count: counts.merge },
                { value: "exists", label: "Already saved", count: counts.exists },
                { value: "all", label: "All", count: counts.all },
              ]}
            />
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <span className="shrink-0 text-[13px] text-ink-secondary">Set region of ticked rows</span>
              <Select
                value=""
                placeholder="Choose…"
                onChange={(region) => setRows((rs) => rs && rs.map((r) => (picked.has(r.key) ? { ...r, region, place: areaIn(r.place, region, regions) } : r)))}
                options={regionOptions}
                label="Set region of ticked rows"
                size="sm"
                className="min-w-[160px]"
              />
              <span className="shrink-0 text-[13px] text-ink-secondary">Set type of ticked rows</span>
              <Select
                value=""
                placeholder="Choose…"
                onChange={(kind) => setRows((rs) => rs && rs.map((r) => (picked.has(r.key) ? { ...r, kind } : r)))}
                options={typeOptions}
                label="Set type of ticked rows"
                size="sm"
                className="min-w-[160px]"
              />
            </div>
          </div>

          <div className="hidden grid-cols-[28px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_110px_150px_minmax(0,1.1fr)] gap-3 px-1 text-[12px] font-medium text-ink-secondary md:grid">
            <span />
            <span>Name</span>
            <span>Region</span>
            <span>Area</span>
            <span>Mobile</span>
            <span>Type</span>
            <span>Status</span>
          </div>
          <ul className="divide-y divide-hairline">
            {listed.length === 0 && <li className="py-6 text-center text-[14px] text-ink-tertiary">No rows here.</li>}
            {listed.map((r) => {
              const on = picked.has(r.key);
              const bad = on && clashes.has(r.key);
              return (
                <li
                  key={r.key}
                  className={cn(
                    "grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[28px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_110px_150px_minmax(0,1.1fr)]",
                    !on && "opacity-70",
                  )}
                >
                  <Checkbox checked={on} onChange={(e) => toggle(r.key, e.target.checked)} aria-label={`Import ${r.name}`} />
                  <div className="min-w-0">
                    <input
                      className={cn(cellClass, bad && "border-danger")}
                      value={r.name}
                      maxLength={80}
                      onChange={(e) => change(r.key, { name: e.target.value })}
                      aria-label="Name"
                    />
                    {bad && <p className="mt-1 text-[12px] text-danger">Another party has this name. Change it or untick the row.</p>}
                  </div>
                  <Select
                    value={r.region}
                    onChange={(region) => change(r.key, { region, place: areaIn(r.place, region, regions) })}
                    options={regionOptions}
                    label={`Region of ${r.name}`}
                    size="sm"
                    className="col-start-2 md:col-start-auto"
                  />
                  <input
                    className={cn(cellClass, "col-start-2 md:col-start-auto")}
                    value={r.place}
                    maxLength={60}
                    placeholder="Area"
                    onChange={(e) => change(r.key, { place: e.target.value })}
                    aria-label="Area"
                  />
                  <span className="col-start-2 text-[14px] text-ink tabular-nums md:col-start-auto">{r.mobile || <span className="text-ink-tertiary">No number</span>}</span>
                  <Select
                    value={r.kind}
                    onChange={(kind) => change(r.key, { kind })}
                    options={typeOptions}
                    label={`Type of ${r.name}`}
                    size="sm"
                    className="col-start-2 md:col-start-auto"
                  />
                  <div className="col-start-2 min-w-0 md:col-start-auto">
                    <Chip tone={statusInfo[r.status].tone}>{statusInfo[r.status].label}</Chip>
                    <p className="mt-1 text-[12px] leading-[16px] text-ink-secondary">{r.source}</p>
                    {r.note && <p className="text-[12px] leading-[16px] text-ink-secondary">{r.note}</p>}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card/95 p-3 ring-1 ring-hairline backdrop-blur">
            <p className="text-[14px] text-ink-secondary">
              {chosen.length} ticked. Each gets no credit limit; set limits later on the party.
              {clashes.size > 0 && <span className="text-danger"> {clashes.size} with a name already in use.</span>}
            </p>
            <Button loading={saving} disabled={!chosen.length || clashes.size > 0} onClick={save}>
              Import {chosen.length} {chosen.length === 1 ? "party" : "parties"}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
