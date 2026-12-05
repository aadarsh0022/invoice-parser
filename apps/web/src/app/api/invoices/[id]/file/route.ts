import { NextResponse } from "next/server";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { route } from "@/lib/http";
import { serveInvoiceFile } from "@/lib/serve-file";

export const GET = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireTenantContext();
  const { id } = await params;

  const invoice = await prisma.invoice.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { fileKey: true, fileName: true, mimeType: true },
  });
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  return serveInvoiceFile(invoice);
});
