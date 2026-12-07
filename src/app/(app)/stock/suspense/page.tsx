import { redirect } from "next/navigation";

/** Suspense loads moved to Sales › Suspense loads (saved for real, billed from New sale). */
export default function OldSuspensePage() {
  redirect("/sales/suspense");
}
