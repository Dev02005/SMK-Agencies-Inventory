"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EDITED_EVENT, SAVED_EVENT } from "@/lib/unsaved";

/** Forms that are edited and not saved yet, still on the page. */
function editedForms() {
  return [...document.querySelectorAll<HTMLFormElement>("form[data-edited]")];
}

function clearEdited() {
  for (const f of editedForms()) delete f.dataset.edited;
}

/** A search box or a filter panel is not something to save. */
function counts(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  if (target instanceof HTMLInputElement && target.type === "search") return null;
  if (target.closest("[data-no-guard], [role='search']")) return null;
  return target.closest("form");
}

/** The form's own save button, if it has one that can be pressed now. */
function saveButton(form: HTMLFormElement | undefined) {
  return form?.querySelector<HTMLButtonElement>("button[type='submit']:not([disabled]), button:not([type]):not([disabled])") ?? null;
}

/**
 * Leaving a page with a form that has been typed in and not saved asks first: Save, Discard, or Keep editing. It
 * catches links in the app (menu, tabs, Cancel links); closing or reloading the tab gets the browser's own question.
 */
export function UnsavedGuard() {
  return (
    <Suspense fallback={null}>
      <LiveUnsavedGuard />
    </Suspense>
  );
}

function LiveUnsavedGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const [leaving, setLeaving] = useState<{ href: string; canSave: boolean } | null>(null);

  // A new page starts clean.
  useEffect(() => clearEdited(), [pathname]);

  useEffect(() => {
    const mark = (e: Event) => {
      const form = counts(e.target);
      if (form) form.dataset.edited = "1";
    };
    const saved = (e: Event) => {
      if (e.target instanceof HTMLFormElement) delete e.target.dataset.edited;
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      const forms = editedForms();
      if (forms.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      setLeaving({ href: url.pathname + url.search + url.hash, canSave: Boolean(saveButton(forms[0])) });
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (editedForms().length === 0) return;
      e.preventDefault();
      e.returnValue = "";
    };
    document.addEventListener("input", mark, true);
    document.addEventListener(EDITED_EVENT, mark, true);
    document.addEventListener("submit", saved, true);
    window.addEventListener(SAVED_EVENT, clearEdited);
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("input", mark, true);
      document.removeEventListener(EDITED_EVENT, mark, true);
      document.removeEventListener("submit", saved, true);
      window.removeEventListener(SAVED_EVENT, clearEdited);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, []);

  const close = () => setLeaving(null);
  return (
    <Dialog
      open={Boolean(leaving)}
      title="Save your changes?"
      text={leaving?.canSave ? "You typed something here that isn't saved yet." : "You typed something here that isn't saved yet. Fill in what's needed to save it, or discard it."}
      onClose={close}
    >
      <Button variant="plain" onClick={close} className="px-3">
        Keep editing
      </Button>
      <Button
        variant="secondary"
        className="text-danger"
        onClick={() => {
          clearEdited();
          close();
          if (leaving) router.push(leaving.href);
        }}
      >
        Discard
      </Button>
      {leaving?.canSave && (
        <Button
          onClick={() => {
            close();
            saveButton(editedForms()[0])?.click();
          }}
        >
          Save
        </Button>
      )}
    </Dialog>
  );
}
