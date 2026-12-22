"use client";

import { useEffect } from "react";

/**
 * In the installed app (opened from the home screen, not a browser tab) the screen doesn't pinch-zoom, like a phone
 * app: the viewport is fixed at its scale, and iPhones, which ignore that, have their pinch gestures stopped. In a
 * browser tab nothing changes, so the website still zooms for anyone who needs it.
 */
export function NoPinchZoom() {
  useEffect(() => {
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!installed) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const before = meta?.content;
    if (meta && !/user-scalable/.test(meta.content)) meta.content = `${meta.content}, maximum-scale=1, user-scalable=no`;
    // iPhone (Safari) pinch gestures.
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", stop, { passive: false });
    document.addEventListener("gesturechange", stop, { passive: false });
    // Two fingers on the screen: no zoom (one finger still scrolls).
    const twoFingers = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener("touchmove", twoFingers, { passive: false });
    return () => {
      if (meta && before !== undefined) meta.content = before;
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("touchmove", twoFingers);
    };
  }, []);
  return null;
}
