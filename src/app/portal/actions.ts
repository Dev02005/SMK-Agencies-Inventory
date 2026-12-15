"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isCustomerSignInAllowed } from "@/lib/app-name-defaults";
import { requireCustomer } from "@/lib/auth";
import { checkCustomerPin, setCustomerPin } from "@/lib/customer-pins";
import { CUSTOMER_COOKIE, newCustomerSession } from "@/lib/customer-session";
import { revalidatePath } from "next/cache";
import { addCustomerOrder, findBuyerByMobile, getAppName, getCustomerCatalogue, getParty, type CustomerOrderInput } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { customerPinProblem } from "@/lib/password-rules";

// Wrong attempts per mobile number in the last 15 minutes, so a PIN can't be guessed by trying many.
const attempts = new Map<string, number[]>();
const ATTEMPT_LIMIT = 8;
const ATTEMPT_WINDOW = 15 * 60_000;

const slow = () => new Promise((resolve) => setTimeout(resolve, 600));

export type CustomerSignInResult = { ok: true } | { ok: false; problem: string };

/**
 * Portal sign-in: the mobile number saved on the party and their PIN. The first time, the PIN is the same mobile
 * number; once they set their own, only that works.
 */
export async function customerSignIn(mobileInput: string, pinInput: string): Promise<CustomerSignInResult> {
  const mobile = typeof mobileInput === "string" ? mobileInput.replace(/\D/g, "").slice(-10) : "";
  const pin = typeof pinInput === "string" ? pinInput.replace(/\D/g, "").slice(0, 10) : "";
  if (mobile.length !== 10) return { ok: false, problem: "Enter your 10-digit mobile number." };
  if (!pin) return { ok: false, problem: "Enter your PIN. The first time, it is your mobile number." };

  const now = Date.now();
  const recent = (attempts.get(mobile) ?? []).filter((at) => now - at < ATTEMPT_WINDOW);
  if (recent.length >= ATTEMPT_LIMIT) return { ok: false, problem: "Too many wrong tries. Please wait 15 minutes, or call us." };

  const app = await getAppName();
  if (!app.customer.access.enabled) {
    return { ok: false, problem: "Customer portal sign-in is currently turned off. Please call us." };
  }

  const party = await findBuyerByMobile(mobile);
  // Checked before whether this account is blocked, so a wrong guess never reveals that a mobile number belongs to
  // a real (if disabled) account: only someone who already has the right PIN learns that access is off.
  if (!party || !checkCustomerPin(party, pin)) {
    attempts.set(mobile, [...recent, now]);
    await slow();
    return { ok: false, problem: "That mobile number and PIN don't match an account. The first time, your PIN is your mobile number." };
  }
  if (!isCustomerSignInAllowed(party, app.customer.access)) {
    return { ok: false, problem: "Online access is not enabled for this account. Please call us." };
  }
  attempts.delete(mobile);
  const session = newCustomerSession(party.id);
  (await cookies()).set(CUSTOMER_COOKIE, session.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expires,
  });
  return { ok: true };
}

/** The first-sign-in popup: saves the party's own 6-digit PIN. */
export async function setMyPin(pinInput: string, confirmInput: string): Promise<CustomerSignInResult> {
  const { partyId } = await requireCustomer();
  const party = await getParty(partyId);
  if (!party) return { ok: false, problem: "We couldn't find your account. Please sign in again." };
  const pin = typeof pinInput === "string" ? pinInput : "";
  const problem = customerPinProblem(pin, party.mobile);
  if (problem) return { ok: false, problem };
  if (pin !== confirmInput) return { ok: false, problem: "The two PINs don't match." };
  await setCustomerPin(partyId, pin);
  return { ok: true };
}

export async function customerSignOut() {
  (await cookies()).delete(CUSTOMER_COOKIE);
  redirect("/portal/login");
}

export type PlaceOrderResult = { ok: true; orderNo: number } | { ok: false; problem: string };

/**
 * The customer places an order from the portal. Only their own account (from the sign-in), products shown to them and
 * in stock (Customer app), and
 * whole positive quantities are taken; it then waits for the admin's approval like any staff order.
 */
export async function placeOrder(input: CustomerOrderInput): Promise<PlaceOrderResult> {
  const { partyId } = await requireCustomer();
  if (!(await getParty(partyId))) return { ok: false, problem: "We couldn't find your account. Please call us." };
  const products = (await getCustomerCatalogue()).flatMap((c) => c.products).filter((p) => p.inStock);
  const lines = (Array.isArray(input?.lines) ? input.lines : [])
    .map((l) => ({ productId: String(l?.productId ?? ""), qty: Number(l?.qty) }))
    .filter((l) => products.some((p) => p.id === l.productId) && Number.isFinite(l.qty) && l.qty > 0 && l.qty <= 100000)
    .slice(0, 20);
  if (lines.length === 0) return { ok: false, problem: "Choose an item and enter how much you need." };
  const deliverBy = typeof input.deliverBy === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.deliverBy) && input.deliverBy >= todayISO() ? input.deliverBy : undefined;
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
  const order = await addCustomerOrder(partyId, { lines, deliverBy, destination: text(input.destination, 120), remarks: text(input.remarks, 300) });
  revalidatePath("/portal");
  revalidatePath("/orders");
  return { ok: true, orderNo: order.orderNo };
}
