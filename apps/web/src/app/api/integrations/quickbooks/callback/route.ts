import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@invoice-parser/db";
import { exchangeQuickBooksCode } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";
import { route } from "@/lib/http";

const QBO_STATE_COOKIE = "qbo_oauth_state";

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function settingsRedirect(req: NextRequest, result: string) {
  const res = NextResponse.redirect(new URL(`/settings?qbo=${result}`, req.url));
  res.cookies.delete({ name: QBO_STATE_COOKIE, path: "/api/integrations/quickbooks" });
  return res;
}

export const GET = route(async (req: NextRequest) => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");

  const params = req.nextUrl.searchParams;
  if (params.get("error")) {
    return settingsRedirect(req, "cancelled"); // user declined on Intuit's page
  }

  const code = params.get("code");
  const realmId = params.get("realmId");
  const state = params.get("state");
  const [cookieNonce, cookieOrg] = (req.cookies.get(QBO_STATE_COOKIE)?.value ?? "").split(".");

  if (!state || !cookieNonce || !safeEqual(state, cookieNonce) || cookieOrg !== ctx.organizationId) {
    return NextResponse.json({ error: "State mismatch - start the connection again from Settings" }, { status: 400 });
  }
  if (!code || !realmId || !/^\d{1,30}$/.test(realmId)) {
    return NextResponse.json({ error: "Missing code or realmId from QuickBooks" }, { status: 400 });
  }

  const tokens = await exchangeQuickBooksCode(code, realmId);
  const connection = {
    realmId: tokens.realmId,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
  };

  await prisma.quickBooksConnection.upsert({
    where: { organizationId: ctx.organizationId },
    update: connection,
    create: { organizationId: ctx.organizationId, ...connection },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: ctx.organizationId,
      actorUserId: ctx.userId,
      action: "integration.quickbooks.connected",
      targetType: "integration",
      metadata: { realmId: tokens.realmId },
    },
  });

  return settingsRedirect(req, "connected");
});
