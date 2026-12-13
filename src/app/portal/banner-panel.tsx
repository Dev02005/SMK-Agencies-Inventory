"use client";

import { useEffect, useRef, useState } from "react";
import type { Banner } from "@/lib/data";

/**
 * The admin's advertisements at the top of the customer's page: one wide banner at a time, swiped (or moved on by
 * itself every few seconds when there are several); the dots show which one and jump to it.
 */
export function BannerPanel({ banners }: { banners: Banner[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  // Follows the swipe so the dots stay right.
  function onScroll() {
    const el = track.current;
    if (el) setAt(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)));
  }
  function go(i: number) {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

  // Moves on every 6 seconds while there is more than one (not for those who prefer less motion).
  useEffect(() => {
    if (banners.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      const el = track.current;
      if (!el) return;
      const next = (Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)) + 1) % banners.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [banners.length]);

  if (banners.length === 0) return null;
  return (
    <section aria-label="Offers from us" className="space-y-2" data-export-skip>
      <div ref={track} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-2xl">
        {banners.map((b) => {
          const picture = (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- a saved data URL */}
              <img src={b.image} alt={b.title ?? "Offer"} className="aspect-[16/7] w-full object-cover" />
              {b.title && (
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-10 text-[16px] font-semibold text-white md:text-[18px]">
                  {b.title}
                </span>
              )}
            </>
          );
          return (
            <div key={b.id} className="relative w-full shrink-0 snap-start overflow-hidden rounded-2xl">
              {b.link ? (
                <a href={b.link} target={b.link.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer" className="block">
                  {picture}
                </a>
              ) : (
                picture
              )}
            </div>
          );
        })}
      </div>
      {banners.length > 1 && (
        <div className="flex justify-center gap-1.5">
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-label={`Offer ${i + 1} of ${banners.length}`}
              aria-current={i === at ? "true" : undefined}
              onClick={() => go(i)}
              className={`h-2 cursor-pointer rounded-full transition-all ${i === at ? "w-5 bg-accent" : "w-2 bg-divider"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
