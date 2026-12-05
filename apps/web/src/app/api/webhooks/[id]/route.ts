import { NextResponse } from "next/server";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext, requireRole } from "@/lib/tenant";
import { route } from "@/lib/http";

export const DELETE = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");

  const { id } = await params;
  const result = await prisma.webhookSubscription.deleteMany({ where: { id, organizationId: ctx.organizationId } });
  if (result.count === 0) {
    return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
  }

  await prisma.auditLog.create({
    data: {
      organizationId: ctx.organizationId,
      actorUserId: ctx.userId,
      action: "webhook.deleted",
      targetType: "webhook",
      targetId: id,
    },
  });

  return NextResponse.json({ ok: true });
});
