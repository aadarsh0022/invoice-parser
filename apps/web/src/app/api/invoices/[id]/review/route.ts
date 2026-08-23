import { NextRequest, NextResponse } from "next/server";
import { prisma, InvoiceStatus } from "@invoice-parser/db";
import { dispatchWebhookEvent } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";

const TRACKED_FIELDS = ["invoiceNumber", "invoiceDate", "dueDate", "subtotal", "taxAmount", "totalAmount"] as const;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireTenantContext();
  requireRole(ctx, "REVIEWER");

  const { id } = await params;
  const body = await req.json();
  const decision: "approve" | "reject" = body.decision;
  const fields = body.fields ?? {};

  // scoped to this org - a REVIEWER in one workspace can never touch another org's invoice
  const invoice = await prisma.invoice.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const corrections = TRACKED_FIELDS.filter((field) => {
    const original = invoice[field];
    const incoming = fields[field];
    if (incoming === undefined || incoming === "") return false;
    return String(original ?? "") !== String(incoming);
  }).map((field) => ({
    invoiceId: id,
    userId: ctx.userId,
    field,
    originalValue: invoice[field] != null ? String(invoice[field]) : null,
    correctedValue: String(fields[field]),
  }));

  if (corrections.length > 0) {
    await prisma.reviewCorrection.createMany({ data: corrections });
  }

  const updated = await prisma.invoice.update({
    where: { id },
    data: {
      status: decision === "approve" ? InvoiceStatus.APPROVED : InvoiceStatus.REJECTED,
      approvedAt: decision === "approve" ? new Date() : undefined,
      invoiceNumber: fields.invoiceNumber || invoice.invoiceNumber,
      invoiceDate: fields.invoiceDate ? new Date(fields.invoiceDate) : invoice.invoiceDate,
      dueDate: fields.dueDate ? new Date(fields.dueDate) : invoice.dueDate,
      subtotal: fields.subtotal || invoice.subtotal,
      taxAmount: fields.taxAmount || invoice.taxAmount,
      totalAmount: fields.totalAmount || invoice.totalAmount,
    },
  });

  await dispatchWebhookEvent(
    ctx.organizationId,
    decision === "approve" ? "invoice.approved" : "invoice.rejected",
    { invoiceId: id, reviewedBy: ctx.userId }
  );

  return NextResponse.json({ status: updated.status });
}
