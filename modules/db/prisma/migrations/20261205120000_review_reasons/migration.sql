-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "reviewReasons" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Speeds up the duplicate-invoice check (same vendor + invoice number).
CREATE INDEX "Invoice_organizationId_vendorId_invoiceNumber_idx" ON "Invoice"("organizationId", "vendorId", "invoiceNumber");
