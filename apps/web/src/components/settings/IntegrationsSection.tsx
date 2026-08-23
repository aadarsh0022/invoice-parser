import { Plug, CheckCircle2 } from "lucide-react";

export function IntegrationsSection({ connected }: { connected: boolean }) {
  return (
    <section className="card p-6">
      <div className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-700">
        <Plug size={15} className="text-slate-400" /> Integrations
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5">
        <div>
          <p className="text-sm font-medium text-ink">QuickBooks Online</p>
          <p className="text-xs text-slate-400">Push approved invoices as bills automatically.</p>
        </div>
        {connected ? (
          <span className="badge bg-success-50 text-success-700">
            <CheckCircle2 size={12} /> Connected
          </span>
        ) : (
          <a href="/api/integrations/quickbooks/connect" className="btn-secondary text-sm">
            Connect
          </a>
        )}
      </div>
    </section>
  );
}
