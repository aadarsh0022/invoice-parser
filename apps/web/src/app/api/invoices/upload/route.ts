import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { prisma, InvoiceStatus } from "@invoice-parser/db";
import { getStorageProvider } from "@invoice-parser/storage";
import { enqueueInvoiceProcessing } from "@invoice-parser/worker";
import { requireTenantContext, requireRole } from "@/lib/tenant";
import { route } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const MAX_SIZE_BYTES = 10 * 1024 * 1024;

// Allowed types, identified by the file's own leading bytes. The browser's
// declared type is just a claim, so a renamed executable or HTML page is
// rejected even if it says it is a PDF.
const SIGNATURES: { mime: string; ext: string; magic: number[] }[] = [
  { mime: "application/pdf", ext: "pdf", magic: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { mime: "image/png", ext: "png", magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "image/jpeg", ext: "jpg", magic: [0xff, 0xd8, 0xff] },
];

function detectType(buffer: Buffer) {
  return SIGNATURES.find((sig) => sig.magic.every((byte, i) => buffer[i] === byte)) ?? null;
}

/** Keeps the original name for display only; it never touches the storage path. */
function displayName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "invoice";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
  return cleaned || "invoice";
}

export const POST = route(async (req: Request) => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "REVIEWER");

  if (!(await rateLimit(`upload:${ctx.organizationId}`, 120, 60 * 60))) {
    return NextResponse.json({ error: "Upload limit reached. Try again later." }, { status: 429 });
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "The file is empty" }, { status: 400 });
  }
  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: "File exceeds 10MB limit" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const type = detectType(buffer);
  if (!type) {
    return NextResponse.json({ error: "Only PDF, PNG, and JPEG are supported" }, { status: 400 });
  }

  // Server-generated key: tenant prefix + random id. User input never shapes the path.
  const key = `${ctx.organizationId}/${randomUUID()}.${type.ext}`;
  const storage = getStorageProvider();
  const { url } = await storage.put(key, buffer, type.mime);

  const invoice = await prisma.invoice.create({
    data: {
      organizationId: ctx.organizationId,
      fileName: displayName(file.name),
      fileKey: key,
      fileUrl: url,
      fileSize: file.size,
      mimeType: type.mime,
      status: InvoiceStatus.QUEUED,
    },
  });

  try {
    await enqueueInvoiceProcessing({ invoiceId: invoice.id, organizationId: ctx.organizationId });
  } catch (err) {
    console.error("[upload] could not enqueue invoice", invoice.id, err);
    // Leave a visible, retryable state instead of an invoice stuck in QUEUED forever.
    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { status: InvoiceStatus.FAILED, errorMessage: "Could not queue for processing. Use Reprocess to retry." },
    });
    return NextResponse.json({ invoiceId: invoice.id, queued: false }, { status: 202 });
  }

  await prisma.auditLog.create({
    data: {
      organizationId: ctx.organizationId,
      actorUserId: ctx.userId,
      action: "invoice.uploaded",
      targetType: "invoice",
      targetId: invoice.id,
      metadata: { fileName: invoice.fileName, size: file.size },
    },
  });

  return NextResponse.json({ invoiceId: invoice.id, queued: true });
});
