"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Building2, Loader2, AlertTriangle, RotateCcw } from "lucide-react";
import { RawDataPanel } from "./RawDataPanel";

// Mirrors REVIEW_REASON_LABELS in modules/worker/src/checks.ts.
const REVIEW_REASON_LABELS: Record<string, string> = {
  missing_total: "No total amount was found",
  missing_invoice_number: "No invoice number was found",
  missing_vendor: "The vendor could not be identified",
  totals_mismatch: "Subtotal plus tax does not equal the total",
  line_items_mismatch: "Line items do not add up to the subtotal",
  invalid_date: "A date could not be read",
  due_before_issue: "Due date is before the invoice date",
  duplicate_invoice: "Same vendor and invoice number as an existing invoice",
  unusual_amount: "Total is far above this vendor's usual amount",
  low_confidence: "Extraction confidence is below the auto-approve threshold",
};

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
  errorMessage: string | null;
  confidenceScore: number | null;
  reviewReasons?: string[];
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  currency: string | null;
  subtotal: string | null;
  taxAmount: string | null;
  totalAmount: string | null;
  vendor: { name: string } | null;
  lineItems: LineItem[];
  rawExtractionJson: unknown;
}

const LOW_CONFIDENCE = 0.85;
const PENDING_STATUSES = new Set(["QUEUED", "PROCESSING"]);

