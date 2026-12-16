/**
 * Notifications are worked out from the same data as the screens: anything that needs someone's attention today.
 * Each one says which roles see it, and field staff and drivers only see their own. With the database connected,
 * a scheduled function writes these to a table and sends the phone push; the bell and list stay the same.
 */
import "server-only";
import {
  getMyQuickNotes,
  getAgeingReport,
  getCashSummary,
  getCurrentUser,
  getDashboard,
  getDeliveries,
  getGodowns,
  getOrders,
  getParties,
  getPolicies,
  getProducts,
  getProfiles,
  getPurchases,
  getSales,
  getStockBalances,
  getVehicleLoads,
  getToday,
  getTransfers,
  getVehicles,
} from "@/lib/data";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { CASH_LIMIT, isLowStock } from "@/lib/limits";
import { dataVersion } from "@/lib/data/store";
import { noticesFor, type Notice } from "@/lib/notices";
import type { Role } from "@/lib/data/types";



const when = (days: number) => (days < 0 ? `${-days} ${days === -1 ? "day" : "days"} overdue` : days === 0 ? "due today" : days === 1 ? "due tomorrow" : `due in ${days} days`);

// Notices read most of the records and the bell is on every page, so each person's are worked out once a day and
// again only after something is saved.
const worked = new Map<string, { key: string; notices: Notice[] }>();

/** The signed-in person's notices: every role's for the owner (so "View as" can preview them), only their own for anyone else. */
export async function getMyNotifications(): Promise<Notice[]> {
  const [me, today] = await Promise.all([getCurrentUser(), getToday()]);
  const key = `${today}|${dataVersion()}`;
  const known = worked.get(me.id);
  // Note reminders are worked out on every request (they come due by the minute); the rest once per day and data change.
  const reminders = await dueNoteReminders(me);
  if (known?.key === key) return [...reminders, ...known.notices];
  const all = await getNotifications();
  const notices = me.role === "owner" ? all : noticesFor(all, me.role, me.id);
  worked.set(me.id, { key, notices });
  return [...reminders, ...notices];
}

const indiaDate = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** The signed-in person's quick-note reminders that have come due and aren't ticked off, oldest first. */
async function dueNoteReminders(me: { id: string; role: Role }): Promise<Notice[]> {
  const now = Date.now();
  return (await getMyQuickNotes())
    .filter((n) => n.remindAt && !n.done && Date.parse(n.remindAt) <= now)
    .sort((a, b) => a.remindAt!.localeCompare(b.remindAt!))
    .map((n) => ({
      id: `reminder-${n.id}`,
      kind: "reminder" as const,
      title: "Reminder",
      body: n.text.length > 140 ? `${n.text.slice(0, 140)}…` : n.text,
      href: "/",
      date: indiaDate(Date.parse(n.remindAt!)),
      tone: "accent" as const,
      roles: [me.role],
      forProfile: me.id,
    }));
}

