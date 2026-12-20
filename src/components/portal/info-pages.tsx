"use client";

import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  HelpCircle,
  Info,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { AboutUsContent, FaqItem } from "@/lib/faq-about-types";
import { whatsappUrl } from "@/lib/whatsapp/url";

function BackControl({
  label,
  onBack,
  backHref,
}: {
  label: string;
  onBack?: () => void;
  backHref?: string;
}) {
  const cls =
    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#334155] transition-colors hover:bg-[#f8fafc]";
  if (onBack) {
    return (
      <button type="button" onClick={onBack} className={cls}>
        <ArrowLeft size={15} aria-hidden />
        <span>{label}</span>
      </button>
    );
  }
  return (
    <Link href={backHref ?? "/portal"} className={cls}>
      <ArrowLeft size={15} aria-hidden />
      <span>{label}</span>
    </Link>
  );
}

/**
 * Full dedicated About Us page rendered inside the Customer App (`?tab=about`, mobile preview, or `/portal/about`).
 */
export function AboutUsPageView({
  firm,
  about,
  onBack,
  backHref,
  backLabel = "Back",
}: {
  firm: { name: string; phone?: string; address?: string; gstin?: string };
  about: AboutUsContent;
  onBack?: () => void;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <section aria-labelledby="about-page-title" className="mx-auto w-full max-w-[780px] space-y-4">
      <div className="flex items-center gap-3">
        <BackControl label={backLabel} onBack={onBack} backHref={backHref} />
        <div className="min-w-0">
          <h1 id="about-page-title" className="truncate text-[18px] font-bold tracking-[-0.2px] text-[#0f172a] @md:text-[21px]">
            About {firm.name}
          </h1>
          <p className="truncate text-[12.5px] text-[#64748b]">{about.headline}</p>
        </div>
      </div>

      {/* Main Story Card */}
      <div className="space-y-4 rounded-2xl border border-[#e5e7eb] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f5f3ff] text-[#6d28d9]">
            <Info size={19} strokeWidth={2} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[#0f172a] sm:text-[17px]">{about.headline}</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#475569] sm:text-[14px]">{about.summary}</p>
          </div>
        </div>

        {about.story && (
          <p className="border-t border-[#f1f5f9] pt-3.5 text-[13.5px] leading-relaxed text-[#475569]">
            {about.story}
          </p>
        )}

        {/* Quick Info Grid */}
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl bg-[#f8fafc] p-3">
            <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748b]">
              <MapPin size={13} aria-hidden /> Location
            </p>
            <p className="mt-0.5 text-[13px] font-semibold text-[#0f172a]">{about.established || firm.address}</p>
          </div>
          <div className="rounded-xl bg-[#f8fafc] p-3">
            <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748b]">
              <Building2 size={13} aria-hidden /> Delivery area
            </p>
            <p className="mt-0.5 text-[13px] font-semibold text-[#0f172a]">{about.serviceArea}</p>
          </div>
          <div className="rounded-xl bg-[#f8fafc] p-3">
            <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748b]">
              <Clock size={13} aria-hidden /> Support hours
            </p>
            <p className="mt-0.5 text-[13px] font-semibold text-[#0f172a]">{about.supportHours}</p>
          </div>
        </div>

        {about.highlights.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-[12.5px] font-bold uppercase tracking-wider text-[#64748b]">Why buy with us</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {about.highlights.map((h, i) => (
                <li key={`${i}-${h}`} className="flex items-start gap-2 rounded-xl border border-[#f1f5f9] bg-[#f8fafc]/60 p-2.5 text-[13px] text-[#0f172a]">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#059669]" aria-hidden />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {about.mission && (
          <div className="rounded-xl border border-[#fed7aa] bg-[#fff7ed]/60 p-3.5 text-[13px] leading-relaxed text-[#7c2d12]">
            <span className="font-bold">Our promise: </span>
            {about.mission}
          </div>
        )}
      </div>

      {/* Contact & Firm Details */}
      {(firm.phone || firm.address || firm.gstin) && (
        <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4 sm:p-5">
          <p className="text-[14px] font-bold text-[#0f172a]">Get in touch</p>
          <div className="mt-1.5 space-y-0.5 text-[12.5px] text-[#64748b]">
            {firm.address && <p>{firm.address}</p>}
            {firm.gstin && <p>GSTIN: {firm.gstin}</p>}
          </div>
          {firm.phone && (
            <div className="mt-3.5 flex flex-wrap gap-2.5">
              <a
                href={`tel:+91${firm.phone}`}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#fff7ed] px-4 text-[13.5px] font-semibold text-[#ea580c] hover:bg-[#ffedd5]"
              >
                <Phone size={15} aria-hidden /> Call {firm.phone}
              </a>
              <a
                href={whatsappUrl(`Hello ${firm.name}, I would like to know more.`, firm.phone)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ecfdf5] px-4 text-[13.5px] font-semibold text-[#047857] hover:bg-[#d1fae5]"
              >
                <MessageCircle size={15} aria-hidden /> WhatsApp us
              </a>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Full dedicated FAQ page rendered inside the Customer App (`?tab=faq`, mobile preview, or `/portal/faq`).
 */
export function FaqPageView({
  firm,
  faqs,
  onBack,
  backHref,
  backLabel = "Back",
}: {
  firm: { name: string; phone?: string };
  faqs: FaqItem[];
  onBack?: () => void;
  backHref?: string;
  backLabel?: string;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  const categories = [...new Set(faqs.map((f) => f.category).filter(Boolean))];
  const q = search.trim().toLowerCase();
  const visible = faqs.filter((f) => {
    if (category !== "all" && f.category !== category) return false;
    if (!q) return true;
    return `${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(q);
  });

  return (
    <section aria-labelledby="faq-page-title" className="mx-auto w-full max-w-[780px] space-y-4">
      <div className="flex items-center gap-3">
        <BackControl label={backLabel} onBack={onBack} backHref={backHref} />
        <div className="min-w-0">
          <h1 id="faq-page-title" className="truncate text-[18px] font-bold tracking-[-0.2px] text-[#0f172a] @md:text-[21px]">
            Frequently Asked Questions
          </h1>
          <p className="truncate text-[12.5px] text-[#64748b]">Quick help on orders, pricing, delivery, and payments</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" aria-hidden />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search questions..."
          aria-label="Search FAQs"
          className="h-11 w-full rounded-2xl border border-[#e5e7eb] bg-white pl-10 pr-10 text-[14px] text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#f97316] focus:outline-none focus:ring-2 focus:ring-[#f97316]/15 [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear FAQ search"
            className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-[#64748b] hover:bg-[#f1f5f9]"
          >
            <X size={15} aria-hidden />
          </button>
        )}
      </div>

      {/* Topic Pills */}
      {categories.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="FAQ topics">
          <button
            type="button"
            aria-pressed={category === "all"}
            onClick={() => setCategory("all")}
            className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors ${
              category === "all"
                ? "border-[#f97316] bg-[#fff7ed] text-[#ea580c]"
                : "border-[#e5e7eb] bg-white text-[#475569] hover:text-[#0f172a]"
            }`}
          >
            All ({faqs.length})
          </button>
          {categories.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(active ? "all" : cat)}
                className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors ${
                  active
                    ? "border-[#f97316] bg-[#fff7ed] text-[#ea580c]"
                    : "border-[#e5e7eb] bg-white text-[#475569] hover:text-[#0f172a]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* FAQ Accordion Card */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-4 py-8 text-center">
          <HelpCircle size={24} className="mx-auto text-[#94a3b8]" aria-hidden />
          <p className="mt-2 text-[14.5px] font-semibold text-[#0f172a]">No matching questions found</p>
          <p className="mt-0.5 text-[13px] text-[#64748b]">Try another keyword or clear the topic filter.</p>
        </div>
      ) : (
        <ul className="divide-y divide-[#f1f5f9] rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {visible.map((f) => {
            const isOpen = openId === f.id;
            return (
              <li key={f.id} className="px-4 py-3.5 sm:px-5">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : f.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[10.5px] font-medium text-[#475569]">
                      {f.category}
                    </span>
                    <p className="mt-1 text-[14px] font-semibold text-[#0f172a]">{f.question}</p>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`mt-1 shrink-0 text-[#64748b] transition-transform ${isOpen ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                </button>
                {isOpen && (
                  <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-[#475569]">
                    {f.answer}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {firm.phone && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-4">
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-[#0f172a]">Still have a question?</p>
            <p className="text-[12px] text-[#64748b]">Our team at {firm.name} is happy to help.</p>
          </div>
          <a
            href={`tel:+91${firm.phone}`}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#fff7ed] px-3.5 text-[13px] font-semibold text-[#ea580c] hover:bg-[#ffedd5]"
          >
            <Phone size={14} aria-hidden /> Call {firm.phone}
          </a>
        </div>
      )}
    </section>
  );
}
