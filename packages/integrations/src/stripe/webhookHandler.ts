import type Stripe from "stripe";
import { prisma } from "@invoice-parser/db";
import { getStripeClient } from "./client";

/**
 * Verifies and processes a Stripe webhook event. Call from the
 * /api/webhooks/stripe route with the raw request body and the
 * Stripe-Signature header. Keeps Organization.plan / subscriptionStatus
 * in sync with Stripe's view of the world rather than trusting client
 * state, which is the standard pattern for subscription billing.
 */
export function constructStripeEvent(rawBody: string | Buffer, signature: string): Stripe.Event {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  }
  return stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
}

export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const organizationId = session.metadata?.organizationId;
      if (!organizationId || !session.customer || !session.subscription) return;

      await prisma.organization.update({
        where: { id: organizationId },
        data: {
          stripeCustomerId: session.customer as string,
          stripeSubscriptionId: session.subscription as string,
          subscriptionStatus: "active",
        },
      });
      break;
    }

    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      await prisma.organization.updateMany({
        where: { stripeSubscriptionId: subscription.id },
        data: { subscriptionStatus: subscription.status },
      });
      break;
    }

    default:
      break;
  }
}
