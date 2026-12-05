import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "@invoice-parser/db";
import { assertPublicWebhookUrl, UnsafeWebhookUrlError, WEBHOOK_EVENTS } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";
import { readJson, route } from "@/lib/http";

const MAX_WEBHOOKS_PER_ORG = 10;

const createSchema = z.object({
  url: z.string().trim().min(1).max(2048),
  events: z.array(z.enum(WEBHOOK_EVENTS)).min(1).max(WEBHOOK_EVENTS.length),
});

// The signing secret is never listed: it's shown once, in the create response.
const publicFields = { id: true, url: true, events: true, isActive: true, createdAt: true } as const;

export const GET = route(async () => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");
  const webhooks = await prisma.webhookSubscription.findMany({
    where: { organizationId: ctx.organizationId },
    select: publicFields,
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(webhooks);
});

export const POST = route(async (req: Request) => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");

  const { url, events } = await readJson(req, createSchema);

  try {
    await assertPublicWebhookUrl(url);
  } catch (err) {
    if (err instanceof UnsafeWebhookUrlError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }

  const count = await prisma.webhookSubscription.count({ where: { organizationId: ctx.organizationId } });
  if (count >= MAX_WEBHOOKS_PER_ORG) {
    return NextResponse.json({ error: `A workspace can have at most ${MAX_WEBHOOKS_PER_ORG} webhooks` }, { status: 400 });
  }

  const webhook = await prisma.webhookSubscription.create({
    data: {
      organizationId: ctx.organizationId,
      url,
      events: Array.from(new Set(events)),
      secret: randomBytes(24).toString("hex"),
    },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: ctx.organizationId,
      actorUserId: ctx.userId,
      action: "webhook.created",
      targetType: "webhook",
      targetId: webhook.id,
      metadata: { url, events: webhook.events },
    },
  });

  return NextResponse.json(
    { id: webhook.id, url: webhook.url, events: webhook.events, isActive: webhook.isActive, secret: webhook.secret },
    { status: 201 }
  );
});
