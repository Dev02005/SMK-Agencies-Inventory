"use client";

import { useRouter } from "next/navigation";
import { ImagePlus, Trash2 } from "lucide-react";
import { useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import type { Firm } from "@/lib/data/types";
import { firmLogoUrl } from "@/lib/firm-logo";
import { typedMobile } from "@/lib/mobile";
import { saveFirm } from "./actions";

/** Shrinks a logo picture in the browser (longest side 600px); PNG and WebP stay PNG so a see-through logo stays so. */
async function shrinkLogo(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const png = file.type === "image/png" || file.type === "image/webp";
  if (!png) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return png ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.9);
}

/** One firm's details and the Primary firm tick; with no firm it adds a new one. */
export function FirmForm({ firm, banks = [], onDone }: { firm?: Firm; banks?: { id: string; label: string; hint?: string }[]; onDone?: () => void }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(firm?.name ?? "");
  const [gstin, setGstin] = useState(firm?.gstin ?? "");
  const [phone, setPhone] = useState(firm?.phone ?? "");
  const [address, setAddress] = useState(firm?.address ?? "");
  const [primary, setPrimary] = useState(firm?.primary ?? false);
  const [quoteBankId, setQuoteBankId] = useState(firm?.quoteBankId ?? "");
  // The logo: undefined keeps the saved one, a data URL is a new one, null takes it off.
  const [logo, setLogo] = useState<string | null | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);
  const shownLogo = logo === null ? null : (logo ?? (firm?.logoVersion ? firmLogoUrl(firm) : null));
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isPrimary = Boolean(firm?.primary);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setProblem(null);
        startTransition(async () => {
          const result = await saveFirm({ id: firm?.id, name, gstin, phone, address, primary, quoteBankId: quoteBankId || undefined, logo });
          if (!result.ok) {
            setProblem(result.problem);
            return;
          }
          toast(firm ? `${name.trim()} saved` : `${name.trim()} added`);
          onDone?.();
          router.refresh();
        });
      }}
    >
      {/* The firm's own logo, on its bills, quotations and downloads (the primary firm's also on the app's screens). */}
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid h-16 w-40 shrink-0 place-items-center overflow-hidden rounded-xl border border-hairline bg-white p-1.5">
          {shownLogo ? (
            // eslint-disable-next-line @next/next/no-img-element -- a data URL or the firm-logo route, shown as is
            <img src={shownLogo} alt={`${name || "Firm"} logo`} className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-[12px] text-ink-tertiary">No logo</span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label="Choose the firm's logo"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                setLogo(await shrinkLogo(file));
              } catch {
                toast("Couldn't read that picture. Try a PNG or JPG.", "error");
              }
            }}
          />
          <Button type="button" variant="secondary" size="sm" icon={ImagePlus} onClick={() => fileRef.current?.click()}>
            {shownLogo ? "Change logo" : "Upload logo"}
          </Button>
          {shownLogo && (
            <Button type="button" variant="secondary" size="sm" icon={Trash2} onClick={() => setLogo(null)}>
              Remove
            </Button>
          )}
          {logo !== undefined && <span className="text-[12.5px] text-warning">Save details to keep this change</span>}
        </span>
      </div>
      <Field label="Firm name" htmlFor={`${id}-name`}>
        <input id={`${id}-name`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="GSTIN" htmlFor={`${id}-gstin`}>
          <input
            id={`${id}-gstin`}
            className={inputClass}
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            maxLength={15}
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="15 letters and numbers"
          />
        </Field>
        <Field label="Phone" htmlFor={`${id}-phone`}>
          <AffixInput id={`${id}-phone`} prefix="+91" inputMode="numeric" value={phone} onChange={(e) => setPhone(typedMobile(e.target.value))} />
        </Field>
      </div>
      <Field label="Address" htmlFor={`${id}-address`}>
        <input id={`${id}-address`} className={inputClass} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} />
      </Field>
      {banks.length > 0 && (
        <Field label="Bank on quotations" htmlFor={`${id}-bank`} hint="Printed as the bank details on this firm's quotations">
          <Select
            id={`${id}-bank`}
            label="Bank on quotations"
            value={quoteBankId}
            onChange={setQuoteBankId}
            options={[{ value: "", label: "No bank details" }, ...banks.map((b) => ({ value: b.id, label: b.label, hint: b.hint }))]}
          />
        </Field>
      )}
      <label className={`flex items-start gap-3 rounded-xl px-1 py-2 ${isPrimary ? "" : "cursor-pointer hover:bg-card-subtle"}`}>
        <Checkbox className="mt-0.5" checked={primary} disabled={isPrimary} onChange={(e) => setPrimary(e.target.checked)} />
        <span>
          <span className="block text-[15px] text-ink">Primary firm</span>
          <span className="block text-[13px] text-ink-secondary">
            {isPrimary
              ? "Sales are billed from this firm. To change it, tick Primary firm on another firm and save."
              : "Tick to bill sales from this firm instead. Purchases can be made in any firm."}
          </span>
        </span>
      </label>
      {problem && (
        <p role="alert" className="text-[13px] text-danger">
          {problem}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onDone && (
          <Button variant="plain" onClick={onDone}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={pending || !name.trim()}>
          {pending ? "Saving…" : firm ? "Save details" : "Add firm"}
        </Button>
      </div>
    </form>
  );
}
