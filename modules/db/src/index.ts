import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __prisma__: PrismaClient | undefined;
}

export const prisma = globalThis.__prisma__ ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__prisma__ = prisma;
}

export {
  Prisma,
  PrismaClient,
  MembershipRole,
  PlanTier,
  InvoiceStatus,
} from "@prisma/client";
export type {
  Organization,
  User,
  Membership,
  Invite,
  Invoice,
  InvoiceLineItem,
  Vendor,
  ReviewCorrection,
  ApiKey,
  WebhookSubscription,
  WebhookDelivery,
  AuditLog,
  QuickBooksConnection,
} from "@prisma/client";
