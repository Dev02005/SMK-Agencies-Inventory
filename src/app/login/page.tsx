import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInFallback, SignInShell } from "@/components/sign-in/sign-in-shell";
import { getAppName, getFirm, getSignInPeople } from "@/lib/data";
import { siteDescriptionFor } from "@/lib/site";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const [firm, app] = await Promise.all([getFirm(), getAppName()]);
  return {
    title: `Sign in • ${app.name}`,
    description: siteDescriptionFor(firm),
    alternates: { canonical: "/login" },
    robots: { index: true, follow: false },
  };
}

function LoginFormSkeleton() {
  return (
    <div className="w-full animate-pulse space-y-6">
      <div>
        <div className="h-9 w-48 bg-slate-200 rounded-xl mb-2" />
        <div className="h-4 w-64 bg-slate-100 rounded-md" />
      </div>
      <div className="space-y-4 pt-2">
        <div>
          <div className="h-3 w-20 bg-slate-100 rounded mb-2" />
          <div className="h-[52px] w-full bg-slate-100 rounded-2xl" />
        </div>
        <div className="h-[50px] w-full bg-slate-200 rounded-2xl" />
      </div>
    </div>
  );
}

async function LoginPanel() {
  const people = await getSignInPeople();
  return <LoginForm people={people} />;
}

export default function LoginPage() {
  return (
    // The firm's details are read per request, so the whole screen streams in behind a plain placeholder.
    <Suspense fallback={<SignInFallback variant="staff" />}>
      <SignInShell variant="staff">
        <Suspense fallback={<LoginFormSkeleton />}>
          <LoginPanel />
        </Suspense>
      </SignInShell>
    </Suspense>
  );
}
