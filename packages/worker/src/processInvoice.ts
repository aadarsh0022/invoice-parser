import { prisma, InvoiceStatus } from "@invoice-parser/db";
import { getOCRProvider } from "@invoice-parser/ocr";
import { getStorageProvider } from "@invoice-parser/storage";
import { dispatchWebhookEvent } from "@invoice-parser/integrations";
import { shouldAutoApprove, normalizeVendorKey } from "./confidence";
import type { InvoiceProcessingJobData } from "./queue";

/**
 * Core pipeline: fetch the uploaded file, run OCR extraction, resolve/
 * dedupe the vendor, persist line items, and route to auto-approve or
 * human review based on confidence. Runs off the request thread so
 * uploads return immediately regardless of OCR latency.
 */
export async function processInvoiceJob(data: InvoiceProcessingJobData): Promise<void> {
  const { invoiceId, organizationId } = data;

  const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  if (invoice.organizationId !== organizationId) {
    throw new Error("Invoice does not belong to the organization on the job");
  }

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: InvoiceStatus.PROCESSING },
  });

  try {
    const storage = getStorageProvider();
    const fileBuffer = await storage.get(invoice.fileUrl.startsWith("/api/files/")
      ? decodeURIComponent(invoice.fileUrl.replace("/api/files/", ""))
      : invoice.fileUrl);

    const ocr = getOCRProvider();
    const extraction = await ocr.extract(fileBuffer, invoice.mimeType);

    let vendorId: string | undefined;
    if (extraction.vendorName) {
      const normalizedKey = normalizeVendorKey(extraction.vendorName);
      const vendor = await prisma.vendor.upsert({
        where: { organizationId_normalizedKey: { organizationId, normalizedKey } },
        update: {},
        create: {
          organizationId,
          name: extraction.vendorName,
          taxId: extraction.vendorTaxId,
          normalizedKey,
        },
      });
      vendorId = vendor.id;
    }

    const autoApprove = shouldAutoApprove(extraction.documentConfidence);
    const nextStatus = autoApprove ? InvoiceStatus.APPROVED : InvoiceStatus.NEEDS_REVIEW;

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: nextStatus,
        confidenceScore: extraction.documentConfidence,
        rawExtractionJson: extraction.raw as any,
        vendorId,
        invoiceNumber: extraction.invoiceNumber,
        invoiceDate: extraction.invoiceDate ? new Date(extraction.invoiceDate) : undefined,
        dueDate: extraction.dueDate ? new Date(extraction.dueDate) : undefined,
        currency: extraction.currency ?? "USD",
        subtotal: extraction.subtotal,
        taxAmount: extraction.taxAmount,
        totalAmount: extraction.totalAmount,
        processedAt: new Date(),
        approvedAt: autoApprove ? new Date() : undefined,
        lineItems: {
          create: extraction.lineItems.map((li) => ({
            description: li.description,
            quantity: li.quantity,
            unitPrice: li.unitPrice,
            amount: li.amount,
            confidence: li.confidence,
          })),
        },
      },
    });

    await dispatchWebhookEvent(organizationId, autoApprove ? "invoice.approved" : "invoice.needs_review", {
      invoiceId,
      confidence: extraction.documentConfidence,
    });
  } catch (err) {
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: InvoiceStatus.FAILED,
        errorMessage: err instanceof Error ? err.message : "Unknown processing error",
      },
    });
    await dispatchWebhookEvent(organizationId, "invoice.failed", { invoiceId });
    throw err;
  }
}
