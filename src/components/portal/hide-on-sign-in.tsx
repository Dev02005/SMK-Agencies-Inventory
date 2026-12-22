"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Keeps the help bot off the customer sign-in page, where its bubble would cover the Sign in button. */
export function HideOnSignIn({ children }: { children: ReactNode }) {
  return usePathname() === "/portal/login" ? null : <>{children}</>;
}
