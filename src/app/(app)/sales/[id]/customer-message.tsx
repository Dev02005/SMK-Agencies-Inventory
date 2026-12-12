"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { typedMobile } from "@/lib/mobile";
import { whatsappUrl } from "@/lib/whatsapp/url";

/**
 * The approved bill's message for the customer, ready to send on WhatsApp or copy. The owner can change the words and
 * the number first. Right after approving, the page opens with ?approved=1 and this card is brought into view.
 */
export function CustomerMessage({ message, mobile, billNo }: { message: string; mobile?: string; billNo?: number }) {
  const id = useId();
  const toast = useToast();
  const justApproved = useSearchParams().get("approved") === "1";
  const [text, setText] = useState(message);
  const [number, setNumber] = useState(mobile ?? "");
  const [copied, setCopied] = useState(false);
  const card = useRef<HTMLElement>(null);
  const phone = number.replace(/\D/g, "").slice(-10);

  useEffect(() => {
    if (justApproved) card.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [justApproved]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast("Message copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Couldn't copy. Select the message and copy it by hand.", "error");
    }
  }

  return (
    <section
      ref={card}
      aria-label="Message for the customer"
      className={cn("surface p-5 md:p-6 lg:col-span-2", justApproved && "animate-pop-in border-good/40 ring-4 ring-good-soft")}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-good-soft text-good">
          <MessageCircle size={17} strokeWidth={2.2} aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Message for the customer</h2>
          <p className="text-[13px] text-ink-secondary">
            {justApproved ? `Bill #${billNo} is approved. Send the customer this message.` : "Send the customer their bill details on WhatsApp."}
          </p>
        </div>
      </div>

      <Field label="Message" htmlFor={`${id}-text`} className="mt-4">
        <textarea
          id={`${id}-text`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          className="w-full resize-y rounded-xl border border-hairline bg-card-subtle px-3.5 py-3 font-[inherit] text-[14px] leading-relaxed text-ink focus:border-accent focus:bg-card focus:outline-none focus:ring-2 focus:ring-accent/15"
        />
      </Field>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Field label="Customer's WhatsApp number" htmlFor={`${id}-mobile`} className="w-full sm:w-56">
          <input
            id={`${id}-mobile`}
            type="tel"
            inputMode="numeric"
            placeholder="10-digit mobile number"
            value={number}
            onChange={(e) => setNumber(typedMobile(e.target.value))}
            className="h-10 w-full rounded-xl border border-hairline bg-card px-3.5 text-[15px] tabular-nums text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={copied ? Check : Copy} onClick={copy}>
            {copied ? "Copied" : "Copy message"}
          </Button>
          {phone.length === 10 ? (
            <a
              href={whatsappUrl(text, phone)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-good px-4.5 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-good/90 active:scale-[0.98]"
            >
              <MessageCircle size={16} strokeWidth={2} aria-hidden />
              Send on WhatsApp
            </a>
          ) : (
            <Button icon={MessageCircle} disabled title="Enter the customer's 10-digit number first">
              Send on WhatsApp
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
