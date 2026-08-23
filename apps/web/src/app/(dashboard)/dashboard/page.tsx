import Link from "next/link";
import { FileStack, AlertTriangle, CheckCircle2, XCircle, Upload } from "lucide-react";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { StatCard } from "@/components/StatCard";
import { PageHeader } from "@/components/PageHeader";
import { InvoiceTable } from "@/components/InvoiceTable";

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
      <PageHeader
        title="Overview"
        description="Everything moving through your invoice pipeline right now."
        actions={
          <Link href="/invoices/upload" className="btn-primary">
            <Upload size={15} /> Upload invoice
          </Link>
        }
      />

      <div className="mb-7 grid grid-cols-4 gap-4">
        <StatCard label="Total invoices" value={total} icon={FileStack} accent="brand" />
        <StatCard label="Needs review" value={needsReview} icon={AlertTriangle} accent="amber" />
        <StatCard label="Approved" value={approved} icon={CheckCircle2} accent="green" />
        <StatCard label="Failed" value={failed} icon={XCircle} accent="red" />
      </div>

      <div className="card">
        <div className="border-b border-border px-5 py-4 text-sm font-medium text-slate-700">Recent invoices</div>
        <InvoiceTable
          invoices={recent}
          emptyHint={
            <>
              No invoices yet.{" "}
              <Link href="/invoices/upload" className="font-medium text-brand-600 hover:underline">
                Upload one
              </Link>
              .
            </>
          }
        />
      </div>
    </div>
  );
}
