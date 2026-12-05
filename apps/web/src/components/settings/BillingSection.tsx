"use client";

import { useState } from "react";
import { CreditCard, AlertCircle } from "lucide-react";

export function BillingSection({
  plan,
  subscriptionStatus,
  canManage,
}: {
  plan: string;
  subscriptionStatus: string | null;
  canManage: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go(path: string, body?: unknown) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error ?? "Billing is unavailable right now");
        setLoading(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Network error. Try again.");
      setLoading(false);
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
      {canManage ? (
        <div className="flex gap-2">
          {plan === "FREE" ? (
            <>
              <button onClick={() => go("/api/billing/checkout", { plan: "STARTER" })} disabled={loading} className="btn-primary">
                Upgrade to Starter
              </button>
              <button onClick={() => go("/api/billing/checkout", { plan: "GROWTH" })} disabled={loading} className="btn-secondary">
                Upgrade to Growth
              </button>
            </>
          ) : (
            <button onClick={() => go("/api/billing/portal")} disabled={loading} className="btn-secondary">
              Manage subscription
            </button>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-400">Only the workspace owner can change the plan.</p>
      )}
      {error && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-danger-700">
          <AlertCircle size={14} /> {error}
        </p>
      )}
      <p className="mt-3 text-xs text-slate-400">
        Requires STRIPE_SECRET_KEY and STRIPE_PRICE_* env vars to actually charge - see .env.example.
      </p>
    </section>
  );
}
