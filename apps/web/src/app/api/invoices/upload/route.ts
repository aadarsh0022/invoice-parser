import { NextRequest, NextResponse } from "next/server";
import { prisma, InvoiceStatus } from "@invoice-parser/db";
import { getStorageProvider } from "@invoice-parser/storage";
import { enqueueInvoiceProcessing } from "@invoice-parser/worker";
import { requireTenantContext } from "@/lib/tenant";

const ALLOWED_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const ctx = await requireTenantContext();

  const formData = await req.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ error: "Only PDF, PNG, and JPEG are supported" }, { status: 400 });
  }
  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: "File exceeds 10MB limit" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const storage = getStorageProvider();
  const key = `${ctx.organizationId}/${Date.now()}-${file.name}`;
  const { url } = await storage.put(key, buffer, file.type);

  const invoice = await prisma.invoice.create({
    data: {
      organizationId: ctx.organizationId,
      fileName: file.name,
      fileKey: key,
      fileUrl: url,
      fileSize: file.size,
      mimeType: file.type,
      status: InvoiceStatus.QUEUED,
    },
  });

  await enqueueInvoiceProcessing({ invoiceId: invoice.id, organizationId: ctx.organizationId });

  return NextResponse.json({ invoiceId: invoice.id });
}
