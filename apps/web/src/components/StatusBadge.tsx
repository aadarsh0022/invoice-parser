import { CheckCircle2, Clock, Loader2, AlertTriangle, XCircle } from "lucide-react";

const STATUS_CONFIG: Record<string, { label: string; className: string; icon: typeof Clock }> = {
  QUEUED: { label: "Queued", className: "bg-slate-100 text-slate-600", icon: Clock },
  PROCESSING: { label: "Processing", className: "bg-blue-50 text-blue-700", icon: Loader2 },
  NEEDS_REVIEW: { label: "Needs review", className: "bg-warning-50 text-warning-700", icon: AlertTriangle },
  APPROVED: { label: "Approved", className: "bg-success-50 text-success-700", icon: CheckCircle2 },
  REJECTED: { label: "Rejected", className: "bg-danger-50 text-danger-700", icon: XCircle },
  FAILED: { label: "Failed", className: "bg-danger-50 text-danger-700", icon: XCircle },
};

export function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? { label: status, className: "bg-slate-100 text-slate-600", icon: Clock };
  const Icon = config.icon;

  return (
    <span className={`badge ${config.className}`}>
      <Icon size={12} className={status === "PROCESSING" ? "animate-spin" : ""} />
      {config.label}
    </span>
  );
}
