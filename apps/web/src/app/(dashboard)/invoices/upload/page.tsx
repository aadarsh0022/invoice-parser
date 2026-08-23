"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud, FileText, X, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";

export default function UploadPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setBusy(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("/api/invoices/upload", { method: "POST", body: formData });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Upload failed");
      setBusy(false);
      return;
    }

    const { invoiceId } = await res.json();
    router.push(`/invoices/${invoiceId}`);
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Upload invoice" description="PDF, PNG, or JPEG - up to 10MB." />

      <form onSubmit={handleSubmit} className="card p-6">
        {!file ? (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={onDrop}
            className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
              dragActive ? "border-brand-400 bg-brand-50" : "border-border-strong hover:border-brand-300 hover:bg-slate-50"
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <UploadCloud size={22} />
            </div>
            <div>
              <p className="text-sm font-medium text-ink">Drop a file or click to browse</p>
              <p className="mt-1 text-xs text-slate-400">PDF, PNG, or JPEG</p>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-border-strong bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                <FileText size={17} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                <p className="text-xs text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-600"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-danger-50 px-3 py-2.5 text-sm text-danger-700">
            <AlertCircle size={15} className="shrink-0" />
            {error}
          </div>
        )}

        <button type="submit" disabled={!file || busy} className="btn-primary mt-5 w-full">
          {busy ? "Uploading..." : "Upload & queue for processing"}
        </button>
      </form>
    </div>
  );
}
