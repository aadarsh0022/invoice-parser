import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@invoice-parser/db";
import { createBillingPortalSession } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";

export async function POST(req: NextRequest) {
  const ctx = await requireTenantContext();
  requireRole(ctx, "OWNER");

  const org = await prisma.organization.findUniqueOrThrow({ where: { id: ctx.organizationId } });
  if (!org.stripeCustomerId) {
    return NextResponse.json({ error: "No Stripe customer on file yet" }, { status: 400 });
  }

  const origin = req.headers.get("origin") ?? "http://localhost:3000";
  const session = await createBillingPortalSession(org.stripeCustomerId, `${origin}/settings`);

  return NextResponse.json({ url: session.url });
}
