"use client";

import { Eye, EyeOff, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { Banner } from "@/lib/data";
import { addBannerAction, deleteBannerAction, setBannerShownAction, updateBannerAction } from "./actions";

const MAX_SIDE = 1600;

/** Shrinks a picture to a JPEG data URL small enough to save, keeping its shape. */
async function shrink(file: File): Promise<string> {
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
  return canvas.toDataURL("image/jpeg", 0.82);
}

type Result = { ok: boolean; problem?: string };

/** Add a banner (picture, title, link), then edit, show, hide or delete each one. */
export function BannersManager({ banners }: { banners: Banner[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (work: () => Promise<Result>, message: string, after?: () => void) =>
    start(async () => {
      const result = await work();
      if (!result.ok) {
        toast(result.problem ?? "Couldn't save the change", "error");
        return;
      }
      toast(message);
      after?.();
      router.refresh();
    });

  return (
    <div className="space-y-4">
      <SectionCard title="Add a banner">
        <BannerForm
          submitLabel="Add banner"
          pending={pending}
          onSubmit={(v, reset) => {
            const image = v.image;
            if (image) run(() => addBannerAction({ image, title: v.title, link: v.link }), "Banner added: customers see it on their page now", reset);
          }}
        />
      </SectionCard>

      <SectionCard title={`Banners (${banners.length})`}>
        {banners.length === 0 ? (
          <p className="py-2 text-[14px] text-ink-secondary">No banners yet. Customers see none until you add one.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {banners.map((b) => (
              <li key={b.id} className="py-3">
                {editing === b.id ? (
                  <BannerForm
                    initial={b}
                    submitLabel="Save banner"
                    pending={pending}
                    onCancel={() => setEditing(null)}
                    onSubmit={(v) =>
                      run(() => updateBannerAction(b.id, { image: v.image === b.image ? undefined : (v.image ?? undefined), title: v.title, link: v.link }), "Banner saved", () => setEditing(null))
                    }
                  />
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a saved data URL */}
                    <img src={b.image} alt={b.title ?? "Banner"} className="aspect-[16/7] w-40 shrink-0 rounded-lg border border-hairline object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-ink">{b.title || "No title"}</p>
                      <p className="truncate text-[13px] text-ink-secondary">{b.link || "No link"}</p>
                      <Chip tone={b.active ? "good" : "neutral"} className="mt-1">
                        {b.active ? "Shown to customers" : "Hidden"}
                      </Chip>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button variant="secondary" size="sm" icon={Pencil} disabled={pending} onClick={() => setEditing(b.id)}>
                        Edit
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={b.active ? EyeOff : Eye}
                        disabled={pending}
                        onClick={() => run(() => setBannerShownAction(b.id, !b.active), b.active ? "Banner hidden" : "Banner shown to customers")}
                      >
                        {b.active ? "Hide" : "Show"}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Trash2}
                        disabled={pending}
                        onClick={() => {
                          if (window.confirm("Delete this banner? It can't be undone.")) run(() => deleteBannerAction(b.id), "Banner deleted");
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}

type BannerValues = { image: string | null; title: string; link: string };

/** The picture, title and link of a banner: empty to add one, filled to edit one. */
function BannerForm({
  initial,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  initial?: Banner;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: BannerValues, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<string | null>(initial?.image ?? null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [busy, setBusy] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      setImage(await shrink(file));
    } catch {
      toast("Couldn't read that picture. Try a JPG or PNG.", "error");
    } finally {
      setBusy(false);
    }
  }

  const reset = () => {
    setImage(null);
    setTitle("");
    setLink("");
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      <div>
        <input ref={fileRef} id={`${id}-file`} type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        {image ? (
          <div className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, not an optimizable remote image */}
            <img src={image} alt="Banner picture" className="aspect-[16/7] w-full rounded-xl border border-hairline object-cover" />
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
              Choose another picture
            </Button>
          </div>
        ) : (
          <label
            htmlFor={`${id}-file`}
            className="flex aspect-[16/7] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-divider text-[14px] text-ink-secondary transition-colors hover:border-accent hover:text-accent"
          >
            <ImagePlus size={26} strokeWidth={1.75} aria-hidden />
            {busy ? "Getting the picture ready…" : "Choose the banner picture (wide pictures look best)"}
          </label>
        )}
      </div>
      <Field label="Title" htmlFor={`${id}-title`} hint="Optional: shown on the banner, like “New stock: Maha PPC”">
        <input id={`${id}-title`} className={inputClass} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Link" htmlFor={`${id}-link`} hint="Optional: where a tap takes them (a web address starting with https://)">
        <input id={`${id}-link`} className={inputClass} value={link} maxLength={300} placeholder="https://" onChange={(e) => setLink(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onSubmit({ image, title, link }, reset)} disabled={!image || pending || busy}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
