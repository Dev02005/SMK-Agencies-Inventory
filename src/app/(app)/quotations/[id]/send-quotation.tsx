"use client";

import { Download, EyeOff, MessageCircle, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { Quotation } from "@/lib/data/types";
import { asFile, downloadFile, shareFile } from "@/lib/export/save";
import { quotationFileName, quotationPdf, type QuotationFirm } from "@/lib/export/quotation-pdf";
import { formatINR } from "@/lib/format";
import { mobileOf } from "@/lib/mobile";
import { useUserAccess } from "@/lib/roles";
import { whatsappUrl } from "@/lib/whatsapp/url";
import { quotationInPortalAction, quotationSentOnWhatsAppAction } from "../actions";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** The WhatsApp message that goes with the PDF, in English and Telugu. */
function message(q: Quotation, firm: QuotationFirm, portal: string | null) {
  const total = formatINR(q.lines.reduce((s, l) => s + l.qty * l.rate, 0) + (q.charges ?? []).reduce((s, c) => s + c.amount, 0));
  return [
    `Dear ${q.clientName}, from ${firm.name}. Please find our quotation ${q.quoteNo} for ${total} attached.${portal ? ` You can also see it in your account: ${portal}` : ""}`,
    "",
    `నమస్కారం ${q.clientName} గారు, ${firm.name} నుండి. మా కొటేషన్ ${q.quoteNo} (మొత్తం ${total}) జత చేశాము.${portal ? ` మీ ఖాతాలో కూడా చూడవచ్చు: ${portal}` : ""}`,
    firm.phone ? `\n📞 ${firm.phone}` : "",
  ]
    .join("\n")
    .trim();
}

/**
 * Quotation › Send: written first, then sent one or both ways. As a PDF on WhatsApp (the phone's share sheet, or on a
 * computer the PDF downloads and their WhatsApp chat opens to attach it), and into their portal account, where they
 * open and download it themselves.
 */
export function SendQuotation({
  quotation: q,
  firm,
  owner,
  accountName,
}: {
  quotation: Quotation;
  firm: QuotationFirm;
  owner: string;
  /** The party whose account it can go to; undefined when the client has no account. */
  accountName?: string;
}) {
  const toast = useToast();
  const router = useRouter();
  const { role } = useUserAccess();
  const canSend = role === "owner";
  const [busy, setBusy] = useState<"pdf" | "whatsapp" | "portal" | null>(null);
  // A PDF made but not yet shared (the phone wanted a fresh tap): the next tap shares it straight away.
  const [ready, setReady] = useState<File | null>(null);

  const makeFile = async () => asFile(await quotationPdf(q, firm, owner), quotationFileName(q), "pdf");
  const portalLink = () => (q.portalSharedAt ? `${window.location.origin}/portal/login` : null);
  const chatUrl = () => whatsappUrl(message(q, firm, portalLink()), q.contact ? mobileOf(q.contact) : "");

  async function markSent() {
    const result = await quotationSentOnWhatsAppAction(q.id);
    if (!result.ok) toast(result.error, "error");
    router.refresh();
  }

  async function download() {
    setBusy("pdf");
    try {
      downloadFile(await makeFile());
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't make the PDF.");
    }
    setBusy(null);
  }

  async function sendOnWhatsApp() {
    // Phones share the PDF itself; a computer can't, so its chat opens now (while the tap still counts) and the PDF downloads.
    const probe = new File([""], "q.pdf", { type: "application/pdf" });
    const canShareFiles = typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] });
    const chat = canShareFiles ? null : window.open(chatUrl(), "_blank", "noopener,noreferrer");
    setBusy("whatsapp");
    try {
      const file = ready ?? (await makeFile());
      if (!canShareFiles) {
        downloadFile(file);
        toast(chat === null ? "PDF downloaded. Open WhatsApp and attach it." : "PDF downloaded. Attach it in the WhatsApp chat that opened.");
        await markSent();
        return;
      }
      // Copy the message first, so it can be pasted with the PDF in WhatsApp.
      await navigator.clipboard?.writeText(message(q, firm, portalLink())).catch(() => undefined);
      const shared = await shareFile(file, `Quotation ${q.quoteNo}`);
      if (shared === "blocked") {
        setReady(file);
        toast("The PDF is ready. Tap Send on WhatsApp again.");
      } else if (shared === "shared") {
        setReady(null);
        toast("Shared. The message is copied too, if you want to paste it.");
        await markSent();
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't make the PDF.");
    } finally {
      setBusy(null);
    }
  }

  async function togglePortal(show: boolean) {
    setBusy("portal");
    const result = await quotationInPortalAction(q.id, show);
    setBusy(null);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    toast(show ? `Now in ${accountName ?? "their"} account.` : "Taken out of their account.");
    router.refresh();
  }

  return (
    <SectionCard title="Send to the client" className="mb-4 print:hidden">
      {!canSend && (
        <p className="mb-3 text-[13px] text-ink-secondary">
          This is saved as a draft. Only the owner can send it to the client; you can still download the PDF.
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-hairline p-4">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <MessageCircle size={17} strokeWidth={2} className="text-good" aria-hidden /> WhatsApp, as a PDF
          </p>
          <p className="mt-1 text-[13px] text-ink-secondary">
            {q.whatsappSentAt
              ? `Last sent ${when(q.whatsappSentAt)}.`
              : q.contact
                ? `To ${q.contact}, with a message in English and Telugu.`
                : "No contact number on it: you pick the chat."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={MessageCircle}
              loading={busy === "whatsapp"}
              disabled={busy !== null || !canSend}
              title={canSend ? undefined : "Only the owner can send this."}
              onClick={sendOnWhatsApp}
            >
              {q.whatsappSentAt ? "Send again" : "Send on WhatsApp"}
            </Button>
            <Button variant="outline" size="sm" icon={Download} loading={busy === "pdf"} disabled={busy !== null} onClick={download}>
              Download PDF
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline p-4">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <UserRound size={17} strokeWidth={2} className="text-accent" aria-hidden /> Their account
          </p>
          <p className="mt-1 text-[13px] text-ink-secondary">
            {q.portalSharedAt
              ? `In ${accountName ?? "their"} account since ${when(q.portalSharedAt)}. They sign in with their mobile number to open and download it.`
              : accountName
                ? `Put it in ${accountName}'s account, where they can open and download it.`
                : "This client has no account. Edit the quotation and pick them from Existing party (with a mobile number)."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {q.portalSharedAt ? (
              <Button
                variant="outline"
                size="sm"
                icon={EyeOff}
                loading={busy === "portal"}
                disabled={busy !== null || !canSend}
                title={canSend ? undefined : "Only the owner can change this."}
                onClick={() => togglePortal(false)}
              >
                Take it out
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                icon={UserRound}
                loading={busy === "portal"}
                disabled={!accountName || busy !== null || !canSend}
                title={canSend ? undefined : "Only the owner can send this."}
                onClick={() => togglePortal(true)}
              >
                Show in their account
              </Button>
            )}
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
