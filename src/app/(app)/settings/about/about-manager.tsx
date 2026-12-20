"use client";

import { Building2, CheckCircle2, Clock, MapPin, Phone, Plus, RotateCcw, Save, X } from "lucide-react";
import { useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { AboutUsContent } from "@/lib/faq-about-types";
import { resetAboutUsAction, saveAboutUsAction } from "./actions";

type FirmSummary = { name: string; address: string; phone: string; gstin: string };

export function AboutManager({
  initial,
  firm,
  canEdit,
}: {
  initial: AboutUsContent;
  firm: FirmSummary;
  canEdit: boolean;
}) {
  const toast = useToast();
  const [content, setContent] = useState<AboutUsContent>(initial);
  const [newHighlight, setNewHighlight] = useState("");
  const [pending, startTransition] = useTransition();

  function addHighlight() {
    const text = newHighlight.trim();
    if (!text) return;
    if (content.highlights.length >= 12) {
      toast("Up to 12 highlights are allowed.", "error");
      return;
    }
    setContent((prev) => ({ ...prev, highlights: [...prev.highlights, text] }));
    setNewHighlight("");
  }

  function removeHighlight(index: number) {
    setContent((prev) => ({ ...prev, highlights: prev.highlights.filter((_, i) => i !== index) }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveAboutUsAction(content);
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setContent(res.content);
      toast("About us saved");
    });
  }

  function handleReset() {
    startTransition(async () => {
      const res = await resetAboutUsAction();
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setContent(res.content);
      toast("Restored default About us");
    });
  }

  return (
    <div className="space-y-4">
      {/* Live Firm & About Us preview card (visible to everyone) */}
      <SectionCard title={firm.name}>
        <div className="space-y-3">
          <p className="text-[12.5px] text-ink-secondary">Shown cleanly in Settings and on the Customer App › Account tab</p>
          <p className="text-[17px] font-semibold tracking-[-0.2px] text-ink">{content.headline}</p>
          <p className="text-[14px] leading-relaxed text-ink-secondary">{content.summary}</p>
          {content.story && <p className="text-[13.5px] leading-relaxed text-ink-secondary">{content.story}</p>}

          <div className="grid gap-2.5 pt-1 sm:grid-cols-3">
            <div className="rounded-xl bg-black/[0.025] px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-secondary">
                <MapPin size={13} aria-hidden /> Location
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-ink">{content.established || firm.address}</p>
            </div>
            <div className="rounded-xl bg-black/[0.025] px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-secondary">
                <Building2 size={13} aria-hidden /> Delivery area
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-ink">{content.serviceArea}</p>
            </div>
            <div className="rounded-xl bg-black/[0.025] px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-secondary">
                <Clock size={13} aria-hidden /> Support hours
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-ink">{content.supportHours}</p>
            </div>
          </div>

          {content.highlights.length > 0 && (
            <ul className="grid gap-1.5 pt-1 sm:grid-cols-2">
              {content.highlights.map((h, i) => (
                <li key={`${i}-${h}`} className="flex items-start gap-2 text-[13px] text-ink">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-good" aria-hidden />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}

          {content.mission && (
            <div className="rounded-xl border border-hairline bg-card-subtle px-3.5 py-2.5 text-[13px] text-ink-secondary">
              <span className="font-semibold text-ink">Our promise: </span>
              {content.mission}
            </div>
          )}

          <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-hairline pt-2.5 text-[12.5px] text-ink-secondary">
            {firm.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone size={13} aria-hidden /> {firm.phone}
              </span>
            )}
            {firm.gstin && <span>GSTIN: {firm.gstin}</span>}
            {firm.address && <span>{firm.address}</span>}
          </div>
        </div>
      </SectionCard>

      {canEdit && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <SectionCard title="Edit About us details">
            <div className="space-y-3.5">
              <p className="text-[13px] text-ink-secondary">Updates Settings › About us and the Customer App Account tab.</p>
              <Field label="Headline" htmlFor="about-headline">
                <input
                  id="about-headline"
                  value={content.headline}
                  onChange={(e) => setContent((p) => ({ ...p, headline: e.target.value }))}
                  className={inputClass}
                  required
                />
              </Field>

              <Field label="Short summary" htmlFor="about-summary">
                <textarea
                  id="about-summary"
                  rows={2}
                  value={content.summary}
                  onChange={(e) => setContent((p) => ({ ...p, summary: e.target.value }))}
                  className={`${inputClass} h-auto py-2.5`}
                  required
                />
              </Field>

              <Field label="Our story & overview" htmlFor="about-story">
                <textarea
                  id="about-story"
                  rows={3}
                  value={content.story}
                  onChange={(e) => setContent((p) => ({ ...p, story: e.target.value }))}
                  className={`${inputClass} h-auto py-2.5`}
                />
              </Field>

              <Field label="Our promise / mission" htmlFor="about-mission">
                <textarea
                  id="about-mission"
                  rows={2}
                  value={content.mission}
                  onChange={(e) => setContent((p) => ({ ...p, mission: e.target.value }))}
                  className={`${inputClass} h-auto py-2.5`}
                />
              </Field>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <Field label="Location / Established" htmlFor="about-est">
                  <input
                    id="about-est"
                    value={content.established}
                    onChange={(e) => setContent((p) => ({ ...p, established: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Delivery coverage" htmlFor="about-area">
                  <input
                    id="about-area"
                    value={content.serviceArea}
                    onChange={(e) => setContent((p) => ({ ...p, serviceArea: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Support hours" htmlFor="about-hours">
                  <input
                    id="about-hours"
                    value={content.supportHours}
                    onChange={(e) => setContent((p) => ({ ...p, supportHours: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-[13px] font-medium text-ink">Key highlights</p>
                {content.highlights.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {content.highlights.map((h, i) => (
                      <li
                        key={`${i}-${h}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-card-subtle px-3 py-1 text-[12.5px] text-ink"
                      >
                        <span>{h}</span>
                        <button
                          type="button"
                          onClick={() => removeHighlight(i)}
                          aria-label={`Remove ${h}`}
                          className="grid size-4 place-items-center rounded-full text-ink-secondary hover:bg-black/10 hover:text-ink"
                        >
                          <X size={12} aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    value={newHighlight}
                    onChange={(e) => setNewHighlight(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addHighlight();
                      }
                    }}
                    placeholder="Add a highlight (e.g. Same-day local dispatch)"
                    aria-label="New highlight"
                    className={inputClass}
                  />
                  <Button type="button" variant="secondary" onClick={addHighlight} icon={Plus}>
                    Add
                  </Button>
                </div>
              </div>
            </div>
          </SectionCard>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReset}
              disabled={pending}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
            >
              <RotateCcw size={14} aria-hidden />
              Restore default text
            </button>
            <Button type="submit" disabled={pending} icon={Save}>
              {pending ? "Saving…" : "Save About us"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
