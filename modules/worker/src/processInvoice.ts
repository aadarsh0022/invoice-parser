import { prisma, InvoiceStatus } from "@invoice-parser/db";
import { getOCRProvider } from "@invoice-parser/ocr";
import { getStorageProvider } from "@invoice-parser/storage";
import { dispatchWebhookEvent } from "@invoice-parser/integrations";
import { shouldAutoApprove, normalizeVendorKey } from "./confidence";
import { cleanAmount, findReviewReasons, parseExtractedDate, type ReviewReason } from "./checks";
import type { InvoiceProcessingJobData } from "./queue";
import { refreshVendorAverage } from "./vendors";

/** Approved invoices needed before a vendor's average is trusted for anomaly checks. */
const MIN_VENDOR_HISTORY = 3;

export interface ProcessOptions {
  /** True on the last retry: only then is the invoice marked FAILED. */
  isFinalAttempt: boolean;
}

/**
 * Core pipeline: fetch the uploaded file, run OCR extraction, resolve/
 * dedupe the vendor, persist line items, run business-rule checks, and
 * route to auto-approve or human review. Runs off the request thread so
 * uploads return immediately regardless of OCR latency.
 *
 * Safe to retry: line items are replaced rather than appended, and a job
 * for an invoice that was already decided (or reprocessed meanwhile) is
 * skipped.
 */
export async function processInvoiceJob(
  data: InvoiceProcessingJobData,
  options: ProcessOptions = { isFinalAttempt: true }
): Promise<void> {
  const { invoiceId, organizationId } = data;

  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) {
    return; // deleted since it was queued
  }
  if (invoice.organizationId !== organizationId) {
    throw new Error("Invoice does not belong to the organization on the job");
  }

  // Claim the invoice. Only QUEUED (fresh or retried) or PROCESSING (a retry
  // after a crash) can be claimed; anything already decided is left alone.
  const claimed = await prisma.invoice.updateMany({
    where: { id: invoiceId, status: { in: [InvoiceStatus.QUEUED, InvoiceStatus.PROCESSING] } },
    data: { status: InvoiceStatus.PROCESSING },
  });
  if (claimed.count === 0) {
    return;
  }

  try {
    const fileBuffer = await getStorageProvider().get(invoice.fileKey);
    const extraction = await getOCRProvider().extract(fileBuffer, invoice.mimeType);

    let vendorId: string | null = null;
    const vendorName = extraction.vendorName?.trim();
    if (vendorName) {
      const normalizedKey = normalizeVendorKey(vendorName);
      if (normalizedKey) {
        const vendor = await prisma.vendor.upsert({
          where: { organizationId_normalizedKey: { organizationId, normalizedKey } },
          update: {},
          create: { organizationId, name: vendorName.slice(0, 200), taxId: extraction.vendorTaxId, normalizedKey },
        });
        vendorId = vendor.id;
      }
    }

    const invoiceNumber = extraction.invoiceNumber?.trim().slice(0, 100) || null;
    const [duplicate, vendorHistory] = await Promise.all([
      vendorId && invoiceNumber
        ? prisma.invoice.findFirst({
            where: {
              organizationId,
              vendorId,
              invoiceNumber,
              id: { not: invoiceId },
              status: { notIn: [InvoiceStatus.REJECTED, InvoiceStatus.FAILED] },
            },
            select: { id: true },
          })
        : null,
      vendorId
        ? prisma.invoice.aggregate({
            where: { organizationId, vendorId, status: InvoiceStatus.APPROVED, id: { not: invoiceId } },
            _avg: { totalAmount: true },
            _count: { _all: true },
          })
        : null,
    ]);

    const vendorAverageTotal =
      vendorHistory && vendorHistory._count._all >= MIN_VENDOR_HISTORY && vendorHistory._avg.totalAmount
        ? Number(vendorHistory._avg.totalAmount)
        : null;

    const reasons: ReviewReason[] = findReviewReasons(extraction, {
      duplicateExists: Boolean(duplicate),
      vendorAverageTotal,
    });
    const confident = shouldAutoApprove(extraction.documentConfidence);
    if (!confident) reasons.push("low_confidence");

    const autoApprove = confident && reasons.length === 0;
    const nextStatus = autoApprove ? InvoiceStatus.APPROVED : InvoiceStatus.NEEDS_REVIEW;
    const now = new Date();

    await prisma.$transaction([
      prisma.invoiceLineItem.deleteMany({ where: { invoiceId } }),
      prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          status: nextStatus,
          confidenceScore: extraction.documentConfidence,
          reviewReasons: reasons,
          rawExtractionJson: (extraction.raw ?? {}) as object,
          errorMessage: null,
          vendorId,
          invoiceNumber,
          invoiceDate: parseExtractedDate(extraction.invoiceDate),
          dueDate: parseExtractedDate(extraction.dueDate),
          currency: extraction.currency?.trim().toUpperCase().slice(0, 3) || "USD",
          subtotal: cleanAmount(extraction.subtotal) ?? null,
          taxAmount: cleanAmount(extraction.taxAmount) ?? null,
          totalAmount: cleanAmount(extraction.totalAmount) ?? null,
          processedAt: now,
          approvedAt: autoApprove ? now : null,
          lineItems: {
            create: extraction.lineItems
              .filter((li) => li.description?.trim())
              .map((li) => ({
                description: li.description.trim().slice(0, 500),
                quantity: cleanAmount(li.quantity),
                unitPrice: cleanAmount(li.unitPrice),
                amount: cleanAmount(li.amount),
                confidence: li.confidence,
              })),
          },
        },
      }),
    ]);

    if (autoApprove && vendorId) {
      await refreshVendorAverage(organizationId, vendorId);
    }

    await dispatchWebhookEvent(organizationId, autoApprove ? "invoice.approved" : "invoice.needs_review", {
      invoiceId,
      confidence: extraction.documentConfidence,
      reviewReasons: reasons,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown processing error";
    if (options.isFinalAttempt) {
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { status: InvoiceStatus.FAILED, errorMessage: message.slice(0, 1000) },
      });
      await dispatchWebhookEvent(organizationId, "invoice.failed", { invoiceId });
    } else {
      // Back in the queue for the next retry; the UI keeps showing progress.
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { status: InvoiceStatus.QUEUED, errorMessage: message.slice(0, 1000) },
      });
    }
    throw err;
  }
}
