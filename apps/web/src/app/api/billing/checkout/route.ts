import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@invoice-parser/db";
import { createCheckoutSession, PLAN_PRICE_IDS } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";

export async function POST(req: NextRequest) {
  const ctx = await requireTenantContext();
  requireRole(ctx, "OWNER");

  const { plan } = await req.json();
  const priceId = PLAN_PRICE_IDS[plan];
  if (!priceId) {
    return NextResponse.json({ error: `No Stripe price configured for plan ${plan}` }, { status: 400 });
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userId } });
  const origin = req.headers.get("origin") ?? "http://localhost:3000";

  const session = await createCheckoutSession({
    organizationId: ctx.organizationId,
    customerEmail: user.email,
    priceId,
    successUrl: `${origin}/settings?checkout=success`,
    cancelUrl: `${origin}/settings?checkout=cancelled`,
  });

  return NextResponse.json({ url: session.url });
}
