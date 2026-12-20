import { SubNav } from "@/components/ui/sub-nav";

/** The two tabs at the top of Parties: the parties themselves, and the debit and credit notes on their ledgers (owner). */
export function PartiesTabs() {
  return (
    <SubNav
      label="Parties"
      items={[
        { href: "/parties", label: "Customers" },
        { href: "/parties/credit-notes", label: "Credit notes", roles: ["owner"] },
      ]}
    />
  );
}
