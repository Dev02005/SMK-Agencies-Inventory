import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { getSysAdminOverview } from "@/lib/data";
import { SysAdminConsole } from "./sysadmin-console";

export const metadata: Metadata = {
  title: "System Admin Console",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function SysAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1080px] p-6">
          <ListSkeleton rows={8} />
        </div>
      }
    >
      <SysAdminContent />
    </Suspense>
  );
}

async function SysAdminContent() {
  const data = await getSysAdminOverview();
  return <SysAdminConsole data={data} />;
}
