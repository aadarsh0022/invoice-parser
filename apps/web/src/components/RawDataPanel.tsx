"use client";

import { useState } from "react";
import { Code2, ChevronDown, ChevronUp } from "lucide-react";

export function RawDataPanel({ data }: { data: unknown }) {
  const [open, setOpen] = useState(false);

  if (data == null) return null;

  return (
    <div className="card overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <span className="flex items-center gap-2">
          <Code2 size={15} className="text-slate-400" /> Raw extraction data
        </span>
        {open ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
      </button>
      {open && (
        <pre className="overflow-x-auto border-t border-border bg-slate-900 px-5 py-4 text-xs leading-relaxed text-slate-100">
          {JSON.stringify(data, null, 2)}
        </pre>
      )}
    </div>
  );
}
