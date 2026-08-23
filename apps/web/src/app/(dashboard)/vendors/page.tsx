import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";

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
      <h1 className="mb-6 text-2xl font-semibold text-slate-900">Vendors</h1>

      <div className="rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
              <th className="px-5 py-2">Vendor</th>
              <th className="px-5 py-2">Tax ID</th>
              <th className="px-5 py-2">Invoices</th>
              <th className="px-5 py-2">Total spend</th>
            </tr>
          </thead>
          <tbody>
            {vendors.map((v) => (
              <tr key={v.id} className="border-b border-slate-50 hover:bg-slate-50">
                <td className="px-5 py-3 font-medium text-slate-800">{v.name}</td>
                <td className="px-5 py-3 text-slate-500">{v.taxId ?? "—"}</td>
                <td className="px-5 py-3 text-slate-600">{v._count.invoices}</td>
                <td className="px-5 py-3 text-slate-600">
                  {totalByVendor.get(v.id) ? `$${totalByVendor.get(v.id)}` : "—"}
                </td>
              </tr>
            ))}
            {vendors.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                  No vendors yet - they appear automatically as invoices are processed.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
