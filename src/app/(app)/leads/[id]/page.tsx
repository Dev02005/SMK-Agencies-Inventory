import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, DetailList, ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { PageHeader } from "@/components/ui/page-header";
import { DeleteLeadButton } from "./lead-buttons";
import { ConvertLeadForm } from "./convert-form";
import { getCurrentUser, getLead, getPartyTypes, getProducts, getProfiles } from "@/lib/data";
import { lineQty } from "@/lib/quantities";
import { formatDate } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import { categoryLabel } from "@/lib/product-options";

export const metadata: Metadata = { title: "Lead" };

export default function LeadPage({ params }: PageProps<"/leads/[id]">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[720px]">
      <BackLink href="/leads">Leads</BackLink>
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <LeadDetail params={params} />
      </Suspense>
    </div>
  );
}

async function LeadDetail({ params }: { params: PageProps<"/leads/[id]">["params"] }) {
  const { id } = await params;
  const [lead, user, products] = await Promise.all([getLead(id), getCurrentUser(), getProducts()]);
  if (!lead) notFound();
  const canManage = user.role === "owner" || user.role === "office";
  const mapHref = lead.lat != null && lead.lng != null ? `https://www.google.com/maps?q=${lead.lat},${lead.lng}` : undefined;

  return (
    <>
      <PageHeader
        title={lead.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {formatDate(lead.date)} · {lead.loggedByName}
            <Chip tone={lead.status === "converted" ? "good" : "accent"}>{lead.status === "converted" ? "Converted" : "Open"}</Chip>
          </span>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Details" className="lg:col-span-2">
          {lead.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- a local data URL, not an optimizable remote image
            <img src={lead.photo} alt={lead.name} className="mb-4 h-48 w-auto rounded-xl border border-hairline object-cover" />
          )}
          <DetailList
            items={[
              { label: "Place", value: lead.place },
              { label: "Mobile", value: lead.mobile },
              { label: "Looks like", value: lead.kind ? partyKindLabel(lead.kind) : undefined },
              { label: "Interested in", value: lead.interests?.length ? lead.interests.map(categoryLabel).join(", ") : undefined },
              {
                label: "Items they want",
                value: lead.items?.length
                  ? lead.items
                      .map((i) => {
                        const p = products.find((x) => x.id === i.productId);
                        return `${p?.name ?? "Item"} ${lineQty(i.qty, p)}`;
                      })
                      .join(", ")
                  : undefined,
              },
              { label: "Notes", value: lead.notes },
              {
                label: "Location",
                value: mapHref ? (
                  <a href={mapHref} target="_blank" rel="noreferrer" className="text-link hover:underline">
                    Open in Maps
                  </a>
                ) : (
                  "Not caught"
                ),
              },
            ]}
          />
          {canManage && lead.status === "open" && <DeleteLeadButton leadId={lead.id} />}
        </SectionCard>
        <SectionCard title={lead.status === "converted" ? "Converted" : "Convert to party"}>
          {lead.status === "converted" ? (
            <p className="text-[14px] text-ink-secondary">
              This lead is already a party.{" "}
              {lead.convertedPartyId && (
                <a href={`/parties/${lead.convertedPartyId}`} className="text-link hover:underline">
                  Open it
                </a>
              )}
            </p>
          ) : canManage ? (
            <ConvertDetails leadId={lead.id} name={lead.name} place={lead.place} mobile={lead.mobile} kind={lead.kind} />
          ) : (
            <p className="text-[14px] text-ink-secondary">Only the owner and the office can convert a lead to a party.</p>
          )}
        </SectionCard>
      </div>
    </>
  );
}

async function ConvertDetails({ leadId, name, place, mobile, kind }: { leadId: string; name: string; place?: string; mobile?: string; kind?: string }) {
  const [kinds, profiles] = await Promise.all([getPartyTypes(), getProfiles()]);
  const staff = profiles.filter((p) => p.role === "field" && p.active).map((p) => ({ id: p.id, name: p.fullName }));
  return <ConvertLeadForm leadId={leadId} name={name} place={place} mobile={mobile} kind={kind} kinds={kinds} staff={staff} />;
}
