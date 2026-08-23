export function IntegrationsSection({ connected }: { connected: boolean }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="mb-4 text-sm font-medium text-slate-700">Integrations</h2>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-800">QuickBooks Online</p>
          <p className="text-xs text-slate-400">Push approved invoices as bills automatically.</p>
        </div>
        {connected ? (
          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">Connected</span>
        ) : (
          <a href="/api/integrations/quickbooks/connect" className="btn-secondary">
            Connect
          </a>
        )}
      </div>
    </section>
  );
}
