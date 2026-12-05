import { NextResponse } from "next/server";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { route } from "@/lib/http";
import { serveInvoiceFile } from "@/lib/serve-file";

// Kept so file URLs saved before /api/invoices/[id]/file existed still work.
// The key is only honoured if it belongs to an invoice in the caller's own
// organization, so one tenant can never read another tenant's files.
export const GET = route(async (_req: Request, { params }: { params: Promise<{ key: string }> }) => {
  const ctx = await requireTenantContext();
  const { key: rawKey } = await params;

  let key = rawKey;
  try {
    key = decodeURIComponent(rawKey);
  } catch {
    // already decoded
  }

  const invoice = await prisma.invoice.findFirst({
    where: { organizationId: ctx.organizationId, fileKey: key },
    select: { fileKey: true, fileName: true, mimeType: true },
  });
  if (!invoice) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  return serveInvoiceFile(invoice);
});
