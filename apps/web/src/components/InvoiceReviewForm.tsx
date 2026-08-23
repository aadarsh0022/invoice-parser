"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface LineItem {
  id: string;
  description: string;
  quantity: string | null;
  unitPrice: string | null;
  amount: string | null;
  confidence: number | null;
}

interface InvoiceData {
  id: string;
  status: string;
  confidenceScore: number | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  currency: string | null;
  subtotal: string | null;
  taxAmount: string | null;
  totalAmount: string | null;
  vendor: { name: string } | null;
  lineItems: LineItem[];
}

const LOW_CONFIDENCE = 0.85;

export function InvoiceReviewForm({ invoice, canReview }: { invoice: InvoiceData; canReview: boolean }) {
  const router = useRouter();
  const [fields, setFields] = useState({
    invoiceNumber: invoice.invoiceNumber ?? "",
    invoiceDate: invoice.invoiceDate?.slice(0, 10) ?? "",
    dueDate: invoice.dueDate?.slice(0, 10) ?? "",
    subtotal: invoice.subtotal ?? "",
    taxAmount: invoice.taxAmount ?? "",
    totalAmount: invoice.totalAmount ?? "",
  });
  const [saving, setSaving] = useState(false);

  function update(field: keyof typeof fields, value: string) {
    setFields((prev) => ({ ...prev, [field]: value }));
  }

  async function submitDecision(decision: "approve" | "reject") {
    setSaving(true);
    await fetch(`/api/invoices/${invoice.id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, fields }),
    });
    setSaving(false);
    router.refresh();
  }

  const overallConfidence = invoice.confidenceScore ?? 0;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="text-sm text-slate-500">Extraction confidence</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              overallConfidence >= LOW_CONFIDENCE ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
            }`}
          >
            {Math.round(overallConfidence * 100)}%
          </span>
          <span className="text-sm text-slate-500">Vendor: {invoice.vendor?.name ?? "Unknown"}</span>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Field label="Invoice number" value={fields.invoiceNumber} onChange={(v) => update("invoiceNumber", v)} />
          <Field label="Invoice date" type="date" value={fields.invoiceDate} onChange={(v) => update("invoiceDate", v)} />
          <Field label="Due date" type="date" value={fields.dueDate} onChange={(v) => update("dueDate", v)} />
          <Field label="Subtotal" value={String(fields.subtotal)} onChange={(v) => update("subtotal", v)} />
          <Field label="Tax" value={String(fields.taxAmount)} onChange={(v) => update("taxAmount", v)} />
          <Field label="Total" value={String(fields.totalAmount)} onChange={(v) => update("totalAmount", v)} />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-medium text-slate-700">Line items</div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
              <th className="px-5 py-2">Description</th>
              <th className="px-5 py-2">Qty</th>
              <th className="px-5 py-2">Unit price</th>
              <th className="px-5 py-2">Amount</th>
              <th className="px-5 py-2">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lineItems.map((li) => (
              <tr
                key={li.id}
                className={`border-b border-slate-50 ${
                  (li.confidence ?? 1) < LOW_CONFIDENCE ? "bg-amber-50" : ""
                }`}
              >
                <td className="px-5 py-3">{li.description}</td>
                <td className="px-5 py-3">{li.quantity ?? "—"}</td>
                <td className="px-5 py-3">{li.unitPrice ?? "—"}</td>
                <td className="px-5 py-3">{li.amount ?? "—"}</td>
                <td className="px-5 py-3">
                  {li.confidence != null ? `${Math.round(li.confidence * 100)}%` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canReview && invoice.status === "NEEDS_REVIEW" && (
        <div className="flex gap-3">
          <button
            onClick={() => submitDecision("approve")}
            disabled={saving}
            className="rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            Approve
          </button>
          <button
            onClick={() => submitDecision("reject")}
            disabled={saving}
            className="rounded-md bg-red-100 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-200 disabled:opacity-50"
          >
            Reject
          </button>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-500">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-brand-500 focus:outline-none"
      />
    </div>
  );
}
