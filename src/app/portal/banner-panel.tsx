"use client";

import { useEffect, useRef, useState } from "react";
import type { Banner } from "@/lib/data";

/**
 * Promotional offers carousel shown on the Customer App home screen.
 */
export function BannerPanel({ banners }: { banners: Banner[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  function onScroll() {
    const el = track.current;
    if (el) setAt(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)));
  }

  function go(i: number) {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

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
    <section aria-label="Special offers" className="space-y-2.5" data-export-skip>
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-[17px] font-bold tracking-[-0.2px] text-[#0f172a]">Special Offers</h2>
        {banners.length > 1 && (
          <span className="text-[12.5px] font-semibold text-[#ea580c]">
            {at + 1} / {banners.length}
          </span>
        )}
      </div>
      <div ref={track} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-2xl shadow-sm">
        {banners.map((b) => {
          const picture = (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- saved banner data URL */}
              <img src={b.image} alt={b.title ?? "Offer"} className="h-[155px] w-full object-cover @sm:h-[185px] @md:h-[220px] @2xl:h-[250px]" />
              {b.title && (
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 pb-3.5 pt-10 text-[16px] font-bold text-white md:text-[18px]">
                  {b.title}
                </span>
              )}
            </>
          );
          return (
            <div key={b.id} className="relative w-full shrink-0 snap-start overflow-hidden rounded-2xl bg-[#fff7ed]">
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
              className={`h-1.5 cursor-pointer rounded-full transition-all ${i === at ? "w-5 bg-[#f97316]" : "w-1.5 bg-[#cbd5e1]"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
