import type { LucideIcon } from "lucide-react";

const ACCENTS: Record<string, { icon: string; ring: string }> = {
  default: { icon: "bg-slate-100 text-slate-600", ring: "" },
  brand: { icon: "bg-brand-50 text-brand-600", ring: "" },
  amber: { icon: "bg-warning-50 text-warning-700", ring: "" },
  green: { icon: "bg-success-50 text-success-700", ring: "" },
  red: { icon: "bg-danger-50 text-danger-700", ring: "" },
};

export function StatCard({
  label,
  value,
  icon: Icon,
  accent = "default",
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  accent?: "default" | "brand" | "amber" | "green" | "red";
}) {
  const styles = ACCENTS[accent];

  return (
    <div className="card flex items-start justify-between p-5">
      <div>
        <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
        <div className="mt-1.5 text-2xl font-semibold text-ink">{value}</div>
      </div>
      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${styles.icon}`}>
        <Icon size={18} />
      </div>
    </div>
  );
}
