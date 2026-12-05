import type { ExtractedInvoiceData } from "@invoice-parser/ocr";

/**
 * Business-rule checks that run after OCR. OCR confidence alone says "the
 * model is sure what it read", not "this invoice is fine": a confidently
 * read total can still disagree with its own line items, or be a second copy
 * of an invoice already paid. Any reason returned here forces human review,
 * whatever the confidence score.
 */

export type ReviewReason =
  | "missing_total"
  | "missing_invoice_number"
  | "missing_vendor"
  | "totals_mismatch"
  | "line_items_mismatch"
  | "invalid_date"
  | "due_before_issue"
  | "duplicate_invoice"
  | "unusual_amount"
  | "low_confidence";

export const REVIEW_REASON_LABELS: Record<ReviewReason, string> = {
  missing_total: "No total amount was found",
  missing_invoice_number: "No invoice number was found",
  missing_vendor: "The vendor could not be identified",
  totals_mismatch: "Subtotal plus tax does not equal the total",
  line_items_mismatch: "Line items do not add up to the subtotal",
  invalid_date: "A date could not be read",
  due_before_issue: "Due date is before the invoice date",
  duplicate_invoice: "Same vendor and invoice number as an existing invoice",
  unusual_amount: "Total is far above this vendor's usual amount",
  low_confidence: "Extraction confidence is below the auto-approve threshold",
};

export interface CheckContext {
  /** Another live invoice in the org has the same vendor and invoice number. */
  duplicateExists: boolean;
  /** Average approved total for this vendor, when there is enough history. */
  vendorAverageTotal: number | null;
}

const CENT = 0.01;

function isNum(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/** Compares in whole cents, so float noise (108.26 - 108.25 = 0.0100000000005) can't tip the result. */
function roughlyEqual(a: number, b: number, tolerance: number): boolean {
  return Math.abs(Math.round((a - b) * 100)) <= Math.round(tolerance * 100);
}

/** Parses an extracted date; returns null for anything that isn't a real calendar date. */
export function parseExtractedDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getUTCFullYear();
  if (year < 1990 || year > 2100) return null;
  return date;
}

/** Keeps only finite numbers that fit the Decimal(14,2) columns. */
export function cleanAmount(value: unknown): number | undefined {
  if (!isNum(value) || Math.abs(value) >= 1e12) return undefined;
  return Math.round(value * 100) / 100;
}

export function findReviewReasons(extraction: ExtractedInvoiceData, ctx: CheckContext): ReviewReason[] {
  const reasons: ReviewReason[] = [];
  const total = cleanAmount(extraction.totalAmount);
  const subtotal = cleanAmount(extraction.subtotal);
  const tax = cleanAmount(extraction.taxAmount);

  if (total === undefined) reasons.push("missing_total");
  if (!extraction.invoiceNumber?.trim()) reasons.push("missing_invoice_number");
  if (!extraction.vendorName?.trim()) reasons.push("missing_vendor");

  if (total !== undefined && subtotal !== undefined) {
    if (!roughlyEqual(subtotal + (tax ?? 0), total, CENT)) reasons.push("totals_mismatch");
  }

  const amounts = extraction.lineItems.map((li) => cleanAmount(li.amount));
  if (amounts.length > 0 && amounts.every((a) => a !== undefined)) {
    const lineSum = (amounts as number[]).reduce((sum, a) => sum + a, 0);
    const target = subtotal ?? (total !== undefined ? total - (tax ?? 0) : undefined);
    // Allow a cent per line for rounding.
    if (target !== undefined && !roughlyEqual(lineSum, target, CENT * Math.max(1, amounts.length))) {
      reasons.push("line_items_mismatch");
    }
  }

  const issued = parseExtractedDate(extraction.invoiceDate);
  const due = parseExtractedDate(extraction.dueDate);
  if ((extraction.invoiceDate && !issued) || (extraction.dueDate && !due)) reasons.push("invalid_date");
  if (issued && due && due.getTime() < issued.getTime()) reasons.push("due_before_issue");

  if (ctx.duplicateExists) reasons.push("duplicate_invoice");

  if (total !== undefined && ctx.vendorAverageTotal && ctx.vendorAverageTotal > 0 && total > ctx.vendorAverageTotal * 3) {
    reasons.push("unusual_amount");
  }

  return reasons;
}
