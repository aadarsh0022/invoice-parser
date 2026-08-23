"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";

export function SpendChart({ data }: { data: { month: string; total: number }[] }) {
  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">Not enough approved invoices yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: -16 }}>
        <CartesianGrid vertical={false} stroke="#eef0f5" />
        <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: "#f6f7fb" }}
          contentStyle={{ borderRadius: 10, border: "1px solid #e6e8ef", fontSize: 13, boxShadow: "0 8px 24px -4px rgb(15 23 42 / 0.12)" }}
        />
        <Bar dataKey="total" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
}
