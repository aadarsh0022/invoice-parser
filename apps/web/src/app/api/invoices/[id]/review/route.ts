import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, InvoiceStatus, type Prisma } from "@invoice-parser/db";
import { dispatchWebhookEvent } from "@invoice-parser/integrations";
import { refreshVendorAverage } from "@invoice-parser/worker";
import { requireTenantContext, requireRole, HttpError } from "@/lib/tenant";
import { readJson, route } from "@/lib/http";

// Empty string means "leave as extracted".
const optionalText = z.string().trim().max(100).optional();
const optionalDate = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "must be YYYY-MM-DD")
  .optional();
const optionalMoney = z
  .string()
  .trim()
  .transform((v) => v.replace(/,/g, ""))
  .refine((v) => v === "" || /^\d{1,12}(\.\d{1,2})?$/.test(v), "must be an amount like 1234.56")
  .optional();

const reviewSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  fields: z
    .object({
      invoiceNumber: optionalText,
      invoiceDate: optionalDate,
      dueDate: optionalDate,
      subtotal: optionalMoney,
      taxAmount: optionalMoney,
      totalAmount: optionalMoney,
    })
    .default({}),
});

type DateField = "invoiceDate" | "dueDate";
type MoneyField = "subtotal" | "taxAmount" | "totalAmount";

const dateKey = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
const moneyKey = (v: { toString(): string } | null) => (v == null ? "" : Number(v.toString()).toFixed(2));

export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "REVIEWER");

  const { id } = await params;
  const { decision, fields } = await readJson(req, reviewSchema);

  // Scoped to this org: a REVIEWER in one workspace can never touch another org's invoice.
  const invoice = await prisma.invoice.findFirst({ where: { id, organizationId: ctx.organizationId } });
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }
  if (invoice.status !== InvoiceStatus.NEEDS_REVIEW) {
    return NextResponse.json({ error: `This invoice is ${invoice.status.toLowerCase()}, not awaiting review` }, { status: 409 });
  }

  // Work out real changes, comparing like with like (dates as days, money as cents)
  // so re-submitting an untouched form records no corrections.
  const corrections: { field: string; originalValue: string | null; correctedValue: string }[] = [];
  const data: Prisma.InvoiceUpdateManyMutationInput = {};

  if (fields.invoiceNumber && fields.invoiceNumber !== (invoice.invoiceNumber ?? "")) {
    corrections.push({ field: "invoiceNumber", originalValue: invoice.invoiceNumber, correctedValue: fields.invoiceNumber });
    data.invoiceNumber = fields.invoiceNumber;
  }
  for (const field of ["invoiceDate", "dueDate"] as DateField[]) {
    const incoming = fields[field];
    if (incoming && incoming !== dateKey(invoice[field])) {
      corrections.push({ field, originalValue: dateKey(invoice[field]) || null, correctedValue: incoming });
      data[field] = new Date(`${incoming}T00:00:00.000Z`);
    }
  }
  for (const field of ["subtotal", "taxAmount", "totalAmount"] as MoneyField[]) {
    const incoming = fields[field];
    if (incoming && Number(incoming).toFixed(2) !== moneyKey(invoice[field])) {
      corrections.push({ field, originalValue: moneyKey(invoice[field]) || null, correctedValue: Number(incoming).toFixed(2) });
      data[field] = incoming;
    }
  }

  const now = new Date();
  const nextStatus = decision === "approve" ? InvoiceStatus.APPROVED : InvoiceStatus.REJECTED;

  await prisma.$transaction(async (tx) => {
    // Conditional on the status still being NEEDS_REVIEW, so two reviewers
    // clicking at once can't both decide (and double-fire webhooks).
    const result = await tx.invoice.updateMany({
      where: { id, organizationId: ctx.organizationId, status: InvoiceStatus.NEEDS_REVIEW },
      data: { ...data, status: nextStatus, approvedAt: decision === "approve" ? now : null },
    });
    if (result.count === 0) {
      throw new HttpError(409, "Someone else already reviewed this invoice");
    }

    if (corrections.length > 0) {
      await tx.reviewCorrection.createMany({
        data: corrections.map((c) => ({ ...c, invoiceId: id, userId: ctx.userId })),
      });
    }

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorUserId: ctx.userId,
        action: decision === "approve" ? "invoice.approved" : "invoice.rejected",
        targetType: "invoice",
        targetId: id,
        metadata: { corrections: corrections.map((c) => c.field) },
      },
    });
  });

  if (decision === "approve" && invoice.vendorId) {
    await refreshVendorAverage(ctx.organizationId, invoice.vendorId).catch((err) =>
      console.error("[review] vendor average refresh failed", err)
    );
  }

  await dispatchWebhookEvent(ctx.organizationId, decision === "approve" ? "invoice.approved" : "invoice.rejected", {
    invoiceId: id,
    reviewedBy: ctx.userId,
    corrections: corrections.map((c) => c.field),
  });

  return NextResponse.json({ status: nextStatus, corrections: corrections.length });
});
