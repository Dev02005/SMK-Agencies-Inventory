"use client";

import { Camera, CircleCheck, LoaderCircle, MapPin, TriangleAlert, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { filledLines, ItemLines, newLine, toNumber, type ItemLine } from "@/components/forms/item-lines";
import type { Product } from "@/lib/data/types";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { typedMobile } from "@/lib/mobile";
import type { PartyType } from "@/lib/party-kinds";
import { createLeadAction } from "../actions";
import { confirmRemove } from "@/lib/confirm";

const MAX_SIDE = 1024;

/** Shrinks a picture to a JPEG data URL small enough to save, keeping its shape (no cropping). */
async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}

type Fix = { lat: number; lng: number } | null;

export function LeadForm({ kinds, categories = [], products = [] }: { kinds: PartyType[]; categories?: { value: string; label: string }[]; products?: Product[] }) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [mobile, setMobile] = useState("");
  const [kind, setKind] = useState(kinds[0]?.value ?? "");
  const [notes, setNotes] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const toggleInterest = (v: string) => setInterests((all) => (all.includes(v) ? all.filter((x) => x !== v) : [...all, v]));
  // The items they want, like a sale's lines (no rate): optional, only lines with a quantity are kept.
  const [lines, setLines] = useState<ItemLine[]>(() => (products[0] ? [newLine(1, products[0])] : []));
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [fix, setFix] = useState<Fix>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const mobileError = mobile && !/^\d{10}$/.test(mobile) ? "Enter a 10-digit mobile number." : null;
  const missing = !name.trim() ? "Enter the lead's name." : mobileError ? mobileError : !fix ? "Punch your location before saving." : null;

  function punchLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError("This phone or browser can't share its location.");
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFix({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocationError("Couldn't get your location. Check that it's allowed for this app and try again.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function pickPhoto(file: File | undefined) {
    if (!file || photoBusy) return;
    if (!file.type.startsWith("image/")) {
      toast("Choose a photo (JPG or PNG).");
      return;
    }
    setPhotoBusy(true);
    shrinkPhoto(file)
      .then(setPhoto)
      .catch(() => toast("Couldn't read that photo. Try another one.", "error"))
      .finally(() => setPhotoBusy(false));
  }

  async function save() {
    if (missing || saving || !fix) return;
    setSaving(true);
    const items = filledLines(lines).map((l) => ({ productId: l.productId, qty: toNumber(l.qty) }));
    const result = await createLeadAction({ name, place, mobile, kind, notes, interests, items, photo: photo ?? undefined, lat: fix.lat, lng: fix.lng });
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast("Lead saved");
    router.push("/leads");
    router.refresh();
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <section className="surface space-y-4 p-5">
        <Field label="Name" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} className={inputClass} placeholder="Shop or person's name" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Place" htmlFor={`${id}-place`}>
            <input id={`${id}-place`} className={inputClass} placeholder="Village or town" value={place} onChange={(e) => setPlace(e.target.value)} />
          </Field>
          <Field label="Mobile number" htmlFor={`${id}-mobile`} error={mobileError}>
            <AffixInput
              id={`${id}-mobile`}
              prefix="+91"
              inputMode="numeric"
              maxLength={12}
              className="pl-14"
              value={mobile}
              onChange={(e) => setMobile(typedMobile(e.target.value))}
            />
          </Field>
        </div>
        {kinds.length > 0 && (
          <Field label="Looks like" htmlFor={`${id}-kind`} hint="What kind of party this might become; the owner can change it when converting">
            <Select id={`${id}-kind`} label="Looks like" value={kind} onChange={setKind} options={kinds} />
          </Field>
        )}
        {categories.length > 0 && (
          <div>
            <p className="text-[14px] font-medium text-ink">Interested in</p>
            <p className="text-[13px] text-ink-secondary">Tap every item they want; tap again to take it off.</p>
            <div role="group" aria-label="Interested in" className="mt-2 flex flex-wrap gap-2">
              {categories.map((c) => {
                const on = interests.includes(c.value);
                return (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleInterest(c.value)}
                    className={cn(
                      "h-10 cursor-pointer rounded-full border px-4 text-[14px] font-medium transition-colors",
                      on ? "border-accent bg-accent text-white" : "border-divider bg-card text-ink hover:border-ink-tertiary",
                    )}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {products.length > 0 && (
          <div>
            <p className="text-[14px] font-medium text-ink">Items they want</p>
            <p className="mb-2 text-[13px] text-ink-secondary">Optional: the brand, type and how much, like on a sale.</p>
            <ItemLines lines={lines} onChange={setLines} products={products} withRate={false} />
          </div>
        )}
        <Field label="Notes" htmlFor={`${id}-notes`}>
          <textarea id={`${id}-notes`} rows={3} className={cn(inputClass, "h-auto py-3")} placeholder="What they want, when to follow up…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </section>

      <section className="surface space-y-3 p-5">
        <p className="text-[14px] font-medium text-ink">Photo (optional)</p>
        {photo ? (
          <div className="relative w-fit">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, not an optimizable remote image */}
            <img src={photo} alt="Lead" className="h-32 w-auto rounded-xl border border-hairline object-cover" />
            <button
              type="button"
              onClick={() => confirmRemove("the photo") && setPhoto(null)}
              aria-label="Remove photo"
              className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full border-2 border-card bg-ink text-white shadow-card"
            >
              <X size={14} strokeWidth={2} />
            </button>
          </div>
        ) : (
          <label
            htmlFor={`${id}-photo`}
            className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-divider px-4 py-3 text-[15px] text-ink-secondary hover:bg-card-subtle"
          >
            <Camera size={20} strokeWidth={1.75} className="text-accent" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{photoBusy ? "Reading photo…" : "Add a photo of the shop or person"}</span>
          </label>
        )}
        <input
          ref={fileRef}
          id={`${id}-photo`}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => {
            pickPhoto(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </section>

      <section className="surface space-y-3 p-5">
        <p className="text-[14px] font-medium text-ink">Location</p>
        <p className="text-[13px] text-ink-secondary">Punch your location while you&rsquo;re there; it&rsquo;s saved with the lead and required to save it.</p>
        {fix ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-good-soft px-3.5 py-2.5">
            <span className="flex items-center gap-2 text-[14px] text-good">
              <CircleCheck size={18} strokeWidth={1.75} aria-hidden />
              Location caught
            </span>
            <Button type="button" variant="plain" size="sm" onClick={punchLocation} disabled={locating}>
              Punch again
            </Button>
          </div>
        ) : (
          <Button type="button" variant="secondary" onClick={punchLocation} disabled={locating} className="gap-2">
            {locating ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <MapPin size={16} strokeWidth={1.9} aria-hidden />}
            {locating ? "Finding your location…" : "Punch location"}
          </Button>
        )}
        {locationError && (
          <p className="flex items-start gap-1.5 text-[13px] text-danger">
            <TriangleAlert size={15} strokeWidth={1.9} className="mt-0.5 shrink-0" aria-hidden />
            {locationError}
          </p>
        )}
      </section>

      <SubmitBar label={saving ? "Saving…" : "Save lead"} disabled={Boolean(missing) || saving} hint={missing} onSubmit={save} />
    </form>
  );
}
