import type { Metadata } from "next";
import { Suspense } from "react";
import { getAppName } from "@/lib/data";
import { SysAdminLoginForm } from "./sysadmin-login-form";

export const metadata: Metadata = {
  title: "System Admin",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function SysAdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f8fafc]" />}>
      <SysAdminLoginContent />
    </Suspense>
  );
}

async function SysAdminLoginContent() {
  const app = await getAppName();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#f8fafc] px-4 py-10">
      <div className="w-full max-w-[400px]">
        <SysAdminLoginForm appName={app.name} />
      </div>
    </main>
  );
}