export function InvoiceReviewForm({ invoice, canReview }: { invoice: InvoiceData; canReview: boolean }) {
  const router = useRouter();
  const [reprocessing, setReprocessing] = useState(false);
  const [reprocessError, setReprocessError] = useState<string | null>(null);

  const pending = PENDING_STATUSES.has(invoice.status);

  useEffect(() => {
    if (!pending) return;
    const interval = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(interval);
  }, [pending, router]);

  async function reprocess() {
    setReprocessing(true);
    setReprocessError(null);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/reprocess`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setReprocessError(body.error ?? "Could not reprocess this invoice");
      }
    } catch {
      setReprocessError("Network error. Try again.");
    } finally {
      setReprocessing(false);
      router.refresh();
    }
  }

  if (pending) {
    return (
      <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
        <Loader2 size={22} className="animate-spin text-brand-500" />
        <div>
          <p className="text-sm font-medium text-ink">
            {invoice.status === "QUEUED" ? "Queued for processing..." : "Extracting invoice data..."}
          </p>
          <p className="mt-1 text-xs text-slate-400">This updates automatically - no need to reload.</p>
        </div>
      </div>
    );
  }

  if (invoice.status === "FAILED") {
    return (
      <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-50 text-danger-700">
          <AlertTriangle size={20} />
        </div>
        <div>
          <p className="text-sm font-medium text-ink">Processing failed</p>
          {invoice.errorMessage && (
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">{invoice.errorMessage}</p>
          )}
        </div>
        {canReview && (
          <button onClick={reprocess} disabled={reprocessing} className="btn-secondary mt-2">
            <RotateCcw size={14} /> {reprocessing ? "Reprocessing..." : "Reprocess"}
          </button>
        )}
        {reprocessError && <p className="text-sm text-danger-700">{reprocessError}</p>}
        {invoice.rawExtractionJson != null && (
          <div className="mt-4 w-full max-w-md text-left">
            <RawDataPanel data={invoice.rawExtractionJson} />
          </div>
        )}
      </div>
    );
  }

  return (
    <ReviewedInvoice
      invoice={invoice}
      canReview={canReview}
      onReprocess={reprocess}
      reprocessing={reprocessing}
      reprocessError={reprocessError}
    />
  );
}

function ReviewedInvoice({
  invoice,
  canReview,
  onReprocess,
  reprocessing,
  reprocessError,
}: {
  invoice: InvoiceData;
  canReview: boolean;
  onReprocess: () => void;
  reprocessing: boolean;
  reprocessError: string | null;
}) {
  const router = useRouter();
  const [fields, setFields] = useState({
    invoiceNumber: invoice.invoiceNumber ?? "",
    invoiceDate: invoice.invoiceDate?.slice(0, 10) ?? "",
    dueDate: invoice.dueDate?.slice(0, 10) ?? "",
    subtotal: invoice.subtotal ?? "",
    taxAmount: invoice.taxAmount ?? "",
    totalAmount: invoice.totalAmount ?? "",
  });
  const [saving, setSaving] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof typeof fields, value: string) {
    setFields((prev) => ({ ...prev, [field]: value }));
  }

  async function submitDecision(decision: "approve" | "reject") {
    setSaving(decision);
    setError(null);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, fields }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Could not save the review");
      }
      router.refresh();
    } catch {
      setError("Network error. Your review was not saved.");
    } finally {
      setSaving(null);
    }
  }

  const reasons = (invoice.reviewReasons ?? []).filter((r) => r !== "low_confidence");

  const overallConfidence = invoice.confidenceScore ?? 0;
  const confident = overallConfidence >= LOW_CONFIDENCE;

  return (
    <div className="space-y-5">
      <div className="card p-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <span
            className={`badge ${confident ? "bg-success-50 text-success-700" : "bg-warning-50 text-warning-700"}`}
          >
            {Math.round(overallConfidence * 100)}% confidence
          </span>
          <div className="flex items-center gap-1.5 text-sm text-slate-500">
            <Building2 size={14} className="text-slate-400" />
            {invoice.vendor?.name ?? "Unknown vendor"}
          </div>
        </div>

        {invoice.status === "NEEDS_REVIEW" && reasons.length > 0 && (
          <div className="mb-5 rounded-lg bg-warning-50 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-sm font-medium text-warning-700">
              <AlertTriangle size={14} /> Check before approving
            </p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-slate-600">
              {reasons.map((r) => (
                <li key={r}>{REVIEW_REASON_LABELS[r] ?? r}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Invoice number" value={fields.invoiceNumber} onChange={(v) => update("invoiceNumber", v)} />
          <Field label="Invoice date" type="date" value={fields.invoiceDate} onChange={(v) => update("invoiceDate", v)} />
          <Field label="Due date" type="date" value={fields.dueDate} onChange={(v) => update("dueDate", v)} />
          <Field label="Subtotal" value={String(fields.subtotal)} onChange={(v) => update("subtotal", v)} />
          <Field label="Tax" value={String(fields.taxAmount)} onChange={(v) => update("taxAmount", v)} />
          <Field label="Total" value={String(fields.totalAmount)} onChange={(v) => update("totalAmount", v)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-border px-5 py-3.5 text-sm font-medium text-slate-700">Line items</div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-medium uppercase tracking-wide text-slate-400">
              <th className="px-5 py-2.5">Description</th>
              <th className="px-5 py-2.5">Qty</th>
              <th className="px-5 py-2.5">Unit price</th>
              <th className="px-5 py-2.5">Amount</th>
              <th className="px-5 py-2.5">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lineItems.map((li) => {
              const lowConf = (li.confidence ?? 1) < LOW_CONFIDENCE;
              return (
                <tr key={li.id} className={`border-b border-border last:border-0 ${lowConf ? "bg-warning-50/50" : ""}`}>
                  <td className="px-5 py-3">{li.description}</td>
                  <td className="px-5 py-3 tabular-nums text-slate-600">{li.quantity ?? "—"}</td>
                  <td className="px-5 py-3 tabular-nums text-slate-600">{li.unitPrice ?? "—"}</td>
                  <td className="px-5 py-3 tabular-nums text-slate-700">{li.amount ?? "—"}</td>
                  <td className="px-5 py-3 tabular-nums text-slate-500">
                    {li.confidence != null ? `${Math.round(li.confidence * 100)}%` : "—"}
                  </td>
                </tr>
              );
            })}
            {invoice.lineItems.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-400">
                  No line items extracted.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <RawDataPanel data={invoice.rawExtractionJson} />

      {(error || reprocessError) && (
        <p className="flex items-center gap-1.5 text-sm text-danger-700">
          <AlertTriangle size={14} /> {error ?? reprocessError}
        </p>
      )}

      <div className="flex items-center justify-between">
        {canReview && invoice.status === "NEEDS_REVIEW" ? (
          <div className="flex gap-3">
            <button onClick={() => submitDecision("approve")} disabled={saving !== null} className="btn-primary bg-success-500 hover:bg-success-700">
              <CheckCircle2 size={15} /> {saving === "approve" ? "Approving..." : "Approve"}
            </button>
            <button onClick={() => submitDecision("reject")} disabled={saving !== null} className="btn-danger-ghost">
              <XCircle size={15} /> {saving === "reject" ? "Rejecting..." : "Reject"}
            </button>
          </div>
        ) : (
          <div />
        )}
        {canReview && (invoice.status === "NEEDS_REVIEW" || invoice.status === "REJECTED") && (
          <button onClick={onReprocess} disabled={reprocessing} className="btn-secondary text-sm">
            <RotateCcw size={14} /> {reprocessing ? "Reprocessing..." : "Reprocess"}
          </button>
        )}
      </div>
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
      <label className="label">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className="input" />
    </div>
  );
}
