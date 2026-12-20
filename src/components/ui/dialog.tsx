"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";

/**
 * The app's own question box, used instead of the browser's confirm(): a card over a dimmed page (at the bottom on
 * phones). Escape or a tap outside closes it; the first button gets the focus.
 */
export function Dialog({ open, title, text, onClose, children }: { open: boolean; title: string; text?: ReactNode; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    cardRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/30 p-4 md:backdrop-blur-[2px] sm:items-center" onClick={onClose}>
      <div
        ref={cardRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={text ? `${id}-text` : undefined}
        onClick={(e) => e.stopPropagation()}
        className="surface animate-fade-up w-full max-w-sm p-5"
      >
        <h2 id={`${id}-title`} className="text-[17px] font-semibold text-ink">
          {title}
        </h2>
        {text && (
          <p id={`${id}-text`} className="mt-1 text-[14px] text-ink-secondary">
            {text}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** "Cancel this order?" with a way back and a red button that does it. */
export function ConfirmDialog({
  open,
  title,
  text,
  keepLabel,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text?: ReactNode;
  keepLabel: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} title={title} text={text} onClose={onClose}>
      <Button variant="plain" onClick={onClose} className="px-3">
        {keepLabel}
      </Button>
      <Button
        className="bg-danger text-white hover:bg-danger/90"
        onClick={() => {
          onClose();
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
    </Dialog>
  );
}
