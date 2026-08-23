import { NextResponse } from "next/server";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext, requireRole } from "@/lib/tenant";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");

  const { id } = await params;
  await prisma.webhookSubscription.deleteMany({ where: { id, organizationId: ctx.organizationId } });

  return NextResponse.json({ ok: true });
}
