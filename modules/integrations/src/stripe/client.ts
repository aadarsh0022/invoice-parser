import Stripe from "stripe";

let _stripe: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error("STRIPE_SECRET_KEY is not set. Billing routes will no-op until it is configured.");
    }
    _stripe = new Stripe(key, { apiVersion: "2024-06-20" });
  }
  return _stripe;
}

export const PAID_PLANS = ["STARTER", "GROWTH", "ENTERPRISE"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];

export const PLAN_PRICE_IDS: Record<PaidPlan, string | undefined> = {
  STARTER: process.env.STRIPE_PRICE_STARTER,
  GROWTH: process.env.STRIPE_PRICE_GROWTH,
  ENTERPRISE: process.env.STRIPE_PRICE_ENTERPRISE,
};

/** Maps a Stripe price back to our plan, so Stripe stays the source of truth. */
export function planForPriceId(priceId: string | null | undefined): PaidPlan | null {
  if (!priceId) return null;
  return PAID_PLANS.find((plan) => PLAN_PRICE_IDS[plan] === priceId) ?? null;
}

export async function createCheckoutSession(params: {
  organizationId: string;
  /** Reuse the org's Stripe customer when it has one, so it never gets duplicates. */
  customerId?: string | null;
  customerEmail: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
}) {
  const stripe = getStripeClient();
  return stripe.checkout.sessions.create({
    mode: "subscription",
    ...(params.customerId ? { customer: params.customerId } : { customer_email: params.customerEmail }),
    client_reference_id: params.organizationId,
    line_items: [{ price: params.priceId, quantity: 1 }],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: { organizationId: params.organizationId },
    // Copied onto the subscription so its own events can find the org even
    // if they arrive before checkout.session.completed.
    subscription_data: { metadata: { organizationId: params.organizationId } },
  });
}

export async function createBillingPortalSession(customerId: string, returnUrl: string) {
  const stripe = getStripeClient();
  return stripe.billingPortal.sessions.create({ customer: customerId, return_url: returnUrl });
}
