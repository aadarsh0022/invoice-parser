import Link from "next/link";
import { prisma } from "@invoice-parser/db";
import { requireTenantContext } from "@/lib/tenant";

const STATUS_STYLES: Record<string, string> = {
  QUEUED: "bg-slate-100 text-slate-600",
  PROCESSING: "bg-blue-100 text-blue-700",
  NEEDS_REVIEW: "bg-amber-100 text-amber-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  FAILED: "bg-red-100 text-red-700",
};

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

  const filters = ["ALL", "NEEDS_REVIEW", "APPROVED", "QUEUED", "PROCESSING", "FAILED"];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Invoices</h1>
        <Link
          href="/invoices/upload"
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Upload
        </Link>
      </div>

      <div className="mb-4 flex gap-2">
        {filters.map((f) => (
          <Link
            key={f}
            href={f === "ALL" ? "/invoices" : `/invoices?status=${f}`}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              (status ?? "ALL") === f ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            {f.replace("_", " ")}
          </Link>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
              <th className="px-5 py-2">Invoice</th>
              <th className="px-5 py-2">Vendor</th>
              <th className="px-5 py-2">Status</th>
              <th className="px-5 py-2">Total</th>
              <th className="px-5 py-2">Confidence</th>
              <th className="px-5 py-2">Uploaded</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id} className="border-b border-slate-50 hover:bg-slate-50">
                <td className="px-5 py-3">
                  <Link href={`/invoices/${inv.id}`} className="font-medium text-brand-600 hover:underline">
                    {inv.invoiceNumber ?? inv.fileName}
                  </Link>
                </td>
                <td className="px-5 py-3 text-slate-600">{inv.vendor?.name ?? "—"}</td>
                <td className="px-5 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[inv.status] ?? ""}`}>
                    {inv.status.replace("_", " ")}
                  </span>
                </td>
                <td className="px-5 py-3 text-slate-600">
                  {inv.totalAmount ? `${inv.currency ?? "USD"} ${inv.totalAmount}` : "—"}
                </td>
                <td className="px-5 py-3 text-slate-600">
                  {inv.confidenceScore ? `${Math.round(inv.confidenceScore * 100)}%` : "—"}
                </td>
                <td className="px-5 py-3 text-slate-400">{inv.createdAt.toLocaleDateString()}</td>
              </tr>
            ))}
            {invoices.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                  No invoices match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
