import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@invoice-parser/db";
import { createCheckoutSession, PAID_PLANS, PLAN_PRICE_IDS } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";
import { appUrl, readJson, route } from "@/lib/http";

const checkoutSchema = z.object({ plan: z.enum(PAID_PLANS) });

export const POST = route(async (req: Request) => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "OWNER");

  const { plan } = await readJson(req, checkoutSchema);
  const priceId = PLAN_PRICE_IDS[plan];
  if (!priceId) {
    return NextResponse.json({ error: `No Stripe price configured for plan ${plan}` }, { status: 400 });
  }

  const [user, org] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: ctx.userId } }),
    prisma.organization.findUniqueOrThrow({ where: { id: ctx.organizationId } }),
  ]);

  // An org with a live subscription changes plan in the billing portal;
  // a second checkout would start a second, parallel subscription.
  if (org.stripeSubscriptionId && org.subscriptionStatus && org.subscriptionStatus !== "canceled") {
    return NextResponse.json({ error: "You already have a subscription. Use Manage subscription to change plans." }, { status: 409 });
  }

  // Redirects come from configuration, not the request's Origin header.
  const base = appUrl(req);
  const session = await createCheckoutSession({
    organizationId: ctx.organizationId,
    customerId: org.stripeCustomerId,
    customerEmail: user.email,
    priceId,
    successUrl: `${base}/settings?checkout=success`,
    cancelUrl: `${base}/settings?checkout=cancelled`,
  });

  return NextResponse.json({ url: session.url });
});