async function getNotifications(): Promise<Notice[]> {
  const today = await getToday();
  const [dashboard, sales, parties, ageing, vehicles, balances, products, godowns, orders, transfers, cash, deliveries, suspense, purchases, policies, profiles] =
    await Promise.all([
      getDashboard(),
      getSales(),
      getParties(),
      getAgeingReport(),
      getVehicles(),
      getStockBalances(),
      getProducts(),
      getGodowns(),
      getOrders(),
      getTransfers(),
      getCashSummary(),
      getDeliveries(),
      getVehicleLoads(),
      getPurchases(),
      getPolicies(),
      getProfiles(),
    ]);
  const notices: Notice[] = [];

  // Bills waiting for the owner, and a note to whoever made them.
  for (const a of dashboard.approvals) {
    // A godown's in-charge only gets their own godowns' bills, so a bill may not be among them.
    const sale = sales.find((s) => s.id === a.id);
    if (!sale) continue;
    notices.push({ id: `approval-${a.id}`, kind: "approval", title: `Approve ${a.title}`, body: a.detail, href: a.href, date: sale.billDate, tone: "warning", roles: ["owner"] });
    if (profiles.find((p) => p.id === sale.createdBy)?.role !== "owner") {
      notices.push({
        id: `approval-wait-${a.id}`,
        kind: "approval",
        title: `${sale.partyName} sale is waiting for the owner`,
        body: "The owner adds the bill no. and prices; it posts once approved.",
        href: a.href,
        date: sale.billDate,
        tone: "neutral",
        roles: ["office", "field"],
        forProfile: sale.createdBy,
      });
    }
  }

  // Payment reminders for the office, and who to collect from for each field staff member.
  const reminderDue = ageing.filter((r) => r.dueForReminder);
  if (reminderDue.length) {
    notices.push({
      id: `reminders-${today}`,
      kind: "dues",
      title: `${reminderDue.length} ${reminderDue.length === 1 ? "party is" : "parties are"} due for a payment reminder`,
      body: `${formatINR(reminderDue.reduce((s, r) => s + r.overdue, 0))} past 7 days. Send from Ageing & reminders.`,
      href: "/money/ageing",
      date: today,
      tone: "warning",
      roles: ["owner", "office"],
    });
  }
  for (const r of ageing.filter((x) => x.overdue > 0)) {
    const staff = parties.find((p) => p.id === r.id)?.assignedTo;
    if (!staff) continue;
    const old = r.ageing["31-60"] + r.ageing["61-90"] + r.ageing["90+"];
    notices.push({
      id: `collect-${r.id}-${today}`,
      kind: "dues",
      title: `Collect from ${r.name}`,
      body: `${formatINR(r.overdue)} overdue${old ? `, ${formatINR(old)} of it over 30 days` : ""} · ${r.place}`,
      href: `/parties/${r.id}`,
      date: today,
      tone: old ? "danger" : "warning",
      roles: ["field"],
      forProfile: staff,
    });
  }

  // Vehicle papers and service.
  for (const v of vehicles.filter((x) => x.category !== "rented")) {
    for (const r of v.renewals.filter((x) => x.daysLeft <= 15)) {
      notices.push({
        id: `renewal-${v.id}-${r.doc}-${r.due}`,
        kind: "renewal",
        title: `${r.label} ${when(r.daysLeft)}`,
        body: `${v.label} · ${r.daysLeft < 0 ? `expired ${formatDate(r.due)}, renew before it goes out again` : `renew before ${formatDate(r.due)}`}`,
        href: `/fleet/${v.id}`,
        date: today,
        tone: r.daysLeft <= 3 ? "danger" : "warning",
        roles: v.driverId ? ["owner", "office", "driver"] : ["owner", "office"],
        forProfile: v.driverId,
      });
    }
    if (v.serviceDueInKm !== undefined && v.serviceDueInKm <= 500) {
      notices.push({
        id: `service-${v.id}-${v.nextServiceKm}`,
        kind: "renewal",
        title: `Service ${v.serviceDueInKm <= 0 ? "overdue" : `due in ${formatNumber(v.serviceDueInKm)} km`}`,
        body: `${v.label} · next service at ${formatNumber(v.nextServiceKm ?? 0)} km, now ${formatNumber(v.odometer)} km`,
        href: `/fleet/${v.id}`,
        date: today,
        tone: v.serviceDueInKm <= 0 ? "danger" : "warning",
        roles: v.driverId ? ["owner", "office", "driver"] : ["owner", "office"],
        forProfile: v.driverId,
      });
    }
  }

  // Low stock, one notice per godown.
  for (const g of godowns) {
    const low = balances
      .filter((b) => b.godownId === g.id)
      .map((b) => ({ ...b, product: products.find((p) => p.id === b.productId)! }))
      .filter((b) => isLowStock(b.qty, b.product.unit));
    if (!low.length) continue;
    notices.push({
      id: `stock-${g.id}-${today}`,
      kind: "stock",
      title: `Low stock at ${g.name}`,
      body: low.map((b) => `${b.product.name} ${formatNumber(b.qty)} ${b.product.unit === "bag" ? "bags" : "kg"}`).join(" · "),
      href: "/stock",
      date: today,
      tone: "warning",
      roles: ["owner", "office", "godown"],
    });
  }

  // Orders: new ones for the office to confirm, confirmed ones for the godown to load.
  for (const o of orders) {
    if (o.status === "new" || o.status === "under_review") {
      notices.push({ id: `order-new-${o.id}`, kind: "order", title: `New order from ${o.partyName}`, body: `Order ${o.orderNo}, taken by ${o.takenByName}. Confirm the rate and date.`, href: `/orders/${o.id}`, date: o.date, tone: "accent", roles: ["owner", "office"] });
    } else if (o.status === "confirmed" || o.status === "processing" || o.status === "partly_dispatched") {
      notices.push({
        id: `order-load-${o.id}-${o.status}`,
        kind: "order",
        title: `${o.status === "confirmed" ? "Load" : "Finish loading"} order ${o.orderNo}`,
        body: `${o.partyName}${o.deliverBy ? ` · deliver by ${formatShortDate(o.deliverBy)}` : ""}${o.destination ? ` · ${o.destination}` : ""}`,
        href: `/orders/${o.id}`,
        date: o.date,
        tone: "neutral",
        roles: ["godown"],
      });
    }
  }

  // Godown: company lorries that came in today (their stock is already in) and transfers on the way.
  for (const p of purchases.filter((x) => x.receivedDate === today && !x.onLorry)) {
    notices.push({ id: `arriving-${p.id}`, kind: "stock", title: `Lorry from ${p.companyName} today`, body: `Invoice ${p.invoiceNo} · ${p.lorryNo ?? "lorry"} · check the count matches the bill`, href: `/purchases/${p.id}`, date: today, tone: "accent", roles: ["godown"] });
  }
  for (const t of transfers.filter((x) => x.status === "in_transit")) {
    notices.push({ id: `transfer-${t.id}`, kind: "stock", title: `Transfer ${t.transferNo} on the way to ${t.toName}`, body: `From ${t.fromName} on ${t.vehicle}. Mark it received when it arrives.`, href: "/stock/transfers", date: t.date, tone: "neutral", roles: ["office", "godown"] });
  }
  const waiting = suspense.filter((s) => !s.assigned && !s.cancelled);
  if (waiting.length) {
    notices.push({
      id: `suspense-${waiting.map((s) => s.id).join("-")}`,
      kind: "stock",
      title: `${waiting.length} suspense ${waiting.length === 1 ? "load needs" : "loads need"} a buyer`,
      body: waiting
        .map((s) => `Load #${s.loadNo} on ${s.vehicleNo}: ${s.items.map((i) => `${formatNumber(i.qty)} ${i.unit === "bag" ? "bags" : i.unit} ${i.name}`).join(", ")}`)
        .join(" · "),
      href: "/sales/suspense",
      date: waiting[0].date,
      tone: "warning",
      roles: ["owner"],
    });
  }

  // Cash staff are carrying.
  for (const c of cash.filter((x) => x.role === "field" && x.closing > CASH_LIMIT)) {
    notices.push({ id: `cash-${c.holder}-${today}`, kind: "cash", title: `${c.name} is holding ${formatINR(c.closing)}`, body: `Above the ${formatINR(CASH_LIMIT)} limit. Ask for a handover today.`, href: `/money/cash/${c.holder}`, date: today, tone: "warning", roles: ["owner"] });
    notices.push({ id: `cash-own-${c.holder}-${today}`, kind: "cash", title: `Hand over cash today`, body: `You are holding ${formatINR(c.closing)}, above the ${formatINR(CASH_LIMIT)} limit.`, href: `/money/cash/${c.holder}`, date: today, tone: "warning", roles: ["field"], forProfile: c.holder });
  }

  // Driver: today's deliveries.
  const todays = deliveries.filter((d) => d.date === today && d.status !== "delivered");
  for (const driver of new Set(todays.map((d) => d.driverId))) {
    const mine = todays.filter((d) => d.driverId === driver);
    notices.push({ id: `deliveries-${driver}-${today}`, kind: "delivery", title: `${mine.length} ${mine.length === 1 ? "delivery" : "deliveries"} today`, body: mine.map((d) => `${d.partyName}${d.destination ? `, ${d.destination}` : ""}`).join(" · "), href: "/", date: today, tone: "accent", roles: ["driver"], forProfile: driver });
  }

  // Owner's personal dues (titles only; details stay behind the PIN).
  // Vehicle insurance is already covered above under the vehicle's papers.
  const vehiclePolicies = new Set(policies.filter((p) => p.kind === "vehicle").map((p) => p.id));
  for (const u of dashboard.upcoming.filter((x) => !vehiclePolicies.has(x.id))) {
    notices.push({ id: `personal-${u.id}-${today}`, kind: "personal", title: `${u.title} ${u.when === "overdue" ? "is overdue" : `due ${u.when}`}`, body: "Personal · open with your PIN", href: u.href, date: today, tone: u.when === "overdue" ? "danger" : "neutral", roles: ["owner"] });
  }

  const rank = { danger: 0, warning: 1, accent: 2, neutral: 3 };
  return notices.sort((a, b) => a.date.localeCompare(b.date) || rank[a.tone] - rank[b.tone]);
}
