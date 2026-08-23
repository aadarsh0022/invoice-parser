import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { SpendChart } from "@/components/SpendChart";

interface MonthlySpend {
  month: string;
  total: number;
}

export default async function AnalyticsPage() {
  const ctx = await requireTenantContext();

  const monthly = await prisma.$queryRaw<MonthlySpend[]>`
    SELECT to_char("invoiceDate", 'YYYY-MM') as month, SUM("totalAmount")::float as total
    FROM "Invoice"
    WHERE "organizationId" = ${ctx.organizationId}
      AND "invoiceDate" IS NOT NULL
      AND "status" IN ('APPROVED')
    GROUP BY 1
    ORDER BY 1
    LIMIT 12
  `;

  const topVendors = await prisma.invoice.groupBy({
    by: ["vendorId"],
    where: { organizationId: ctx.organizationId, status: "APPROVED", vendorId: { not: null } },
    _sum: { totalAmount: true },
    orderBy: { _sum: { totalAmount: "desc" } },
    take: 5,
  });

  const vendorNames = await prisma.vendor.findMany({
    where: { id: { in: topVendors.map((v) => v.vendorId!).filter(Boolean) } },
  });
  const nameById = new Map(vendorNames.map((v) => [v.id, v.name]));

  const duplicates = await findPotentialDuplicates(ctx.organizationId);

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold text-slate-900">Analytics</h1>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 text-sm font-medium text-slate-700">Approved spend by month</h2>
        <SpendChart data={monthly} />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-sm font-medium text-slate-700">Top vendors by spend</h2>
          <ul className="space-y-2">
            {topVendors.map((v) => (
              <li key={v.vendorId} className="flex justify-between text-sm">
                <span className="text-slate-600">{nameById.get(v.vendorId!) ?? "Unknown"}</span>
                <span className="font-medium text-slate-900">${v._sum.totalAmount?.toString()}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-sm font-medium text-slate-700">Possible duplicate invoices</h2>
          {duplicates.length === 0 ? (
            <p className="text-sm text-slate-400">None detected.</p>
          ) : (
            <ul className="space-y-2">
              {duplicates.map((d, i) => (
                <li key={i} className="text-sm text-amber-700">
                  {d.vendorName} - ${d.totalAmount} appears {d.count} times
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

interface DuplicateRow {
  vendorName: string;
  totalAmount: number;
  count: number;
}

async function findPotentialDuplicates(organizationId: string): Promise<DuplicateRow[]> {
  return prisma.$queryRaw<DuplicateRow[]>`
    SELECT v.name as "vendorName", i."totalAmount"::float as "totalAmount", COUNT(*)::int as count
    FROM "Invoice" i
    JOIN "Vendor" v ON v.id = i."vendorId"
    WHERE i."organizationId" = ${organizationId}
      AND i."totalAmount" IS NOT NULL
    GROUP BY v.name, i."totalAmount"
    HAVING COUNT(*) > 1
    LIMIT 10
  `;
}
