import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInFallback, SignInShell } from "@/components/sign-in/sign-in-shell";
import { getFirm } from "@/lib/data";
import { CustomerSignIn } from "./customer-sign-in";

export async function generateMetadata(): Promise<Metadata> {
  const firm = await getFirm();
  return { title: `Customer sign in • ${firm.name}`, robots: { index: false, follow: false } };
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<SignInFallback variant="customer" />}>
      <CustomerLogin />
    </Suspense>
  );
}

async function CustomerLogin() {
  const firm = await getFirm();
  return (
    <SignInShell variant="customer">
      <CustomerSignIn firmPhone={firm.phone} />
    </SignInShell>
  );
}
