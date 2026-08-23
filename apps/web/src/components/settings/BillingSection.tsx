"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";

export function BillingSection({
  plan,
  subscriptionStatus,
}: {
  plan: string;
  subscriptionStatus: string | null;
}) {
  const [loading, setLoading] = useState(false);

  async function openPortal() {
    setLoading(true);
    const res = await fetch("/api/billing/portal", { method: "POST" });
    setLoading(false);
    if (res.ok) {
      const { url } = await res.json();
      window.location.href = url;
    }
  }

  async function upgrade(target: "STARTER" | "GROWTH" | "ENTERPRISE") {
    setLoading(true);
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: target }),
    });
    setLoading(false);
    if (res.ok) {
      const { url } = await res.json();
      window.location.href = url;
    }
  }

  return (
    <section className="card p-6">
      <div className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-700">
        <CreditCard size={15} className="text-slate-400" /> Billing
      </div>
      <div className="mb-4 flex items-center gap-2">
        <span className="badge bg-brand-50 text-brand-700">{plan}</span>
        {subscriptionStatus && <span className="text-xs text-slate-400">{subscriptionStatus}</span>}
      </div>
      <div className="flex gap-2">
        {plan === "FREE" ? (
          <>
            <button onClick={() => upgrade("STARTER")} disabled={loading} className="btn-primary">
              Upgrade to Starter
            </button>
            <button onClick={() => upgrade("GROWTH")} disabled={loading} className="btn-secondary">
              Upgrade to Growth
            </button>
          </>
        ) : (
          <button onClick={openPortal} disabled={loading} className="btn-secondary">
            Manage subscription
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-slate-400">
        Requires STRIPE_SECRET_KEY and STRIPE_PRICE_* env vars to actually charge - see .env.example.
      </p>
    </section>
  );
}
