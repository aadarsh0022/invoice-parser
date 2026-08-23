import { createHmac } from "crypto";
import { prisma } from "@invoice-parser/db";

export type WebhookEvent =
  | "invoice.queued"
  | "invoice.needs_review"
  | "invoice.approved"
  | "invoice.rejected"
  | "invoice.failed";

function signPayload(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Fans an event out to every active webhook subscription for an org that
 * has opted into it. Each delivery is signed (X-Signature: sha256=<hmac>)
 * so receivers can verify authenticity, and every attempt is logged for
 * observability/debugging from the org's settings page.
 */
export async function dispatchWebhookEvent(
  organizationId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>
): Promise<void> {
  const subscriptions = await prisma.webhookSubscription.findMany({
    where: { organizationId, isActive: true, events: { has: event } },
  });

  const body = JSON.stringify({ event, data: payload, timestamp: new Date().toISOString() });

  await Promise.all(
    subscriptions.map(async (sub) => {
      const signature = signPayload(sub.secret, body);
      let statusCode: number | undefined;
      let success = false;

      try {
        const res = await fetch(sub.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Signature": `sha256=${signature}`,
            "X-Event-Type": event,
          },
          body,
        });
        statusCode = res.status;
        success = res.ok;
      } catch {
        success = false;
      }

      await prisma.webhookDelivery.create({
        data: {
          subscriptionId: sub.id,
          event,
          payload: payload as any,
          statusCode,
          success,
        },
      });
    })
  );
}

export function verifyWebhookSignature(secret: string, rawBody: string, signatureHeader: string): boolean {
  const expected = `sha256=${signPayload(secret, rawBody)}`;
  return expected === signatureHeader;
}
