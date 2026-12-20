"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isCustomerSignInAllowed } from "@/lib/app-name-defaults";
import { requireCustomer } from "@/lib/auth";
import { checkCustomerPin, setCustomerPin } from "@/lib/customer-pins";
import { CUSTOMER_COOKIE, newCustomerSession } from "@/lib/customer-session";
import { revalidatePath } from "next/cache";
import { addCustomerOrder, checkOrderOffer, findBuyerByMobile, getAppName, getCustomerCatalogue, getParty, type CustomerOrderInput, updateParty } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { customerPinProblem } from "@/lib/password-rules";
import { clearFailures, minutesLocked, noteFailure } from "@/lib/sign-in-limit";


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

  // 5 wrong tries stop it for 6 minutes; each try is counted before the PIN is checked (taken back if right), so
  // tries sent all at once can't slip past the limit.
  const key = `customer:${mobile}`;
  const wait = minutesLocked(key);
  if (wait) return { ok: false, problem: `Too many wrong tries. Please wait ${wait} ${wait === 1 ? "minute" : "minutes"}, or call us.` };
  noteFailure(key);

  const app = await getAppName();
  if (!app.customer.access.enabled) {
    return { ok: false, problem: "Customer portal sign-in is currently turned off. Please call us." };
  }

  const party = await findBuyerByMobile(mobile);
  // Checked before whether this account is blocked, so a wrong guess never reveals that a mobile number belongs to
  // a real (if disabled) account: only someone who already has the right PIN learns that access is off.
  if (!party || !checkCustomerPin(party, pin)) {
    await slow();
    return { ok: false, problem: "That mobile number and PIN don't match an account. The first time, your PIN is your mobile number." };
  }
  if (!isCustomerSignInAllowed(party, app.customer.access)) {
    return { ok: false, problem: "Online access is not enabled for this account. Please call us." };
  }
  clearFailures(key);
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

export type PlaceOrderResult = { ok: true; orderNo: number; orderId: string; totalAmount?: number; offer?: string } | { ok: false; problem: string };

/**
 * The customer places an order from checkout. Only their own account, active catalogue products in stock,
 * and positive quantities are accepted; calculates prices/totals and saves unique order ID with separate payment status ("unpaid").
 */
export async function placeOrder(input: CustomerOrderInput): Promise<PlaceOrderResult> {
  const { partyId } = await requireCustomer();
  const party = await getParty(partyId);
  if (!party) return { ok: false, problem: "We couldn't find your account. Please call us." };
  const products = (await getCustomerCatalogue()).flatMap((c) => c.products).filter((p) => p.inStock);
  const lines = (Array.isArray(input?.lines) ? input.lines : [])
    .map((l) => ({ productId: String(l?.productId ?? ""), qty: Number(l?.qty) }))
    .filter((l) => products.some((p) => p.id === l.productId) && Number.isFinite(l.qty) && l.qty > 0 && l.qty <= 100000)
    .slice(0, 30);
  if (lines.length === 0) return { ok: false, problem: "Your shopping cart is empty or has invalid quantities." };

  const deliverBy = typeof input.deliverBy === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.deliverBy) && input.deliverBy >= todayISO() ? input.deliverBy : undefined;
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
  const fulfilment = input.fulfilment === "collection" ? "collection" : "delivery";
  const contactName = text(input.contactName, 80) || party.name;
  const contactMobile = text(input.contactMobile, 20) || party.mobile;
  const destination = fulfilment === "collection" ? text(input.destination, 120) || "Self collection at godown" : text(input.destination, 120) || party.place;

  const offerId = typeof input.offerId === "string" && input.offerId.length < 120 ? input.offerId : undefined;
  if (offerId) {
    const problem = await checkOrderOffer(partyId, offerId, lines);
    if (problem) return { ok: false, problem: `Offer: ${problem}` };
  }

  const order = await addCustomerOrder(partyId, {
    lines,
    fulfilment,
    contactName,
    contactMobile,
    deliverBy,
    destination,
    remarks: text(input.remarks, 300),
    offerId,
  });
  revalidatePath("/portal");
  revalidatePath("/orders");
  revalidatePath("/orders/customer");
  return { ok: true, orderNo: order.orderNo, orderId: order.id, totalAmount: order.totalAmount, offer: order.offer ? `${order.offer.title}: ${order.offer.text}` : undefined };
}

/** Lets a signed-in customer update their display name, email, and place on their account. */
export async function updateMyProfile(input: { name: string; email?: string; place?: string }): Promise<CustomerSignInResult> {
  const { partyId } = await requireCustomer();
  const party = await getParty(partyId);
  if (!party) return { ok: false, problem: "We couldn't find your account. Please sign in again." };

  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
  const name = clean(input?.name, 80);
  if (name.length < 2 || !/\p{L}/u.test(name)) return { ok: false, problem: "Enter your name (at least 2 letters)." };

  const email = clean(input?.email, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, problem: "Enter a valid email address, or leave it blank." };

  const place = clean(input?.place, 80);
  const ok = await updateParty(party.id, {
    ...party,
    name,
    email: email || undefined,
    place: place || undefined,
  });
  if (!ok) return { ok: false, problem: "Could not save your details right now." };

  revalidatePath("/portal");
  revalidatePath("/parties", "layout");
  return { ok: true };
}

/** Lets a signed-in customer change their 6-digit portal PIN/password after confirming their current PIN (or mobile number). */
export async function changeMyPin(input: { currentPin: string; newPin: string; confirmPin: string }): Promise<CustomerSignInResult> {
  const { partyId } = await requireCustomer();
  const party = await getParty(partyId);
  if (!party) return { ok: false, problem: "We couldn't find your account. Please sign in again." };

  const currentPin = typeof input?.currentPin === "string" ? input.currentPin.replace(/\D/g, "").slice(0, 10) : "";
  if (!currentPin || !checkCustomerPin(party, currentPin)) {
    return { ok: false, problem: "Current PIN doesn't match (if unchanged, use your 10-digit mobile number)." };
  }
  const newPin = typeof input?.newPin === "string" ? input.newPin.trim() : "";
  const problem = customerPinProblem(newPin, party.mobile);
  if (problem) return { ok: false, problem };
  if (newPin !== (input?.confirmPin ?? "")) return { ok: false, problem: "The two new PINs don't match." };

  await setCustomerPin(partyId, newPin);
  revalidatePath("/portal");
  revalidatePath("/sysadmin");
  return { ok: true };
}
