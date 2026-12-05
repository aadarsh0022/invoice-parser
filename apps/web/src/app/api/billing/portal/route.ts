import { NextResponse } from "next/server";
import { prisma } from "@invoice-parser/db";
import { createBillingPortalSession } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";
import { appUrl, route } from "@/lib/http";

export const POST = route(async (req: Request) => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "OWNER");

  const org = await prisma.organization.findUniqueOrThrow({ where: { id: ctx.organizationId } });
  if (!org.stripeCustomerId) {
    return NextResponse.json({ error: "No Stripe customer on file yet" }, { status: 400 });
  }

  const session = await createBillingPortalSession(org.stripeCustomerId, `${appUrl(req)}/settings`);

  return NextResponse.json({ url: session.url });
});
