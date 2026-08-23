import { auth } from "./auth";
import type { MembershipRole } from "@invoice-parser/db";

export class UnauthorizedError extends Error {
  constructor() {
    super("Not authenticated");
  }
}

export interface TenantContext {
  userId: string;
  organizationId: string;
  role: MembershipRole;
}

// organizationId always comes from the session, never from request body/URL - keeps tenants isolated.
export async function requireTenantContext(): Promise<TenantContext> {
  const session = await auth();
  const user = session?.user as any;
  if (!user?.id || !user?.organizationId) {
    throw new UnauthorizedError();
  }
  return {
    userId: user.id,
    organizationId: user.organizationId,
    role: user.role,
  };
}

const ROLE_RANK: Record<MembershipRole, number> = {
  VIEWER: 0,
  REVIEWER: 1,
  ADMIN: 2,
  OWNER: 3,
};

export function requireRole(ctx: TenantContext, minimum: MembershipRole) {
  if (ROLE_RANK[ctx.role] < ROLE_RANK[minimum]) {
    throw new Error(`Requires ${minimum} role or higher`);
  }
}
