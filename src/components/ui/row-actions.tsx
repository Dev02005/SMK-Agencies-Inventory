"use client";

import { ExternalLink, MessageCircle, Pencil, Trash2, Truck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { PopoverPanel, usePopover } from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

type Result = { ok: boolean; error?: string; problem?: string };

/** Icons for the list's own links, by name (a server page can't hand over an icon component). */
const linkIcons = { truck: Truck, open: ExternalLink };

const iconButton =
  "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-stone-500 transition duration-150 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent disabled:hover:shadow-none";

/** On hover each button lights up in its own colour: edit blue, WhatsApp green, delete red, links grey. */
export const editGlow = "hover:bg-accent-soft hover:text-accent hover:shadow-[0_0_12px_rgba(39,71,181,0.45)]";
const shareGlow = "hover:bg-[#e6f6ec] hover:text-[#1e9e55] hover:shadow-[0_0_12px_rgba(30,158,85,0.5)]";
const deleteGlow = "hover:bg-danger-soft hover:text-danger hover:shadow-[0_0_12px_rgba(196,18,48,0.45)]";
const linkGlow = "hover:bg-stone-100 hover:text-ink";

/**
 * The end of a table row, the same on every list: every action in view as its own small button, no menu to open.
 * Edit (pencil), Share on WhatsApp, the list's own links (Open the sale…) and Delete (or Cancel), which asks once
 * more in a small box by the bin before doing anything.
 */
export function RowActions({
  what,
  editHref,
  share,
  links = [],
  onDelete,
  deleteLabel = "Delete",
}: {
  /** What the row is, for labels and the confirm: "Purchase #12", "lorry AP39 1234". */
  what: string;
  editHref?: string;
  /** A WhatsApp link to share the record; null shows the button greyed out, left out hides it. */
  share?: { href: string; label?: string } | null;
  links?: { label: string; href: string; icon?: keyof typeof linkIcons }[];
  onDelete?: () => Promise<Result>;
  /** "Delete", or "Cancel load" for a suspense load. */
  deleteLabel?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirm = usePopover({ width: 260, height: 180 });
  const { triggerRef, open, show, close } = confirm;
  const [pending, startTransition] = useTransition();
  const stop = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  function remove() {
    if (!onDelete) return;
    startTransition(async () => {
      const result = await onDelete();
      if (!result.ok) {
        toast(result.problem || result.error || `Couldn't ${deleteLabel.toLowerCase()} ${what}`, "error");
        close(false);
        return;
      }
      toast(`${what}: ${deleteLabel === "Delete" ? "deleted" : "done"}`);
      close(false);
      router.refresh();
    });
  }

  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex items-center justify-end gap-0.5">
      {editHref && (
        <button
          type="button"
          onClick={(e) => {
            stop(e);
            router.push(editHref);
          }}
          aria-label={`Edit ${what}`}
          title={`Edit ${what}`}
          className={cn(iconButton, editGlow)}
        >
          <Pencil size={16} strokeWidth={1.9} aria-hidden />
        </button>
      )}
      {share !== undefined && (
        <button
          type="button"
          disabled={!share}
          onClick={(e) => {
            stop(e);
            if (share) window.open(share.href, "_blank", "noopener,noreferrer");
          }}
          aria-label={share ? `${share.label ?? "Share on WhatsApp"}: ${what}` : `Share ${what} after approval`}
          title={share ? (share.label ?? "Share on WhatsApp") : "Share after approval"}
          className={cn(iconButton, share && shareGlow)}
        >
          <MessageCircle size={17} strokeWidth={2} aria-hidden />
        </button>
      )}
      {links.map((l) => {
        const Icon = linkIcons[l.icon ?? "open"];
        return (
          <Link key={l.href} href={l.href} aria-label={`${l.label}: ${what}`} title={l.label} className={cn(iconButton, linkGlow)} onClick={(e) => e.stopPropagation()}>
            <Icon size={16} strokeWidth={1.9} aria-hidden />
          </Link>
        );
      })}
      {onDelete && (
        <>
          <button
            ref={triggerRef}
            type="button"
            aria-label={`${deleteLabel} ${what}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            title={deleteLabel}
            onClick={(e) => {
              stop(e);
              if (open) close();
              else show();
            }}
            className={cn(iconButton, deleteGlow)}
          >
            <Trash2 size={16} strokeWidth={1.9} aria-hidden />
          </button>
          <PopoverPanel popover={confirm} title={`${deleteLabel} ${what}?`}>
            <div role="alertdialog" aria-label={`${deleteLabel} ${what}?`} className="space-y-3 p-3.5" onClick={(e) => e.stopPropagation()}>
              <p className="text-[15px] text-ink">
                {deleteLabel} <span className="font-semibold">{what}</span>?{deleteLabel === "Delete" ? " It can't be undone." : ""}
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => close()} className="cursor-pointer rounded-full px-3 py-1.5 text-[14px] font-medium text-ink-secondary hover:bg-card-subtle">
                  Keep
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={remove}
                  className="cursor-pointer rounded-full bg-danger px-3.5 py-1.5 text-[14px] font-medium text-white hover:bg-danger/90 disabled:opacity-50"
                >
                  {pending ? "Working…" : deleteLabel}
                </button>
              </div>
            </div>
          </PopoverPanel>
        </>
      )}
    </span>
  );
}
