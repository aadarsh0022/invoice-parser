import { Building2 } from "lucide-react";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { PageHeader } from "@/components/PageHeader";

export default async function VendorsPage() {
  const ctx = await requireTenantContext();

  const vendors = await prisma.vendor.findMany({
    where: { organizationId: ctx.organizationId },
    include: { _count: { select: { invoices: true } } },
    orderBy: { name: "asc" },
  });

  const totals = await prisma.invoice.groupBy({
    by: ["vendorId"],
    where: { organizationId: ctx.organizationId, vendorId: { not: null } },
    _sum: { totalAmount: true },
  });
  const totalByVendor = new Map(totals.map((t) => [t.vendorId, t._sum.totalAmount]));

  return (
    <div>
      <PageHeader title="Vendors" description="Automatically deduplicated as invoices are processed." />

      <div className="card">
        {vendors.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-50">
              <Building2 size={20} className="text-slate-400" />
            </div>
            <p className="text-sm text-slate-500">No vendors yet - they appear automatically as invoices are processed.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-medium uppercase tracking-wide text-slate-400">
                <th className="px-5 py-3">Vendor</th>
                <th className="px-5 py-3">Tax ID</th>
                <th className="px-5 py-3">Invoices</th>
                <th className="px-5 py-3">Total spend</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => (
                <tr key={v.id} className="border-b border-border last:border-0 hover:bg-slate-50/70">
                  <td className="flex items-center gap-2.5 px-5 py-3.5 font-medium text-ink">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                      {v.name.charAt(0).toUpperCase()}
                    </div>
                    {v.name}
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">{v.taxId ?? "—"}</td>
                  <td className="px-5 py-3.5 tabular-nums text-slate-600">{v._count.invoices}</td>
                  <td className="px-5 py-3.5 tabular-nums text-slate-700">
                    {totalByVendor.get(v.id) ? `$${totalByVendor.get(v.id)}` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
