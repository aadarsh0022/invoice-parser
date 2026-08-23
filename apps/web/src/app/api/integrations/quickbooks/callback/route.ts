import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@invoice-parser/db";
import { exchangeQuickBooksCode } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";

export async function GET(req: NextRequest) {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");

  const code = req.nextUrl.searchParams.get("code");
  const realmId = req.nextUrl.searchParams.get("realmId");
  const state = req.nextUrl.searchParams.get("state");

  if (!code || !realmId) {
    return NextResponse.json({ error: "Missing code or realmId from QuickBooks" }, { status: 400 });
  }
  if (state !== ctx.organizationId) {
    return NextResponse.json({ error: "State mismatch - possible CSRF" }, { status: 400 });
  }

  const tokens = await exchangeQuickBooksCode(code, realmId);

  await prisma.quickBooksConnection.upsert({
    where: { organizationId: ctx.organizationId },
    update: {
      realmId: tokens.realmId,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    },
    create: {
      organizationId: ctx.organizationId,
      realmId: tokens.realmId,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    },
  });

  return NextResponse.redirect(new URL("/settings?qbo=connected", req.url));
}
