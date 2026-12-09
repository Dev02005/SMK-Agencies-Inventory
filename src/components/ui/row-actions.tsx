"use client";

import { ExternalLink, MessageCircle, MoreVertical, Pencil, Trash2, Truck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PopoverPanel, usePopover } from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast";

const item =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[15px] text-ink transition-colors hover:bg-card-subtle disabled:cursor-not-allowed disabled:text-ink-tertiary disabled:hover:bg-transparent";

type Result = { ok: boolean; error?: string; problem?: string };

/** Icons for the list's own links, by name (a server page can't hand over an icon component). */
const linkIcons = { truck: Truck, open: ExternalLink };

/**
 * The end of a table row, the same on every list (as on godown sales): a pencil that opens the record's edit page and
 * a three-dot menu with Share on WhatsApp, any links of the list's own (Open sale…) and Delete (or Cancel), which
 * asks once more. A panel by the dots on computers, a sheet from the bottom on phones.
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
  /** A WhatsApp link to share the record; null shows "Share" greyed out, left out hides it. */
  share?: { href: string; label?: string } | null;
  links?: { label: string; href: string; icon?: keyof typeof linkIcons }[];
  onDelete?: () => Promise<Result>;
  /** "Delete", or "Cancel load" for a suspense load. */
  deleteLabel?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const popover = usePopover({ width: 240, height: 280 });
  const { triggerRef, open, show, close } = popover;
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();
  const hasMenu = share !== undefined || links.length > 0 || Boolean(onDelete);

  function remove() {
    if (!onDelete) return;
    startTransition(async () => {
      const result = await onDelete();
      if (!result.ok) {
        toast(result.problem || result.error || `Couldn't ${deleteLabel.toLowerCase()} ${what}`, "error");
        setAsking(false);
        return;
      }
      toast(`${what}: ${deleteLabel === "Delete" ? "deleted" : "done"}`);
      close(false);
      router.refresh();
    });
  }

  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex items-center justify-end gap-1">
      {editHref && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            router.push(editHref);
          }}
          aria-label={`Edit ${what}`}
          title={`Edit ${what}`}
          className="cursor-pointer rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-accent"
        >
          <Pencil size={16} strokeWidth={1.9} aria-hidden />
        </button>
      )}
      {hasMenu && (
        <>
          <button
            ref={triggerRef}
            type="button"
            aria-label={`More for ${what}`}
            aria-haspopup="menu"
            aria-expanded={open}
            title="More"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setAsking(false);
              if (open) close();
              else show();
            }}
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-stone-500 transition hover:bg-stone-100 hover:text-ink"
          >
            <MoreVertical size={18} strokeWidth={2} aria-hidden />
          </button>
          <PopoverPanel popover={popover} title={what}>
            <div role="menu" aria-label={`More for ${what}`} className="p-1.5" onClick={(e) => e.stopPropagation()}>
              {asking ? (
                <div role="alertdialog" aria-label={`${deleteLabel} ${what}?`} className="space-y-3 p-2">
                  <p className="text-[15px] text-ink">
                    {deleteLabel} <span className="font-semibold">{what}</span>?{deleteLabel === "Delete" ? " It can't be undone." : ""}
                  </p>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setAsking(false)} className="cursor-pointer rounded-full px-3 py-1.5 text-[14px] font-medium text-ink-secondary hover:bg-card-subtle">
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
              ) : (
                <>
                  {share !== undefined && (
                    <button
                      type="button"
                      role="menuitem"
                      className={item}
                      disabled={!share}
                      onClick={() => {
                        if (!share) return;
                        window.open(share.href, "_blank", "noopener,noreferrer");
                        close();
                      }}
                    >
                      <MessageCircle size={17} strokeWidth={2} className={share ? "text-[#1e9e55]" : undefined} aria-hidden />
                      {share?.label ?? "Share on WhatsApp"}
                    </button>
                  )}
                  {links.map((l) => {
                    const Icon = linkIcons[l.icon ?? "open"];
                    return (
                      <Link key={l.href} href={l.href} role="menuitem" className={item} onClick={() => close()}>
                        <Icon size={17} strokeWidth={1.9} aria-hidden />
                        {l.label}
                      </Link>
                    );
                  })}
                  {onDelete && (
                    <button type="button" role="menuitem" className={`${item} text-danger`} onClick={() => setAsking(true)}>
                      <Trash2 size={17} strokeWidth={1.9} aria-hidden />
                      {deleteLabel}
                    </button>
                  )}
                </>
              )}
            </div>
          </PopoverPanel>
        </>
      )}
    </span>
  );
}
