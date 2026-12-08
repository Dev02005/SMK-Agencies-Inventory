/**
 * Unsaved changes: typing in a form marks it edited (the browser's own input event). Pickers that are buttons
 * (Select, DatePicker, Segmented, Switch) call markEdited so a change made with them counts too. The guard in the
 * app shell then asks "Save or discard?" before leaving a page with an edited form.
 */
export const EDITED_EVENT = "ska:edited";

export function markEdited(el: Element | null | undefined) {
  el?.dispatchEvent(new Event(EDITED_EVENT, { bubbles: true }));
}

/** Sent when something was saved (the toast after a save): the page's forms count as clean again. */
export const SAVED_EVENT = "ska:saved";
