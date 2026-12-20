/**
 * Asks before anything is removed or deleted, on every screen: OK goes ahead, Cancel keeps it as it was.
 * `deleting` is for saved records ("It can't be undone"); without it, for a line or entry on a form being filled in.
 */
export function confirmRemove(what: string, deleting = false): boolean {
  if (typeof window === "undefined") return false;
  return window.confirm(deleting ? `Delete ${what}? It can't be undone.` : `Remove ${what}?`);
}
