"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Webhook, Trash2, AlertCircle, KeyRound, Copy, Check } from "lucide-react";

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
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function toggleEvent(event: string) {
    setEvents((prev) => (prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]));
  }

  async function addWebhook() {
    if (!url || events.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, events }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Could not add the webhook");
        return;
      }
      setNewSecret(body.secret ?? null);
      setCopied(false);
      setUrl("");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function removeWebhook(id: string) {
    setRemoving(id);
    setError(null);
    try {
      const res = await fetch(`/api/webhooks/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Could not remove the webhook");
      }
      router.refresh();
    } finally {
      setRemoving(null);
    }
  }

  async function copySecret() {
    if (!newSecret) return;
    await navigator.clipboard.writeText(newSecret).catch(() => undefined);
    setCopied(true);
  }

  return (
    <section className="card p-6">
      <div className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-700">
        <Webhook size={15} className="text-slate-400" /> Webhooks
      </div>

      {newSecret && (
        <div className="mb-4 rounded-lg border border-warning-500/30 bg-warning-50 px-3.5 py-3 text-sm">
          <p className="flex items-center gap-1.5 font-medium text-warning-700">
            <KeyRound size={14} /> Signing secret (shown once)
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Verify the <code>X-Signature</code> header (HMAC-SHA256 of the raw body) with this secret.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-white px-2 py-1 font-mono text-xs">{newSecret}</code>
            <button onClick={copySecret} className="btn-secondary text-xs" type="button">
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
            </button>
            <button onClick={() => setNewSecret(null)} className="text-xs text-slate-500 hover:text-slate-700" type="button">
              Done
            </button>
          </div>
        </div>
      )}

      <ul className="mb-4 space-y-2">
        {webhooks.map((w) => (
          <li key={w.id} className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{w.url}</p>
              <p className="text-xs text-slate-400">{w.events.join(", ")}</p>
            </div>
            <button
              onClick={() => removeWebhook(w.id)}
              disabled={removing === w.id}
              aria-label={`Remove webhook ${w.url}`}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-danger-50 hover:text-danger-700 disabled:opacity-50"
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
          aria-label="Webhook URL"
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
        {error && (
          <p className="flex items-center gap-1.5 text-sm text-danger-700">
            <AlertCircle size={14} /> {error}
          </p>
        )}
        <button onClick={addWebhook} disabled={saving || !url || events.length === 0} className="btn-primary">
          {saving ? "Adding..." : "Add webhook"}
        </button>
      </div>
    </section>
  );
}
