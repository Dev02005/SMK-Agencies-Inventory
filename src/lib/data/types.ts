/**
 * App-side shapes of the database tables in supabase/migrations.
 * Screens only ever see these types; where the records are kept is up to src/lib/data alone.
 */
import type { TransportMode, Unit } from "@/lib/sales";
export type { TransportMode, Unit };

export type Role = "owner" | "office" | "godown" | "field" | "driver";
/** cash, company (supplier) and lorry_owner are fixed; any other value is a party type from the saved list (lib/party-kinds). */
export type PartyKind = "cash" | "company" | "lorry_owner" | (string & {});
/** How money moved: cash or bank. "upi", "cheque" and "neft" are older entries, shown as Bank everywhere. */
export type PaymentMode = "cash" | "bank" | "upi" | "cheque" | "neft";
export type SaleStatus = "saved" | "pending_approval" | "cancelled";
export type StockSource = "godown" | "lorry" | "van";

export type Firm = {
  id: string;
  name: string;
  gstin: string;
  address: string;
  phone: string;
  /** The one firm sales are billed from; purchases can be in any firm. */
  primary: boolean;
  /** The business bank account printed on this firm's quotations (Settings › Firm details). */
  quoteBankId?: string;
  /** The firm's own logo, uploaded in Settings › Firm details (an image data URL); served at /firm-logo/{id}. */
  logo?: string;
  /** Changes with each new logo, so pages and PDFs load the new one at once. */
  logoVersion?: string;
};
export type Godown = {
  id: string;
  name: string;
  place: string;
  /** Our own godown; the others are the cement companies' godowns where our stock is kept. */
  own?: boolean;
  /** Profile ids of the staff who look after it (supports multiple in-charges). */
  inCharge?: string[];
  /** Specific product IDs linked to this godown. */
  productIds?: string[];
  /** When true, all products in catalog are allowed (standard for own godowns). */
  linkAllProducts?: boolean;
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

export type Product = {
  id: string;
  name: string;
  brand: string;
  /** The type within the brand, e.g. OPC, PPC, TMT 8 mm. */
  variant?: string;
  category: "cement" | "steel" | string;
  unit: Unit;
  active: boolean;
  /** Optional picture of the product (data URL or image URL). */
  image?: string;
  /** Kept off the customer's page (Customer app). Staff screens still list it; `active` is what takes it out of use everywhere. */
  hidden?: boolean;
  /** The price customers see in the portal, per unit (Customer app). Unset: "Ask for price". Bills are still priced by the owner. */
  price?: number;
  /** In stock or out of stock for customers: set by hand ("in", "out") or from the godown stock ("auto"). Unset means in stock. */
  stock?: ProductStock;
  /** A short line for customers under the name, like "53 grade, 50 kg bag". */
  note?: string;
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

export type ProductStock = "in" | "out" | "auto";

export type Profile = {
  id: string;
  fullName: string;
  initials: string;
  mobile: string;
  /** Optional; they can sign in with this instead of their mobile number. */
  email?: string;
  role: Role;
  /** Optional explicit screen path overrides (when unset, the role's defaults apply). */
  accessPaths?: string[];
  active: boolean;
  /** Set when they have a profile photo (Settings › Account); changes with each new photo, served at /profile-photo/{id}. */
  photoVersion?: string;
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

export type Party = {
  id: string;
  name: string;
  kind: PartyKind;
  /** The area (village or town) the party is in; one of its region's areas when it has a region. */
  place?: string;
  /** The region (Settings › Lists › Regions) the party is in, by name. */
  region?: string;
  mobile?: string;
  email?: string;
  gstin?: string;
  /** Null = no credit (walk-in cash customer, or a supplier). */
  creditLimit: number | null;
  /** Signed: positive = they owe us (Dr), negative = we owe them (Cr). */
  openingBalance: number;
  assignedTo?: string;
  /** For a supplier: the brands it sells, so a purchase from it offers only those. */
  brands?: string[];
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

export type SaleLine = { productId: string; qty: number; rate: number };

/** A charge added to a bill with its own name: Hamali ₹500, Loading ₹200… */
export type BillCharge = { name: string; amount: number };

export type Sale = {
  id: string;
  /** Billed from a suspense load (Sales › Suspense loads): that load's id. */
  suspenseLoadId?: string;
  /** Which of the owner's firms the bill is under; the main (first) firm when missing. */
  firmId?: string;
  /** Given by the owner when the sale is approved (with the prices); a sale waiting for approval has none. */
  billNo?: number;
  partyId: string;
  billDate: string;
  receivedDate?: string;
  source: StockSource;
  godownId?: string;
  vehicleNo?: string;
  transportMode: TransportMode;
  /** FOR or RENT: the vehicle from Fleet that took the goods; each such sale counts as one trip. */
  vehicleId?: string;
  /** FOR: our driver on this trip (a staff id). */
  driverId?: string;
  /** RENT: the rented vehicle's own driver on this trip. */
  rentDriver?: { name: string; mobile?: string };
  /** RENT: freight per bag paid to the rented vehicle, and this trip's freight (bags × rate). Never on the bill. */
  freightPerBag?: number;
  freight?: number;
  /** The vehicle's own costs on this trip (Toll, Hamali…): ours, never on the bill. */
  vehicleCosts?: BillCharge[];
  transportCharge: number;
  unloadingCharge: number;
  /** The total of `charges` (or, on older bills, one unnamed "Other charges" amount). */
  otherCharge: number;
  /** Charges added to the bill, each with its own name; their total is `otherCharge`. */
  charges?: BillCharge[];
  discountAmount: number;
  subtotal: number;
  total: number;
  destination?: string;
  paperMemo?: string;
  remarks?: string;
  status: SaleStatus;
  overrideReason?: string;
  createdBy: string;
  lines: SaleLine[];
  /** Mock data (lib/data/mock.ts): shown with a Sample chip, never saved. */
  sample?: true;
  /** The made-up customer a sample bill is for. */
  samplePartyName?: string;
};

export type Receipt = {
  id: string;
  receiptNo: number;
  partyId: string;
  date: string;
  amount: number;
  mode: PaymentMode;
  reference?: string;
  collectedBy?: string;
  remarks?: string;
  bankAccountId?: string;
  bankName?: string;
  bankAccountNo?: string;
  bankIfsc?: string;
  bankBranch?: string;
  firmId?: string;
  firmName?: string;
};

/** Money we pay out to a supplier company or lorry owner. */
export type Payment = {
  id: string;
  paymentNo: number;
  partyId: string;
  date: string;
  amount: number;
  mode: PaymentMode;
  reference?: string;
  remarks?: string;
  bankAccountId?: string;
  bankName?: string;
  bankAccountNo?: string;
  bankIfsc?: string;
  bankBranch?: string;
  firmId?: string;
  firmName?: string;
  /** Cash only: the employee who paid it out; none means it was paid at the office. */
  paidBy?: string;
};

export type Purchase = {
  id: string;
  /** Which of the owner's firms bought it; the primary firm when missing. */
  firmId?: string;
  purchaseNo: number;
  companyId: string;
  invoiceNo: string;
  invoiceDate: string;
  receivedDate: string;
  lorryNo: string;
  /** Empty when the load stays on the lorry and is sold from there (see onLorry). */
  godownId: string;
  /** Sold straight off the lorry without unloading into a godown. */
  onLorry?: boolean;
  /** The truck driver's mobile number (10 digits). */
  driverMobile?: string;
  /** The physical invoice paper is kept with us. */
  invoicePaperKept?: boolean;
  /** Unloading is charged for this lorry. */
  unloadingCharges?: boolean;
  /** A lorry sold off the truck, once sold out: when, and what it sold for. */
  soldOut?: { on: string; value: number; notes?: string };
  lines: { productId: string; qty: number; rate: number }[];
  /** Optional: cement bags that came torn or clotted, per item (a note; the stock counts every bag). */
  damaged?: { productId: string; torn: number; clotted: number }[];
  total: number;
  /**
   * pending_approval: saved by staff, waiting for an admin; it adds no stock and doesn't count in the company's
   * account until approved. Left out once approved (older purchases never had it).
   */
  status?: "pending_approval";
  /** Who saved it, and the admin who approved it. */
  createdBy?: string;
  approvedBy?: string;
};

export type QuotationStatus = "draft" | "sent" | "accepted" | "expired";

export type Quotation = {
  id: string;
  /** Which of the owner's firms it is from (its letterhead and bank); the primary firm when missing. */
  firmId?: string;
  quoteNo: string;
  date: string;
  clientName: string;
  clientGstin?: string;
  site?: string;
  contact?: string;
  email?: string;
  lines: { productId: string; description: string; qty: number; qtyLabel: string; rate: number }[];
  /** Extra costs named on the quotation (Loading, Transport…), added to the grand total. */
  charges?: BillCharge[];
  terms: string[];
  status: QuotationStatus;
  /** The party it was written for, when picked from the list (needed to show it in their portal account). */
  partyId?: string;
  /** When it was last sent on WhatsApp as a PDF. */
  whatsappSentAt?: string;
  /** When it was put in the client's portal account; unset when taken back. */
  portalSharedAt?: string;
};

export type LedgerEntry = {
  date: string;
  kind: "opening" | "sale" | "receipt" | "purchase" | "payment" | "freight" | "debit_note";
  ref: string;
  href?: string;
  narration: string;
  debit: number;
  credit: number;
  /** Running balance after this entry; positive = Dr. */
  balance: number;
};

/**
 * A debit note: an amount the owner adds to a party's account apart from any sale, for any kind of charge (a bounced
 * cheque, unloading, interest, damages). It raises what the party owes, like a bill without items.
 */
export type DebitNote = {
  id: string;
  noteNo: number;
  date: string;
  partyId: string;
  /** What it is for, in a few words ("Bounced cheque charges"). */
  head: string;
  amount: number;
  note?: string;
  createdBy?: string;
  /**
   * "customer" (left out on older notes): an extra amount a customer owes us. "supplier": a credit note a supplier
   * gave us, which brings down what we owe them. Both go on the party's ledger as a debit; set from the party's type.
   */
  kind?: "customer" | "supplier";
};

export type StockMovement = {
  id: string;
  date: string;
  productId: string;
  godownId: string;
  qty: number;
  /** "inward": stock that came in on a purchase. */
  kind: "opening" | "inward" | "sale" | "transfer" | "suspense";
  ref: string;
  /** The sale that took this stock out (sales saved since bill editing came in). */
  saleId?: string;
  /** Bags noted torn or clotted on the purchase: kept out of the good stock, each kind its own line ("Maha PPC (Torn)"). */
  damaged?: boolean;
  /** Which kind, on bags saved since torn and clotted were kept apart; older damaged bags have none ("Damaged"). */
  damage?: "torn" | "clotted";
};

export type Ageing = { "0-7": number; "8-30": number; "31-60": number; "61-90": number; "90+": number };

// ── Phase 2: money ───────────────────────────────────────────────────────────

/** "office" is the admin (not counted: there is no office cash box); "bank:<id>" a bank; anything else is a profile id. */
export type CashHolder = string;

/**
 * Cash moved from one holder to another (Money › Cash & expenses): given to a driver, taken back, submitted to the office
 * or deposited in a bank ("bank:<id>"). `from` "admin" is new cash an admin put in from outside the books.
 */
export type CashHandover = {
  id: string;
  /** Running number, shown as "Cash #12". */
  handoverNo?: number;
  date: string;
  from: CashHolder;
  to: CashHolder;
  amount: number;
  note?: string;
  /** Who recorded it (profile id) and when, for the trail. */
  by?: string;
  at?: string;
};

/** What a staff member physically counted at day end, compared with the expected closing. */
export type CashCount = { holder: CashHolder; date: string; counted: number };

export type DefaultExpenseHead =
  | "rent"
  | "salary"
  | "driver"
  | "fuel"
  | "loading"
  | "vehicle_repair"
  | "electricity"
  | "office"
  | "other";

export type ExpenseHead = DefaultExpenseHead | (string & {});

export type Expense = {
  id: string;
  expenseNo: number;
  date: string;
  head: ExpenseHead;
  amount: number;
  /** "cash" = from someone's cash in hand (paidBy); otherwise a bank account id. */
  paidFrom: "cash" | string;
  paidBy?: CashHolder;
  tag?: { kind: "vehicle" | "employee" | "godown"; label: string };
  description: string;
  hasPhoto: boolean;
  /**
   * An expense a manager records from staff cash waits for the admin: "pending" doesn't count anywhere yet,
   * "rejected" never does. None (or "approved") counts: the admin's and the office's own are approved as they're saved.
   */
  status?: "pending" | "approved" | "rejected";
  /** Who recorded it, and who approved or rejected it and when (with the reason for a rejection). */
  by?: string;
  decidedBy?: string;
  decidedAt?: string;
  rejectReason?: string;
};


/**
 * A company lorry bought to sell straight off the truck. It is sold as a whole, not bill by bill: once it is sold
 * out the owner updates it with what it sold for, and is reminded when that update is late.
 */
export type Lorry = {
  id: string;
  /** Which of the owner's firms bought it. */
  firmId?: string;
  companyId: string;
  companyName: string;
  lorryNo: string;
  /** The truck driver's mobile number (10 digits). */
  driverMobile?: string;
  invoiceNo?: string;
  /** YYYY-MM-DD: the purchase date; selling starts then. */
  invoiceDate: string;
  /** YYYY-MM-DD: the day the truck arrived (not before the invoice date). */
  receivedOn?: string;
  invoicePaperKept: boolean;
  unloadingCharges: boolean;
  /** What came on it: bags of cement, kg of steel. */
  lines: { productId: string; qty: number }[];
  /** Optional: cement bags that came torn or clotted, per item. */
  damaged?: { productId: string; torn: number; clotted: number }[];
  /** The total on the company's invoice. */
  invoiceValue?: number;
  /**
   * What has been sold from it so far, as the owner updates it (Sales › Lorry sales › Update): the bags (or kg) sold
   * of each item, our sale bill's number and total invoice value, and charges received.
   */
  sale?: {
    lines: { productId: string; qty: number }[];
    /** Each sale bill from the lorry: its number, who bought, how much of each item and its amount. `lines` is their total, `invoiceValue` their amounts added up. */
    bills?: {
      date?: string;
      billNo: string;
      partyId?: string;
      soldTo?: string;
      cashName?: string;
      cashMobile?: string;
      place?: string;
      lines: { productId: string; qty: number }[];
      amount: number;
    }[];
    /** Before bills: where it sold, place by place. Read only, to open older updates as bills. */
    drops?: { place: string; lines: { productId: string; qty: number }[] }[];
    /** Other charges received, each with its name; `other` is their total. */
    others?: { name: string; amount: number }[];
    invoiceNo?: string;
    invoiceValue: number;
    unloading?: number;
    other?: number;
    notes?: string;
    updatedOn: string;
  };
  /** Set once it is sold out: the day, and the total sale value. */
  sold?: { on: string; value: number; notes?: string };
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

export type BankAccount = {
  id: string;
  bank: string;
  name: string;
  accountNo: string;
  scope: "business" | "personal";
  openingBalance: number;
  /** Which of the owner's firms the account belongs to (business accounts). */
  firmId?: string;
  ifsc?: string;
  branch?: string;
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

export type BankEntry = {
  id: string;
  accountId: string;
  date: string;
  /** Positive = money in, negative = money out. */
  amount: number;
  description: string;
  href?: string;
  /** UTR, cheque number or bank transaction id. */
  ref?: string;
  /** Read from a bank statement, or added by hand on the bank page. */
  source?: "statement" | "manual";
};

export type Reminder = {
  id: string;
  partyId: string;
  date: string;
  channel: "whatsapp" | "sms";
  amount: number;
  status: "delivered" | "read" | "failed";
};

// ── Phase 2: personal (owner only) ───────────────────────────────────────────

/** An uploaded file kept with a record (a PDF or photo); the bytes are stored apart, by id (lib/data/files.ts). */
export type Attachment = { id: string; name: string; type: string; size: number };

export type Chit = {
  id: string;
  organiser: string;
  chitNo: string;
  scope: "business" | "personal";
  totalValue: number;
  months: number;
  instalment: number;
  startDate: string;
  dueDay: number;
  /** Instalments paid before the chit was added to the app. */
  paidMonths: number;
  /** What was paid on those, when it wasn't the full instalment each time. */
  paidBefore?: number;
  lifted?: { month: number; amount: number; date: string };
  /** Instalments recorded in the app: which month, the day paid and what was paid (often less than the full instalment once the dividend is taken off). */
  payments?: { month: number; date: string; amount: number }[];
  /** Chit papers: the agreement, receipts. */
  files?: Attachment[];
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

export type Rental = {
  id: string;
  property: string;
  direction: "received" | "paid";
  counterparty: string;
  monthlyRent: number;
  advance: number;
  dueDay: number;
  agreementEnd: string;
  /** Last month fully paid, "YYYY-MM". */
  paidThrough: string;
  scope: "business" | "personal";
  /** The tenant's or owner's mobile number. */
  phone?: string;
  /** Rent recorded in the app, one entry per month. */
  payments?: { month: string; date: string; amount: number }[];
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

/**
 * One insurance policy, or something bought (a TV, fridge, laptop, AC) whose warranty or insurance runs out: saved
 * from Personal › Insurance. A one-time cover has no premium to pay; its nextDue is the day the cover ends.
 */
export type InsurancePolicy = {
  id: string;
  kind: "life" | "health" | "vehicle" | "property" | "electronics" | "other";
  /** The policy's name, or the item bought ("Samsung 55-inch TV"). */
  title: string;
  /** The insurance company; for electronics the shop it was bought from. */
  insurer: string;
  /** The policy number; for electronics the serial or invoice number. */
  policyNo: string;
  /** The premium each time; 0 when there is none (a warranty). */
  premium: number;
  frequency: "yearly" | "half-yearly" | "monthly" | "one-time";
  /** The next premium due; for a one-time cover, the day it ends. The reminder counts down to this day. */
  nextDue: string;
  /** The cover; for electronics the price paid. */
  sumAssured: number;
  /** Electronics: the day it was bought. */
  boughtOn?: string;
  /** When the policy ends altogether (premium policies), if known. */
  endsOn?: string;
  scope?: "business" | "personal";
  note?: string;
  /** The policy papers, or the warranty card and invoice. */
  files?: Attachment[];
};

/** Personal › Documents: an agreement, RC, ID or receipt, with its file and, if it has one, the day it expires. */
export type VaultDocument = { id: string; title: string; kind: string; file?: Attachment; expires?: string; note?: string; addedOn: string };

// ── Phase 3: field team and orders ───────────────────────────────────────────

export type EmployeeDetails = {
  profileId: string;
  designation: string;
  joinedOn: string;
  monthlySalary: number;
  areas: string[];
  vehicle?: string;
};

export type VisitPurpose = "collection" | "order" | "new_party" | "complaint";
export type VisitStatus = "planned" | "completed" | "postponed" | "cancelled";

export type TourVisit = {
  id: string;
  profileId: string;
  date: string;
  /** Existing party, or a prospect name for a new-party visit. */
  partyId?: string;
  prospect?: string;
  place: string;
  purpose: VisitPurpose;
  status: VisitStatus;
  outcome?: string;
  nextAction?: string;
};

export type StaffTarget = { profileId: string; month: string; sales: number; collections: number };

export type Loan = {
  id: string;
  profileId: string;
  kind: "loan" | "advance";
  amount: number;
  date: string;
  emi: number;
  repayments: { date: string; amount: number; via: "salary" | "cash" }[];
  note?: string;
};

export type SalarySlip = {
  profileId: string;
  month: string;
  gross: number;
  loanDeduction: number;
  net: number;
  paidOn?: string;
};

export type OrderStatus =
  | "new"
  | "under_review"
  | "confirmed"
  | "processing"
  | "partly_dispatched"
  | "dispatched"
  | "completed"
  | "cancelled";

export type OrderPaymentStatus = "unpaid" | "partial" | "paid";

export type OrderLine = { productId: string; qty: number; rate?: number; amount?: number };

export const isOpenOrderStatus = (status: OrderStatus): boolean =>
  status !== "dispatched" && status !== "completed" && status !== "cancelled";

export type Order = {
  id: string;
  orderNo: number;
  partyId: string;
  date: string;
  /** customer: placed by the customer in the portal (takenBy is then their party id). */
  source: "staff" | "phone" | "sub_dealer" | "customer";
  /** Who placed it: the signed-in staff member's id, or the customer's party id for a portal order. */
  takenBy: string;
  /** Customer checkout choice: delivery to site/address or self-collection at godown. */
  fulfilment?: "delivery" | "collection";
  contactName?: string;
  contactMobile?: string;
  deliverBy?: string;
  destination?: string;
  /** The godown it is loaded from; only that godown's in-charges see the order. */
  godownId?: string;
  lines: OrderLine[];
  /** Computed order total from item prices at checkout (sum of priced line amounts). */
  totalAmount?: number;
  /** Bills raised against this order, in the order they were dispatched. */
  saleIds: string[];
  /** Extra charges named on the order (Hamali, Loading…), carried to the bill when it is made. */
  charges?: BillCharge[];
  status: OrderStatus;
  /** Separate offline payment tracking controlled by authorized staff in the admin panel. */
  paymentStatus?: OrderPaymentStatus;
  paidAmount?: number;
  paymentRef?: string;
  paymentUpdatedAt?: string;
  remarks?: string;
  /** The customer app offer the customer chose for this order (Customer app › Offers), as it read when they ordered. */
  offer?: { id: string; title: string; text: string };
};

/** What an offer gives: a percent or rupees off, an item free, extra loyalty points, or anything else in words. */
export type OfferKind = "percent" | "amount" | "free_item" | "points" | "custom";

/**
 * An offer on the customer app (Customer app › Offers), made by the owner: what it gives, from which day to which
 * day, on which products and how much in one order, for whom, and how many times it can be used.
 */
export type Offer = {
  id: string;
  title: string;
  /** More words shown under the title (terms, how it is given). */
  details?: string;
  kind: OfferKind;
  /** percent: % off; amount: ₹ off; points: extra points. */
  value?: number;
  /** free_item: what is given free, in words ("1 bag of OPC 53"). */
  freeItem?: string;
  /** In one order: at least this many units (bags, tonnes…) of the offer's products. */
  minQty?: number;
  /** In one order: at least this much in rupees. */
  minValue?: number;
  /** Only on these products; none means any product. */
  productIds?: string[];
  /** First and last day it runs (YYYY-MM-DD). */
  from: string;
  to: string;
  /** Party types it is for (customer, sub_dealer, mason…); none means every customer. */
  kinds?: string[];
  /** Only these customers; when set, types are not looked at. */
  partyIds?: string[];
  /** How many orders in all can use it; none means no limit. */
  maxUses?: number;
  /** How many orders one customer can use it on; none means no limit. */
  perCustomer?: number;
  /** Shown on the customer app; a hidden offer can't be used. */
  shown: boolean;
  createdAt: string;
};

/** How customers earn loyalty points on the customer app, and what a point is worth (Customer app › Loyalty). */
export type LoyaltySettings = {
  /** Off: orders earn no points (points already earned stay). */
  enabled: boolean;
  /** Points for every order placed on the customer app. */
  pointsPerOrder: number;
  /** And `points` for every ₹`every` of the order's value. */
  perAmount?: { points: number; every: number };
  /** Rupees one point is worth when it is used. */
  pointValue?: number;
  /** The fewest points a customer can use at once. */
  minRedeem?: number;
  /** A line shown to customers beside their points. */
  note?: string;
};

/** A prospective customer a staff member found in the field (Leads). The owner reviews it and converts it to a party. */
export type Lead = {
  id: string;
  date: string;
  name: string;
  place?: string;
  mobile?: string;
  /** What kind of party this might become (a saved party type, or "company" for a supplier lead). */
  kind?: string;
  notes?: string;
  /** A JPEG data URL, shrunk in the browser; optional. */
  photo?: string;
  /** The staff member who logged it. */
  loggedBy: string;
  /** Where they stood when they punched it, a required step before the lead can be saved. */
  lat: number;
  lng: number;
  /** The product categories they are interested in (cement, steel, any category added later). */
  interests?: string[];
  /** Items they asked for, with how much (optional), picked like a sale's items. */
  items?: { productId: string; qty: number }[];
  status: "open" | "converted";
  /** Set once the owner converts it to a real party. */
  convertedPartyId?: string;
};

// ── Phase 4: stock movement and fleet ────────────────────────────────────────

/**
 * Self transfer: our own stock moved from one of our godowns to another. It leaves `from` on `date` and joins `to`
 * when marked received (`receivedOn`). No money moves.
 */
export type StockTransfer = {
  id: string;
  transferNo: number;
  date: string;
  /** Godown ids. */
  from: string;
  to: string;
  vehicle: string;
  lines: { productId: string; qty: number }[];
  status: "in_transit" | "received";
  receivedOn?: string;
  note?: string;
  createdBy?: string;
};

/**
 * Transfer to others: stock handed over to someone outside the firm (another dealer, a friend's shop) that is not a
 * sale. It leaves the godown's count for good on `date`; there is no bill, no amount and no change to anyone's balance.
 */
export type StockOut = {
  id: string;
  outNo: number;
  date: string;
  godownId: string;
  /** A saved party, when picked from the list; otherwise only `toName`. */
  partyId?: string;
  /** Who took it: the party's name, or the name typed in. */
  toName: string;
  place?: string;
  vehicle?: string;
  lines: { productId: string; qty: number }[];
  note?: string;
  createdBy?: string;
};

/**
 * Sales › Suspense loads: goods put on one of our own vehicles or a rented one before the buyer is known, like a cart.
 * The stock leaves the godown when it is loaded; later the load is picked in New sale and billed to whoever takes it
 * (or cancelled, and the stock goes back).
 */
export type VehicleLoad = {
  id: string;
  /** 1, 2, 3… in the order they are loaded. */
  loadNo: number;
  date: string;
  godownId: string;
  /** One of our vehicles or a rented one, from Fleet; vehicleNo is shown either way. */
  vehicleId?: string;
  vehicleNo: string;
  rented: boolean;
  driver?: { name: string; mobile?: string };
  lines: { productId: string; qty: number }[];
  note?: string;
  createdBy: string;
  assigned?: { partyId: string; saleId: string; date: string };
  cancelled?: { date: string };
  /** Mock data (lib/data/mock.ts): shown with a Sample chip, never saved. */
  sample?: true;
  /** The made-up customer a sample load was billed to. */
  samplePartyName?: string;
};

export type VehicleKind = "van" | "lorry" | "car" | "bike";

export type Vehicle = {
  id: string;
  number: string;
  kind: VehicleKind;
  /** Own (FOR deliveries), kept at a godown, or rented from a lorry owner. */
  category: "own" | "godown" | "rented";
  model: string;
  capacityMT?: number;
  driverId?: string;
  /** A rented vehicle's own driver (not one of our staff): chosen with the vehicle on a Rent delivery. */
  rentDriver?: { name: string; mobile?: string };
  ownerPartyId?: string;
  odometer: number;
  nextServiceKm: number;
  documents: { insurance?: string; tax?: string; pollution?: string; fitness?: string; permit?: string };
  tyresChangedOn?: string;
  gps?: { lat: number; lng: number; updatedAt: string; status: "moving" | "stopped" | "offline"; speedKmh: number; place: string };
  /** Saved in the firm's records (every record is; kept for the screens that check it). */
  original?: boolean;
};

export type ServiceRecord = {
  id: string;
  vehicleId: string;
  date: string;
  kind: "service" | "oil" | "tyres" | "brakes" | "battery" | "repair";
  odometer: number;
  cost: number;
  garage: string;
  notes?: string;
};


export type Trip = {
  id: string;
  date: string;
  vehicleId: string;
  driverId?: string;
  saleIds: string[];
  startKm: number;
  endKm?: number;
  status: "planned" | "on_the_way" | "completed";
};

export type Delivery = {
  id: string;
  saleId: string;
  date: string;
  vehicle: string;
  driverId: string;
  status: "loaded" | "on_the_way" | "delivered";
  time?: string;
};

// ── Phase 5: reminder messages ───────────────────────────────────────────────

export type ReminderTemplate = {
  id: string;
  name: string;
  /** When the scheduler uses it. */
  stage: "first" | "repeat" | "final" | "thanks";
  channel: "whatsapp" | "sms";
  language: "en" | "te";
  body: string;
  active: boolean;
};

export type ReminderRules = {
  firstAfterDays: number;
  repeatEveryDays: number;
  stopAfter: number;
  sendAt: string;
  skipSundays: boolean;
  smsIfWhatsappFails: boolean;
  /** Parties owing less than this are not reminded. */
  minimumAmount: number;
};
