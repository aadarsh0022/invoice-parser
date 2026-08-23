import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext, requireRole } from "@/lib/tenant";

export async function GET() {
  const ctx = await requireTenantContext();
  const webhooks = await prisma.webhookSubscription.findMany({ where: { organizationId: ctx.organizationId } });
  return NextResponse.json(webhooks);
}

export async function POST(req: NextRequest) {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");

  const { url, events } = await req.json();
  if (!url || !Array.isArray(events) || events.length === 0) {
    return NextResponse.json({ error: "url and events are required" }, { status: 400 });
  }

  const webhook = await prisma.webhookSubscription.create({
    data: {
      organizationId: ctx.organizationId,
      url,
      events,
      secret: randomBytes(24).toString("hex"),
    },
  });

  return NextResponse.json(webhook, { status: 201 });
}
