import Link from "next/link";
import { FileText, Inbox } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { ReprocessButton } from "./ReprocessButton";

interface Row {
  id: string;
  invoiceNumber: string | null;
  fileName: string;
  status: string;
  totalAmount: { toString(): string } | null;
  currency: string | null;
  confidenceScore: number | null;
  createdAt: Date;
  vendor: { name: string } | null;
}

export function InvoiceTable({ invoices, emptyHint }: { invoices: Row[]; emptyHint?: React.ReactNode }) {
  if (invoices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-50">
          <Inbox size={20} className="text-slate-400" />
        </div>
        <p className="text-sm text-slate-500">{emptyHint ?? "No invoices to show."}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-medium uppercase tracking-wide text-slate-400">
            <th className="px-5 py-3">Invoice</th>
            <th className="px-5 py-3">Vendor</th>
            <th className="px-5 py-3">Status</th>
            <th className="px-5 py-3">Total</th>
            <th className="px-5 py-3">Confidence</th>
            <th className="px-5 py-3">Uploaded</th>
            <th className="px-5 py-3" />
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => (
            <tr key={inv.id} className="border-b border-border last:border-0 hover:bg-slate-50/70">
              <td className="px-5 py-3.5">
                <Link href={`/invoices/${inv.id}`} className="flex items-center gap-2 font-medium text-brand-700 hover:text-brand-800">
                  <FileText size={15} className="shrink-0 text-slate-300" />
                  {inv.invoiceNumber || inv.fileName}
                </Link>
              </td>
              <td className="px-5 py-3.5 text-slate-600">{inv.vendor?.name ?? "—"}</td>
              <td className="px-5 py-3.5">
                <StatusBadge status={inv.status} />
              </td>
              <td className="px-5 py-3.5 tabular-nums text-slate-700">
                {inv.totalAmount ? `${inv.currency ?? "USD"} ${inv.totalAmount}` : "—"}
              </td>
              <td className="px-5 py-3.5 tabular-nums text-slate-500">
                {inv.confidenceScore != null ? `${Math.round(inv.confidenceScore * 100)}%` : "—"}
              </td>
              <td className="px-5 py-3.5 text-slate-400">{inv.createdAt.toLocaleDateString()}</td>
              <td className="px-5 py-3.5 text-right">
                {(inv.status === "FAILED" || inv.status === "REJECTED") && <ReprocessButton invoiceId={inv.id} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
