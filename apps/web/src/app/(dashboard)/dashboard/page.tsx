import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { StatCard } from "@/components/StatCard";
import Link from "next/link";

export default async function DashboardPage() {
  const ctx = await requireTenantContext();

  const [total, needsReview, approved, failed, recent] = await Promise.all([
    prisma.invoice.count({ where: { organizationId: ctx.organizationId } }),
    prisma.invoice.count({ where: { organizationId: ctx.organizationId, status: "NEEDS_REVIEW" } }),
    prisma.invoice.count({ where: { organizationId: ctx.organizationId, status: "APPROVED" } }),
    prisma.invoice.count({ where: { organizationId: ctx.organizationId, status: "FAILED" } }),
    prisma.invoice.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { vendor: true },
    }),
  ]);

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold text-slate-900">Overview</h1>

      <div className="mb-8 grid grid-cols-4 gap-4">
        <StatCard label="Total invoices" value={total} />
        <StatCard label="Needs review" value={needsReview} accent="amber" />
        <StatCard label="Approved" value={approved} accent="green" />
        <StatCard label="Failed" value={failed} accent="red" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4 text-sm font-medium text-slate-700">
          Recent invoices
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
              <th className="px-5 py-2">Invoice</th>
              <th className="px-5 py-2">Vendor</th>
              <th className="px-5 py-2">Status</th>
              <th className="px-5 py-2">Total</th>
              <th className="px-5 py-2">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((inv) => (
              <tr key={inv.id} className="border-b border-slate-50 hover:bg-slate-50">
                <td className="px-5 py-3">
                  <Link href={`/invoices/${inv.id}`} className="font-medium text-brand-600 hover:underline">
                    {inv.invoiceNumber ?? inv.fileName}
                  </Link>
                </td>
                <td className="px-5 py-3 text-slate-600">{inv.vendor?.name ?? "—"}</td>
                <td className="px-5 py-3">
                  <StatusBadge status={inv.status} />
                </td>
                <td className="px-5 py-3 text-slate-600">
                  {inv.totalAmount ? `${inv.currency ?? "USD"} ${inv.totalAmount}` : "—"}
                </td>
                <td className="px-5 py-3 text-slate-600">
                  {inv.confidenceScore ? `${Math.round(inv.confidenceScore * 100)}%` : "—"}
                </td>
              </tr>
            ))}
            {recent.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                  No invoices yet. <Link href="/invoices/upload" className="text-brand-600 hover:underline">Upload one</Link>.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    QUEUED: "bg-slate-100 text-slate-600",
    PROCESSING: "bg-blue-100 text-blue-700",
    NEEDS_REVIEW: "bg-amber-100 text-amber-700",
    APPROVED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
    FAILED: "bg-red-100 text-red-700",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] ?? ""}`}>
      {status.replace("_", " ")}
    </span>
  );
}
