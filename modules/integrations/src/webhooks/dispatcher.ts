import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@invoice-parser/db";
import { assertPublicWebhookUrl } from "./url";

export const WEBHOOK_EVENTS = [
  "invoice.queued",
  "invoice.needs_review",
  "invoice.approved",
  "invoice.rejected",
  "invoice.failed",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

const DELIVERY_TIMEOUT_MS = 5000;

function signPayload(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Fans an event out to every active webhook subscription for an org that
 * has opted into it. Each delivery is signed (X-Signature: sha256=<hmac>)
 * so receivers can verify authenticity, and every attempt is logged for
 * observability/debugging from the org's settings page.
 *
 * Never throws: a slow or broken receiver must not fail the request or job
 * that triggered the event. Deliveries time out after 5s, don't follow
 * redirects, and are re-checked against private addresses at send time
 * (DNS can change after the webhook was saved).
 */
export async function dispatchWebhookEvent(
  organizationId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>
): Promise<void> {
  let subscriptions;
  try {
    subscriptions = await prisma.webhookSubscription.findMany({
      where: { organizationId, isActive: true, events: { has: event } },
    });
  } catch (err) {
    console.error("[webhooks] could not load subscriptions", err);
    return;
  }

  const body = JSON.stringify({ event, data: payload, timestamp: new Date().toISOString() });

  await Promise.all(
    subscriptions.map(async (sub) => {
      let statusCode: number | undefined;
      let success = false;

      try {
        await assertPublicWebhookUrl(sub.url);
        const res = await fetch(sub.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "InvoiceParserPro-Webhooks/1.0",
            "X-Signature": `sha256=${signPayload(sub.secret, body)}`,
            "X-Event-Type": event,
          },
          body,
          redirect: "manual",
          signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
        });
        statusCode = res.status;
        success = res.ok;
      } catch {
        success = false;
      }

      try {
        await prisma.webhookDelivery.create({
          data: { subscriptionId: sub.id, event, payload: payload as object, statusCode, success },
        });
      } catch (err) {
        console.error("[webhooks] could not record delivery", err);
      }
    })
  );
}

/** Constant-time check of an X-Signature header, for receivers using this package. */
export function verifyWebhookSignature(secret: string, rawBody: string, signatureHeader: string): boolean {
  const expected = Buffer.from(`sha256=${signPayload(secret, rawBody)}`);
  const received = Buffer.from(signatureHeader ?? "");
  return expected.length === received.length && timingSafeEqual(expected, received);
}
