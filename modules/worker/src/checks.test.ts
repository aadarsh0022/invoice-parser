import { describe, expect, it } from "vitest";
import type { ExtractedInvoiceData } from "@invoice-parser/ocr";
import { cleanAmount, findReviewReasons, parseExtractedDate } from "./checks";

const clean: ExtractedInvoiceData = {
  vendorName: "Acme Supplies",
  invoiceNumber: "INV-1001",
  invoiceDate: "2026-03-01",
  dueDate: "2026-03-31",
  currency: "USD",
  subtotal: 100,
  taxAmount: 8.25,
  totalAmount: 108.25,
  lineItems: [
    { description: "Widgets", amount: 60, confidence: 0.95 },
    { description: "Gadgets", amount: 40, confidence: 0.95 },
  ],
  documentConfidence: 0.95,
  raw: {},
};
const noHistory = { duplicateExists: false, vendorAverageTotal: null };

describe("findReviewReasons", () => {
  it("passes a consistent invoice", () => {
    expect(findReviewReasons(clean, noHistory)).toEqual([]);
  });

  it("flags subtotal + tax that doesn't match the total", () => {
    expect(findReviewReasons({ ...clean, totalAmount: 118.25 }, noHistory)).toContain("totals_mismatch");
  });

  it("tolerates a one-cent rounding difference", () => {
    expect(findReviewReasons({ ...clean, totalAmount: 108.26 }, noHistory)).not.toContain("totals_mismatch");
  });

  it("flags line items that don't add up", () => {
    const lineItems = [{ description: "Widgets", amount: 60, confidence: 0.9 }];
    expect(findReviewReasons({ ...clean, lineItems }, noHistory)).toContain("line_items_mismatch");
  });

  it("flags missing key fields", () => {
    const reasons = findReviewReasons(
      { ...clean, totalAmount: undefined, invoiceNumber: " ", vendorName: undefined },
      noHistory
    );
    expect(reasons).toEqual(expect.arrayContaining(["missing_total", "missing_invoice_number", "missing_vendor"]));
  });

  it("flags unreadable dates and a due date before the issue date", () => {
    expect(findReviewReasons({ ...clean, invoiceDate: "31/31/2026" }, noHistory)).toContain("invalid_date");
    expect(findReviewReasons({ ...clean, dueDate: "2026-02-01" }, noHistory)).toContain("due_before_issue");
  });

  it("flags duplicates and unusually large amounts", () => {
    expect(findReviewReasons(clean, { duplicateExists: true, vendorAverageTotal: null })).toContain("duplicate_invoice");
    expect(findReviewReasons(clean, { duplicateExists: false, vendorAverageTotal: 20 })).toContain("unusual_amount");
    expect(findReviewReasons(clean, { duplicateExists: false, vendorAverageTotal: 100 })).not.toContain("unusual_amount");
  });
});

describe("parseExtractedDate", () => {
  it("accepts real dates and rejects junk", () => {
    expect(parseExtractedDate("2026-03-01")?.toISOString().slice(0, 10)).toBe("2026-03-01");
    expect(parseExtractedDate("not a date")).toBeNull();
    expect(parseExtractedDate("0001-01-01")).toBeNull();
    expect(parseExtractedDate(undefined)).toBeNull();
  });
});

describe("cleanAmount", () => {
  it("rounds to cents and drops values that can't be stored", () => {
    expect(cleanAmount(10.006)).toBe(10.01);
    expect(cleanAmount(99.994)).toBe(99.99);
    expect(cleanAmount(Number.NaN)).toBeUndefined();
    expect(cleanAmount(1e13)).toBeUndefined();
    expect(cleanAmount("12" as unknown)).toBeUndefined();
  });
});
