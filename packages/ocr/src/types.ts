export interface ExtractedLineItem {
  description: string;
  quantity?: number;
  unitPrice?: number;
  amount?: number;
  confidence: number;
}

export interface ExtractedInvoiceData {
  vendorName?: string;
  vendorTaxId?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  currency?: string;
  subtotal?: number;
  taxAmount?: number;
  totalAmount?: number;
  lineItems: ExtractedLineItem[];
  /** Overall document-level confidence, 0-1 */
  documentConfidence: number;
  /** Raw provider response, stored for audit / re-processing */
  raw: unknown;
}

export interface OCRProvider {
  readonly name: string;
  extract(fileBuffer: Buffer, mimeType: string): Promise<ExtractedInvoiceData>;
}
