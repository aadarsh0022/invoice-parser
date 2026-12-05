import { prisma, type MembershipRole } from "@invoice-parser/db";
import { auth } from "./auth";

/** An error that maps straight onto an HTTP response (see lib/http.ts). */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export class UnauthorizedError extends HttpError {
  constructor() {
    super(401, "Not authenticated");
  }
}

export class ForbiddenError extends HttpError {
  constructor(minimum: MembershipRole) {
    super(403, `Requires ${minimum} role or higher`);
  }
}

export interface TenantContext {
  userId: string;
  organizationId: string;
  role: MembershipRole;
}

/**
 * organizationId always comes from the session, never from request body/URL,
 * which keeps tenants isolated. The membership is re-read on every request so
 * a removed member loses access immediately and role changes apply at once,
 * instead of living on inside a JWT until it expires.
 */
export async function requireTenantContext(): Promise<TenantContext> {
  const session = await auth();
  const user = session?.user as { id?: string; organizationId?: string } | undefined;
  if (!user?.id || !user.organizationId) {
    throw new UnauthorizedError();
  }

  const membership = await prisma.membership.findUnique({
    where: { organizationId_userId: { organizationId: user.organizationId, userId: user.id } },
    select: { role: true },
  });
  if (!membership) {
    throw new UnauthorizedError();
  }

  return { userId: user.id, organizationId: user.organizationId, role: membership.role };
}

const ROLE_RANK: Record<MembershipRole, number> = {
  VIEWER: 0,
  REVIEWER: 1,
  ADMIN: 2,
  OWNER: 3,
};

export function hasRole(ctx: TenantContext, minimum: MembershipRole): boolean {
  return ROLE_RANK[ctx.role] >= ROLE_RANK[minimum];
}

export function requireRole(ctx: TenantContext, minimum: MembershipRole) {
  if (!hasRole(ctx, minimum)) {
    throw new ForbiddenError(minimum);
  }
}
