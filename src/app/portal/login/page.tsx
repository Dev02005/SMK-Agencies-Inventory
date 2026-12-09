import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInFallback, SignInShell } from "@/components/sign-in/sign-in-shell";
import { getAppName, getFirm } from "@/lib/data";
import { CustomerSignIn } from "./customer-sign-in";

export async function generateMetadata(): Promise<Metadata> {
  const app = await getAppName();
  return { title: `Customer sign in • ${app.name}`, robots: { index: false, follow: false } };
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<SignInFallback variant="customer" />}>
      <CustomerLogin />
    </Suspense>
  );
}

async function CustomerLogin() {
  const [firm, app] = await Promise.all([getFirm(), getAppName()]);
  return (
    <SignInShell variant="customer">
      <CustomerSignIn
        firmPhone={firm.phone}
        portalEnabled={app.customer.access.enabled}
        requirePinChange={app.customer.access.requirePinChange}
      />
    </SignInShell>
  );
}
