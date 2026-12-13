"use client";

import { RowActions } from "@/components/ui/row-actions";
import { deleteSaleAction } from "./actions";

/**
 * A bill row's own buttons, in view (no three-dot menu): Share on WhatsApp (once the bill is approved) and Delete,
 * which asks once more before deleting.
 */
export function SaleRowMenu({ saleId, what, share }: { saleId: string; what: string; share?: { href: string; toNumber: boolean } }) {
  return (
    <RowActions
      what={what}
      share={share ? { href: share.href, label: share.toNumber ? "Share on WhatsApp" : "Share on WhatsApp (no mobile saved)" } : null}
      onDelete={() => deleteSaleAction(saleId)}
    />
  );
}
