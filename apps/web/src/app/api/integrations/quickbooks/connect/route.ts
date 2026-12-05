import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getQuickBooksAuthUrl } from "@invoice-parser/integrations";
import { requireTenantContext, requireRole } from "@/lib/tenant";
import { route } from "@/lib/http";

const QBO_STATE_COOKIE = "qbo_oauth_state";

export const GET = route(async () => {
  const ctx = await requireTenantContext();
  requireRole(ctx, "ADMIN");

  // Unguessable, single-use state bound to this browser and org. (The org id
  // alone is predictable, so it can't protect the callback from CSRF.)
  const nonce = randomBytes(32).toString("base64url");
  const res = NextResponse.redirect(getQuickBooksAuthUrl(nonce));
  res.cookies.set(QBO_STATE_COOKIE, `${nonce}.${ctx.organizationId}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // sent on Intuit's top-level redirect back to us
    path: "/api/integrations/quickbooks",
    maxAge: 10 * 60,
  });
  return res;
});
