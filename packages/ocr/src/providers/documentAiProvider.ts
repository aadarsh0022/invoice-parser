import { DocumentProcessorServiceClient } from "@google-cloud/documentai";
import type { ExtractedInvoiceData, ExtractedLineItem, OCRProvider } from "../types";

interface DocumentAiConfig {
  projectId: string;
  location: string;
  processorId: string;
  /** Path to service account JSON, or leave unset to use ADC */
  credentialsPath?: string;
}

/**
 * Real Google Document AI implementation. Requires a GCP project with a
 * Document AI Invoice Parser processor and a service account key.
 * Wire up via env vars: GCP_PROJECT_ID, GCP_LOCATION, DOCAI_PROCESSOR_ID,
 * GOOGLE_APPLICATION_CREDENTIALS (path to the service account JSON).
 */
export class DocumentAiProvider implements OCRProvider {
  readonly name = "google-document-ai";
  private client: DocumentProcessorServiceClient;
  private config: DocumentAiConfig;

  constructor(config: DocumentAiConfig) {
    this.config = config;
    this.client = new DocumentProcessorServiceClient(
      config.credentialsPath ? { keyFilename: config.credentialsPath } : {}
    );
  }

  async extract(fileBuffer: Buffer, mimeType: string): Promise<ExtractedInvoiceData> {
    const name = `projects/${this.config.projectId}/locations/${this.config.location}/processors/${this.config.processorId}`;

    const [result] = await this.client.processDocument({
      name,
      rawDocument: {
        content: fileBuffer.toString("base64"),
        mimeType,
      },
    });

    const document = result.document;
    const entities = document?.entities ?? [];

    const getEntity = (type: string) => entities.find((e) => e.type === type);
    const getNumber = (type: string): number | undefined => {
      const val = getEntity(type)?.normalizedValue?.text ?? getEntity(type)?.mentionText;
      return val ? Number(String(val).replace(/[^0-9.-]/g, "")) : undefined;
    };

    const lineItemEntities = entities.filter((e) => e.type === "line_item");
    const lineItems: ExtractedLineItem[] = lineItemEntities.map((li) => {
      const props = li.properties ?? [];
      const find = (t: string) => props.find((p) => p.type === `line_item/${t}`);
      return {
        description: find("description")?.mentionText ?? "Unknown item",
        quantity: find("quantity")?.mentionText ? Number(find("quantity")!.mentionText) : undefined,
        unitPrice: find("unit_price")?.mentionText
          ? Number(String(find("unit_price")!.mentionText).replace(/[^0-9.-]/g, ""))
          : undefined,
        amount: find("amount")?.mentionText
          ? Number(String(find("amount")!.mentionText).replace(/[^0-9.-]/g, ""))
          : undefined,
        confidence: li.confidence ?? 0,
      };
    });

    const confidences = entities.map((e) => e.confidence ?? 0);
    const documentConfidence =
      confidences.length > 0 ? confidences.reduce((a, b) => a + b, 0) / confidences.length : 0;

    return {
      vendorName: getEntity("supplier_name")?.mentionText,
      vendorTaxId: getEntity("supplier_tax_id")?.mentionText,
      invoiceNumber: getEntity("invoice_id")?.mentionText,
      invoiceDate: getEntity("invoice_date")?.normalizedValue?.text,
      dueDate: getEntity("due_date")?.normalizedValue?.text,
      currency: getEntity("currency")?.mentionText,
      subtotal: getNumber("net_amount"),
      taxAmount: getNumber("total_tax_amount"),
      totalAmount: getNumber("total_amount"),
      lineItems,
      documentConfidence,
      raw: document,
    };
  }
}
