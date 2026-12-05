import type Stripe from "stripe";
import { prisma, PlanTier } from "@invoice-parser/db";
import { getStripeClient, planForPriceId } from "./client";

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

// Statuses in which the customer keeps the paid plan's features.
const ENTITLED_STATUSES = new Set<Stripe.Subscription.Status>(["active", "trialing", "past_due"]);

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

async function syncSubscription(subscription: Stripe.Subscription, deleted: boolean): Promise<void> {
  const customerId = idOf(subscription.customer);
  const organizationId = subscription.metadata?.organizationId;

  const paidPlan = planForPriceId(subscription.items.data[0]?.price?.id);
  const entitled = !deleted && ENTITLED_STATUSES.has(subscription.status);
  const plan: PlanTier = entitled && paidPlan ? PlanTier[paidPlan] : PlanTier.FREE;

  const data = {
    plan,
    subscriptionStatus: deleted ? "canceled" : subscription.status,
    stripeSubscriptionId: deleted ? null : subscription.id,
    ...(customerId ? { stripeCustomerId: customerId } : {}),
  };

  if (organizationId) {
    await prisma.organization.updateMany({ where: { id: organizationId }, data });
    return;
  }
  // Subscriptions created before metadata was attached: match on what we stored.
  await prisma.organization.updateMany({
    where: {
      OR: [{ stripeSubscriptionId: subscription.id }, ...(customerId ? [{ stripeCustomerId: customerId }] : [])],
    },
    data,
  });
}

export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const organizationId = session.metadata?.organizationId ?? session.client_reference_id;
      const customerId = idOf(session.customer);
      const subscriptionId = idOf(session.subscription);
      if (!organizationId || !customerId || !subscriptionId) return;

      // Link the org to its Stripe customer/subscription. The plan itself is
      // set from the subscription (its price), never from the checkout request.
      await prisma.organization.updateMany({
        where: { id: organizationId },
        data: { stripeCustomerId: customerId, stripeSubscriptionId: subscriptionId },
      });
      const subscription = await getStripeClient().subscriptions.retrieve(subscriptionId);
      await syncSubscription(subscription, false);
      break;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated":
      await syncSubscription(event.data.object as Stripe.Subscription, false);
      break;

    case "customer.subscription.deleted":
      await syncSubscription(event.data.object as Stripe.Subscription, true);
      break;

    default:
      break;
  }
}
