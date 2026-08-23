"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const EVENT_OPTIONS = ["invoice.needs_review", "invoice.approved", "invoice.rejected", "invoice.failed"];

interface Webhook {
  id: string;
  url: string;
  events: string[];
  isActive: boolean;
}

export function WebhookSection({ webhooks }: { webhooks: Webhook[] }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>([EVENT_OPTIONS[0]]);
  const [saving, setSaving] = useState(false);

  function toggleEvent(event: string) {
    setEvents((prev) => (prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]));
  }

  async function addWebhook() {
    if (!url || events.length === 0) return;
    setSaving(true);
    await fetch("/api/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, events }),
    });
    setUrl("");
    setSaving(false);
    router.refresh();
  }

  async function removeWebhook(id: string) {
    await fetch(`/api/webhooks/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="mb-4 text-sm font-medium text-slate-700">Webhooks</h2>

      <ul className="mb-4 space-y-2">
        {webhooks.map((w) => (
          <li key={w.id} className="flex items-center justify-between rounded-md border border-slate-100 px-3 py-2 text-sm">
            <div>
              <p className="font-medium text-slate-800">{w.url}</p>
              <p className="text-xs text-slate-400">{w.events.join(", ")}</p>
            </div>
            <button onClick={() => removeWebhook(w.id)} className="text-xs text-red-600 hover:underline">
              Remove
            </button>
          </li>
        ))}
        {webhooks.length === 0 && <p className="text-sm text-slate-400">No webhooks configured.</p>}
      </ul>

      <div className="space-y-2 border-t border-slate-100 pt-4">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://your-app.com/webhooks/invoice-parser"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
        />
        <div className="flex flex-wrap gap-3">
          {EVENT_OPTIONS.map((event) => (
            <label key={event} className="flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" checked={events.includes(event)} onChange={() => toggleEvent(event)} />
              {event}
            </label>
          ))}
        </div>
        <button onClick={addWebhook} disabled={saving || !url} className="btn-primary">
          Add webhook
        </button>
      </div>
    </section>
  );
}
