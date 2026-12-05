import { notFound } from "next/navigation";
import { ExternalLink, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext, hasRole } from "@/lib/tenant";
import { InvoiceReviewForm } from "@/components/InvoiceReviewForm";
import { StatusBadge } from "@/components/StatusBadge";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireTenantContext();
  const { id } = await params;

  const invoice = await prisma.invoice.findFirst({
    where: { id, organizationId: ctx.organizationId },
    include: { lineItems: true, vendor: true },
  });

  if (!invoice) notFound();

  return (
    <div className="max-w-4xl">
      <Link href="/invoices" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft size={14} /> Back to invoices
      </Link>

      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {invoice.invoiceNumber || invoice.fileName}
          </h1>
          <StatusBadge status={invoice.status} />
        </div>
        <a
          href={`/api/invoices/${invoice.id}/file`}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary text-sm"
        >
          <ExternalLink size={14} /> View source
        </a>
      </div>

      <InvoiceReviewForm invoice={JSON.parse(JSON.stringify(invoice))} canReview={hasRole(ctx, "REVIEWER")} />
    </div>
  );
}
