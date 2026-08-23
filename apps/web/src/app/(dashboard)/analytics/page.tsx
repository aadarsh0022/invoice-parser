import { TrendingUp, CopyX } from "lucide-react";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { PageHeader } from "@/components/PageHeader";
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
  const maxSpend = Math.max(1, ...topVendors.map((v) => Number(v._sum.totalAmount ?? 0)));

  const duplicates = await findPotentialDuplicates(ctx.organizationId);

  return (
    <div>
      <PageHeader title="Analytics" description="Spend trends, top vendors, and anomaly detection." />

      <div className="mb-6 card p-6">
        <h2 className="mb-4 text-sm font-medium text-slate-700">Approved spend by month</h2>
        <SpendChart data={monthly} />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-700">
            <TrendingUp size={15} className="text-slate-400" /> Top vendors by spend
          </div>
          {topVendors.length === 0 ? (
            <p className="text-sm text-slate-400">No approved spend yet.</p>
          ) : (
            <ul className="space-y-3">
              {topVendors.map((v) => {
                const amount = Number(v._sum.totalAmount ?? 0);
                return (
                  <li key={v.vendorId}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-slate-600">{nameById.get(v.vendorId!) ?? "Unknown"}</span>
                      <span className="font-medium text-ink">${amount.toLocaleString()}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${Math.max(4, (amount / maxSpend) * 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="card p-6">
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-700">
            <CopyX size={15} className="text-slate-400" /> Possible duplicate invoices
          </div>
          {duplicates.length === 0 ? (
            <p className="text-sm text-slate-400">None detected.</p>
          ) : (
            <ul className="space-y-2.5">
              {duplicates.map((d, i) => (
                <li key={i} className="flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-700">
                  <span className="font-medium">{d.vendorName}</span>
                  <span className="text-warning-700/80">
                    - ${d.totalAmount} appears {d.count}x
                  </span>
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
