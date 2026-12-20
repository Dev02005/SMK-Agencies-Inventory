import type { ChipTone } from "@/components/ui/chip";
import type { DefaultExpenseHead, OrderPaymentStatus, OrderStatus, PaymentMode, QuotationStatus, Role, SaleStatus } from "@/lib/data/types";
import type { TransportMode } from "@/lib/sales";

export const roleLabels: Record<Role, string> = {
  owner: "Owner",
  office: "Office / accounts",
  godown: "Godown in-charge",
  field: "Sales & collection",
  driver: "Driver",
  labour: "Labour",
};

export const allRoles = Object.keys(roleLabels) as Role[];


export const paymentModeLabels: Record<PaymentMode, string> = {
  cash: "Cash",
  bank: "Bank",
  // Older entries: every way through a bank reads as Bank.
  upi: "Bank",
  cheque: "Bank",
  neft: "Bank",
};

export const transportLabels: Record<TransportMode, string> = {
  FOR: "FOR · our lorry",
  EX: "EX · customer's vehicle",
  RENT: "Rent · hired vehicle",
};

/** "Bill #1234", or "Sale request" while the sale waits for the owner to give it a bill no. and prices. */
export const billName = (sale: { billNo?: number }) => (sale.billNo ? `Bill #${sale.billNo}` : "Sale request");

export const saleStatus: Record<SaleStatus, { label: string; tone: ChipTone }> = {
  saved: { label: "Saved", tone: "good" },
  pending_approval: { label: "Waiting approval", tone: "warning" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

/** Built-in expense heads (customizable in Settings › Expense heads). */
export const expenseHeadLabels: Record<DefaultExpenseHead, string> & Record<string, string> = {
  rent: "Rent",
  salary: "Salary",
  driver: "Driver payment",
  fuel: "Fuel",
  loading: "Loading / unloading",
  vehicle_repair: "Vehicle repair",
  electricity: "Electricity",
  office: "Office",
  other: "Other",
};

export const expenseHeadLabel = (head: string, labels: Record<string, string> = expenseHeadLabels): string =>
  labels[head] ?? expenseHeadLabels[head] ?? head;

export const orderStatus: Record<OrderStatus, { label: string; tone: ChipTone }> = {
  new: { label: "New", tone: "warning" },
  under_review: { label: "Under Review", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "accent" },
  processing: { label: "Processing", tone: "accent" },
  partly_dispatched: { label: "Part sent", tone: "warning" },
  dispatched: { label: "Dispatched", tone: "good" },
  completed: { label: "Completed", tone: "good" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const orderPaymentStatus: Record<OrderPaymentStatus, { label: string; tone: ChipTone }> = {
  unpaid: { label: "Unpaid", tone: "warning" },
  partial: { label: "Part Paid", tone: "accent" },
  paid: { label: "Paid", tone: "good" },
};

export const quotationStatus: Record<QuotationStatus, { label: string; tone: ChipTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent", tone: "accent" },
  accepted: { label: "Accepted", tone: "good" },
  expired: { label: "Expired", tone: "danger" },
};
