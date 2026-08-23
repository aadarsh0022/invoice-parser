"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Webhook, Trash2 } from "lucide-react";

const EVENT_OPTIONS = ["invoice.needs_review", "invoice.approved", "invoice.rejected", "invoice.failed"];

interface WebhookRow {
  id: string;
  url: string;
  events: string[];
  isActive: boolean;
}

export function WebhookSection({ webhooks }: { webhooks: WebhookRow[] }) {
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
    <section className="card p-6">
      <div className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-700">
        <Webhook size={15} className="text-slate-400" /> Webhooks
      </div>

      <ul className="mb-4 space-y-2">
        {webhooks.map((w) => (
          <li key={w.id} className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{w.url}</p>
              <p className="text-xs text-slate-400">{w.events.join(", ")}</p>
            </div>
            <button
              onClick={() => removeWebhook(w.id)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-danger-50 hover:text-danger-700"
            >
              <Trash2 size={14} />
            </button>
          </li>
        ))}
        {webhooks.length === 0 && <p className="text-sm text-slate-400">No webhooks configured.</p>}
      </ul>

      <div className="space-y-3 border-t border-border pt-4">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://your-app.com/webhooks/invoice-parser"
          className="input"
        />
        <div className="flex flex-wrap gap-3">
          {EVENT_OPTIONS.map((event) => (
            <label key={event} className="flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" checked={events.includes(event)} onChange={() => toggleEvent(event)} className="rounded border-border-strong" />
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
