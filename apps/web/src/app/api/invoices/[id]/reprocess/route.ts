import { NextResponse } from "next/server";
import { prisma, InvoiceStatus } from "@invoice-parser/db";
import { enqueueInvoiceProcessing } from "@invoice-parser/worker";
import { requireTenantContext, requireRole } from "@/lib/tenant";

const REPROCESSABLE = new Set<string>([
  InvoiceStatus.FAILED,
  InvoiceStatus.NEEDS_REVIEW,
  InvoiceStatus.REJECTED,
]);

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireTenantContext();
  requireRole(ctx, "REVIEWER");

  const { id } = await params;
  const invoice = await prisma.invoice.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }
  if (!REPROCESSABLE.has(invoice.status)) {
    return NextResponse.json({ error: `Cannot reprocess an invoice with status ${invoice.status}` }, { status: 400 });
  }

  await prisma.invoice.update({
    where: { id },
    data: {
      status: InvoiceStatus.QUEUED,
      errorMessage: null,
      confidenceScore: null,
      rawExtractionJson: undefined,
      lineItems: { deleteMany: {} },
    },
  });

  await enqueueInvoiceProcessing({ invoiceId: id, organizationId: ctx.organizationId });

  return NextResponse.json({ status: "QUEUED" });
}
