"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";

export function ReprocessButton({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      onClick={async (e) => {
        e.preventDefault();
        setBusy(true);
        await fetch(`/api/invoices/${invoiceId}/reprocess`, { method: "POST" });
        setBusy(false);
        router.refresh();
      }}
      disabled={busy}
      className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
    >
      <RotateCcw size={12} className={busy ? "animate-spin" : ""} /> {busy ? "Reprocessing..." : "Reprocess"}
    </button>
  );
}
