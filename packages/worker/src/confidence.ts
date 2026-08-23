/**
 * Confidence-based routing: invoices at or above the threshold are
 * auto-approved, everything else is routed to the human review queue.
 * Threshold is configurable per deployment via env since different orgs
 * will want different risk tolerance.
 */
export const AUTO_APPROVE_THRESHOLD = Number(process.env.AUTO_APPROVE_CONFIDENCE_THRESHOLD ?? 0.85);

export function shouldAutoApprove(documentConfidence: number): boolean {
  return documentConfidence >= AUTO_APPROVE_THRESHOLD;
}

export function normalizeVendorKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
