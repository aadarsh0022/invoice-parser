import { prisma, InvoiceStatus } from "@invoice-parser/db";

/** Keeps Vendor.averageInvoiceAmount in step with approved invoices (used for anomaly checks). */
export async function refreshVendorAverage(organizationId: string, vendorId: string): Promise<void> {
  const agg = await prisma.invoice.aggregate({
    where: { organizationId, vendorId, status: InvoiceStatus.APPROVED },
    _avg: { totalAmount: true },
  });
  await prisma.vendor.updateMany({
    where: { id: vendorId, organizationId },
    data: { averageInvoiceAmount: agg._avg.totalAmount },
  });
}
