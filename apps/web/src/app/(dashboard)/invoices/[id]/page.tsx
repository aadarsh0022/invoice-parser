import { notFound } from "next/navigation";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";
import { InvoiceReviewForm } from "@/components/InvoiceReviewForm";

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
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">
          {invoice.invoiceNumber ?? invoice.fileName}
        </h1>
        <a
          href={invoice.fileUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-brand-600 hover:underline"
        >
          View source file
        </a>
      </div>

      <InvoiceReviewForm invoice={JSON.parse(JSON.stringify(invoice))} canReview={ctx.role !== "VIEWER"} />
    </div>
  );
}
