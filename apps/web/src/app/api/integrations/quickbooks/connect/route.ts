import { NextResponse } from "next/server";
import { getQuickBooksAuthUrl } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";

export async function GET() {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");

  // state carries the org id through the OAuth redirect so the callback knows who to attach tokens to
  const authUrl = getQuickBooksAuthUrl(ctx.organizationId);
  return NextResponse.redirect(authUrl);
}
