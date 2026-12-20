import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerAppShell } from "@/components/portal/customer-app-shell";
import { ListSkeleton } from "@/components/ui/blocks";
import { getAboutUs, getAppName, getBanners, getCustomerCatalogue, getCustomerOffers, getFaqs, getFirm } from "@/lib/data";
import { getWhatsAppConfig } from "@/lib/whatsapp/service";
import { CustomerAppHeader } from "../customer-app-header";
import { PreviewFrame } from "./preview-frame";

export const metadata: Metadata = { title: "Preview · Customer app" };

/** Customer app › Preview: reflects the exact Customer Application UI shown at `/portal`. */
export default function PreviewPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-4">
      <CustomerAppHeader />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Preview />
      </Suspense>
    </div>
  );
}

async function Preview() {
  const [firm, app, wa, banners, catalogue, about, allFaqs, offers] = await Promise.all([
    getFirm(),
    getAppName(),
    getWhatsAppConfig(),
    getBanners({ shown: true }),
    getCustomerCatalogue(),
    getAboutUs(),
    getFaqs(),
    getCustomerOffers(undefined, { all: true }),
  ]);

  const payLines = [
    wa.upiId && { label: "UPI ID", value: wa.upiId },
    wa.accountNo && { label: "Account no.", value: wa.accountNo },
    wa.ifsc && { label: "IFSC", value: wa.ifsc },
    wa.bankName && { label: "Bank", value: wa.bankName },
  ].filter((x): x is { label: string; value: string } => Boolean(x));

  return (
    <PreviewFrame>
      <CustomerAppShell
        mode="preview"
        firm={{ name: firm.name, phone: firm.phone, address: firm.address, gstin: firm.gstin }}
        shortName={app.shortName}
        appName={app.name}
        banners={banners}
        catalogue={catalogue}
        payLines={payLines}
        about={about}
        faqs={allFaqs.filter((f) => f.shownInPortal)}
        offers={offers}
      />
    </PreviewFrame>
  );
}
