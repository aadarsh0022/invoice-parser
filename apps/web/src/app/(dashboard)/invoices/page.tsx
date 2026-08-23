import Link from "next/link";
import { Upload } from "lucide-react";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { PageHeader } from "@/components/PageHeader";
import { InvoiceTable } from "@/components/InvoiceTable";

const FILTERS = [
  { value: undefined, label: "All" },
  { value: "NEEDS_REVIEW", label: "Needs review" },
  { value: "APPROVED", label: "Approved" },
  { value: "QUEUED", label: "Queued" },
  { value: "PROCESSING", label: "Processing" },
  { value: "FAILED", label: "Failed" },
];

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await requireTenantContext();
  const { status } = await searchParams;

  const invoices = await prisma.invoice.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(status ? { status: status as any } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: { vendor: true },
    take: 100,
  });

  return (
    <div>
      <PageHeader
        title="Invoices"
        description={`${invoices.length} showing`}
        actions={
          <Link href="/invoices/upload" className="btn-primary">
            <Upload size={15} /> Upload
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const active = (status ?? undefined) === f.value;
          return (
            <Link
              key={f.label}
              href={f.value ? `/invoices?status=${f.value}` : "/invoices"}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                active ? "bg-ink text-white" : "border border-border bg-surface text-slate-600 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      <div className="card">
        <InvoiceTable invoices={invoices} emptyHint="No invoices match this filter." />
      </div>
    </div>
  );
}
