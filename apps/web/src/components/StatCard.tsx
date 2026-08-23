const ACCENTS: Record<string, string> = {
  default: "text-slate-900",
  amber: "text-amber-600",
  green: "text-green-600",
  red: "text-red-600",
};

export function StatCard({
  label,
  value,
  accent = "default",
}: {
  label: string;
  value: number;
  accent?: "default" | "amber" | "green" | "red";
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${ACCENTS[accent]}`}>{value}</div>
    </div>
  );
}
