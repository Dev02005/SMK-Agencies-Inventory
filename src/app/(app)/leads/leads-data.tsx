import { getCurrentUser, getLeads } from "@/lib/data";
import { LeadsBoard } from "./leads-board";

/** Every lead for the board; `recent` for the main page. */
export async function LeadsData({ recent = false }: { recent?: boolean }) {
  const [leads, user] = await Promise.all([getLeads(), getCurrentUser()]);
  return <LeadsBoard leads={leads} canConvert={user.role === "owner" || user.role === "office"} recent={recent} />;
}
