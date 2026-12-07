"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useState } from "react";
import type { Quotation } from "@/lib/data/types";
import { quotationFileName, quotationPdf, type QuotationFirm } from "@/lib/export/quotation-pdf";
import { asFile, downloadFile } from "@/lib/export/save";

/** Portal: saves the quotation as a PDF, made on the customer's own phone or computer. */
export function DownloadQuotation({ quotation, firm, owner }: { quotation: Quotation; firm: QuotationFirm; owner: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function download() {
    setBusy(true);
    setProblem("");
    try {
      downloadFile(asFile(await quotationPdf(quotation, firm, owner), quotationFileName(quotation), "pdf"));
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Couldn't make the PDF.");
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-[14.5px] font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
      >
        {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <Download size={16} strokeWidth={2} aria-hidden />}
        Download PDF
      </button>
      {problem && (
        <p role="alert" className="text-[13px] text-danger">
          {problem}
        </p>
      )}
    </div>
  );
}
