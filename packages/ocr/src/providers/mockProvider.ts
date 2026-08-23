import type { ExtractedInvoiceData, OCRProvider } from "../types";

// Used when OCR_PROVIDER isn't set to document-ai, so the pipeline runs without a GCP account.
export class MockOCRProvider implements OCRProvider {
  readonly name = "mock";

  async extract(fileBuffer: Buffer, _mimeType: string): Promise<ExtractedInvoiceData> {
    // vary confidence by file size so both auto-approve and needs-review paths show up in the demo
    const seed = fileBuffer.length % 100;
    const documentConfidence = 0.6 + (seed / 100) * 0.39;

    const unitPrice = 42.5;
    const quantity = 3;

    return {
      vendorName: "Acme Supplies Inc.",
      vendorTaxId: "12-3456789",
      invoiceNumber: `INV-${1000 + seed}`,
      invoiceDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10),
      currency: "USD",
      subtotal: unitPrice * quantity,
      taxAmount: Number((unitPrice * quantity * 0.08).toFixed(2)),
      totalAmount: Number((unitPrice * quantity * 1.08).toFixed(2)),
      lineItems: [
        {
          description: "Office supplies - bulk order",
          quantity,
          unitPrice,
          amount: unitPrice * quantity,
          confidence: documentConfidence,
        },
      ],
      documentConfidence,
      raw: { mock: true, note: "MockOCRProvider - no real OCR performed" },
    };
  }
}
