"use client";

import { MessageCircle, MoreVertical, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PopoverPanel, usePopover } from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast";
import { deleteSaleAction } from "./actions";

const item =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[15px] text-ink transition-colors hover:bg-card-subtle disabled:cursor-not-allowed disabled:text-ink-tertiary disabled:hover:bg-transparent";

/**
 * A bill row's three-dot menu: Share on WhatsApp (once the bill is approved) and Delete, which asks once more
 * before deleting. A panel by the dots on computers, a sheet from the bottom on phones.
 */
export function SaleRowMenu({ saleId, what, share }: { saleId: string; what: string; share?: { href: string; toNumber: boolean } }) {
  const router = useRouter();
  const toast = useToast();
  const popover = usePopover({ width: 240, height: 260 });
  const { triggerRef, open, show, close } = popover;
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await deleteSaleAction(saleId);
      if (!result.ok) {
        toast(result.error || "Couldn't delete the sale", "error");
        setAsking(false);
        return;
      }
      toast(`${what} deleted`);
      close(false);
      router.refresh();
    });
  }

  return (
    <span onClick={(e) => e.stopPropagation()} className="inline-flex">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`More for ${what}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Share or delete"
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
            <div role="alertdialog" aria-label={`Delete ${what}?`} className="space-y-3 p-2">
              <p className="text-[15px] text-ink">
                Delete <span className="font-semibold">{what}</span>? It can&apos;t be undone.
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
                  {pending ? "Deleting…" : "Delete"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                role="menuitem"
                className={item}
                disabled={!share}
                title={share && !share.toNumber ? "No mobile number saved for this party" : undefined}
                onClick={() => {
                  if (!share) return;
                  window.open(share.href, "_blank", "noopener,noreferrer");
                  close();
                }}
              >
                <MessageCircle size={17} strokeWidth={2} className={share ? "text-[#1e9e55]" : undefined} aria-hidden />
                {share ? "Share on WhatsApp" : "Share after approval"}
              </button>
              <button type="button" role="menuitem" className={`${item} text-danger`} onClick={() => setAsking(true)}>
                <Trash2 size={17} strokeWidth={1.9} aria-hidden />
                Delete
              </button>
            </>
          )}
        </div>
      </PopoverPanel>
    </span>
  );
}
