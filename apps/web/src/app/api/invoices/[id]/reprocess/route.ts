import { NextResponse } from "next/server";
import { prisma, InvoiceStatus } from "@invoice-parser/db";
import { enqueueInvoiceProcessing } from "@invoice-parser/worker";
import { requireTenantContext, requireRole } from "@/lib/tenant";
import { route } from "@/lib/http";

const REPROCESSABLE = [InvoiceStatus.FAILED, InvoiceStatus.NEEDS_REVIEW, InvoiceStatus.REJECTED];

export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "REVIEWER");

  const { id } = await params;

  // Conditional update: a double click (or two reviewers) queues the invoice once, not twice.
  const result = await prisma.invoice.updateMany({
    where: { id, organizationId: ctx.organizationId, status: { in: REPROCESSABLE } },
    data: { status: InvoiceStatus.QUEUED, errorMessage: null, confidenceScore: null, reviewReasons: [] },
  });

  if (result.count === 0) {
    const invoice = await prisma.invoice.findFirst({
      where: { id, organizationId: ctx.organizationId },
      select: { status: true },
    });
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    return NextResponse.json({ error: `Cannot reprocess an invoice with status ${invoice.status}` }, { status: 409 });
  }

  try {
    await enqueueInvoiceProcessing({ invoiceId: id, organizationId: ctx.organizationId });
  } catch (err) {
    console.error("[reprocess] could not enqueue invoice", id, err);
    await prisma.invoice.update({
      where: { id },
      data: { status: InvoiceStatus.FAILED, errorMessage: "Could not queue for processing. Try again shortly." },
    });
    return NextResponse.json({ error: "The processing queue is unavailable. Try again shortly." }, { status: 503 });
  }

  await prisma.auditLog.create({
    data: {
      organizationId: ctx.organizationId,
      actorUserId: ctx.userId,
      action: "invoice.reprocessed",
      targetType: "invoice",
      targetId: id,
    },
  });

  return NextResponse.json({ status: "QUEUED" });
});
