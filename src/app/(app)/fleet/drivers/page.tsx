import { redirect } from "next/navigation";

/** The old Drivers address: Drivers is now Fleet's first tab. */
export default function OldDriversPage() {
  redirect("/fleet");
}
