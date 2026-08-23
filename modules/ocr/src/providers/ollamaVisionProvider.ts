import type { ExtractedInvoiceData, ExtractedLineItem, OCRProvider } from "../types";

interface OllamaVisionConfig {
  baseUrl: string;
  model: string;
}

const EXTRACTION_PROMPT = `You are an invoice data extraction engine. Look at the attached invoice image and
return ONLY a single JSON object (no markdown fences, no commentary) with this exact shape:

{
  "vendorName": string | null,
  "vendorTaxId": string | null,
  "invoiceNumber": string | null,
  "invoiceDate": "YYYY-MM-DD" | null,
  "dueDate": "YYYY-MM-DD" | null,
  "currency": string | null,
  "subtotal": number | null,
  "taxAmount": number | null,
  "totalAmount": number | null,
  "lineItems": [ { "description": string, "quantity": number | null, "unitPrice": number | null, "amount": number | null } ],
  "confidence": number
}

"confidence" is your own estimate (0-1) of how certain you are about the extraction as a whole.
If a field isn't visible on the invoice, use null. Respond with raw JSON only.`;

/**
 * Self-hosted alternative to Document AI - runs a local vision-capable LLM
 * via Ollama (docker-compose service "ollama") and asks it to return
 * structured invoice fields directly, skipping a separate OCR-then-parse
 * step. No cloud account, no per-page billing. Quality depends on which
 * model you pull; llama3.2-vision or qwen2-vl give better results than the
 * default lightweight "moondream" if you have the disk/RAM for them.
 */
export class OllamaVisionProvider implements OCRProvider {
  readonly name = "ollama-vision";
  private config: OllamaVisionConfig;

  constructor(config: OllamaVisionConfig) {
    this.config = config;
  }

  async extract(fileBuffer: Buffer, mimeType: string): Promise<ExtractedInvoiceData> {
    if (mimeType === "application/pdf") {
      throw new Error(
        "OllamaVisionProvider only accepts image input (PNG/JPEG). Convert PDFs to images before upload, or use OCR_PROVIDER=document-ai for PDF support."
      );
    }

    const res = await fetch(`${this.config.baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.config.model,
        prompt: EXTRACTION_PROMPT,
        images: [fileBuffer.toString("base64")],
        stream: false,
        format: "json",
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama request failed: ${res.status} ${await res.text()}`);
    }

    const body = (await res.json()) as { response: string };
    const parsed = JSON.parse(body.response) as {
      vendorName: string | null;
      vendorTaxId: string | null;
      invoiceNumber: string | null;
      invoiceDate: string | null;
      dueDate: string | null;
      currency: string | null;
      subtotal: number | null;
      taxAmount: number | null;
      totalAmount: number | null;
      lineItems: Array<{ description: string; quantity: number | null; unitPrice: number | null; amount: number | null }>;
      confidence: number;
    };

    const lineItems: ExtractedLineItem[] = (parsed.lineItems ?? []).map((li) => ({
      description: li.description,
      quantity: li.quantity ?? undefined,
      unitPrice: li.unitPrice ?? undefined,
      amount: li.amount ?? undefined,
      confidence: parsed.confidence,
    }));

    return {
      vendorName: parsed.vendorName ?? undefined,
      vendorTaxId: parsed.vendorTaxId ?? undefined,
      invoiceNumber: parsed.invoiceNumber ?? undefined,
      invoiceDate: parsed.invoiceDate ?? undefined,
      dueDate: parsed.dueDate ?? undefined,
      currency: parsed.currency ?? undefined,
      subtotal: parsed.subtotal ?? undefined,
      taxAmount: parsed.taxAmount ?? undefined,
      totalAmount: parsed.totalAmount ?? undefined,
      lineItems,
      documentConfidence: parsed.confidence,
      raw: parsed,
    };
  }
}
