import { MockOCRProvider } from "./providers/mockProvider";
import { DocumentAiProvider } from "./providers/documentAiProvider";
import { OllamaVisionProvider } from "./providers/ollamaVisionProvider";
import type { OCRProvider } from "./types";

export * from "./types";
export { MockOCRProvider } from "./providers/mockProvider";
export { DocumentAiProvider } from "./providers/documentAiProvider";
export { OllamaVisionProvider } from "./providers/ollamaVisionProvider";

/**
 * Selects the OCR provider based on env config. Defaults to the mock
 * provider so the pipeline runs without any GCP setup; set
 * OCR_PROVIDER=document-ai for Google Document AI, or
 * OCR_PROVIDER=ollama-vision for a fully self-hosted local model.
 */
export function getOCRProvider(): OCRProvider {
  if (process.env.OCR_PROVIDER === "ollama-vision") {
    return new OllamaVisionProvider({
      baseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
      model: process.env.OLLAMA_MODEL ?? "moondream",
    });
  }

  if (process.env.OCR_PROVIDER === "document-ai") {
    const projectId = process.env.GCP_PROJECT_ID;
    const location = process.env.GCP_LOCATION;
    const processorId = process.env.DOCAI_PROCESSOR_ID;

    if (!projectId || !location || !processorId) {
      throw new Error(
        "OCR_PROVIDER=document-ai requires GCP_PROJECT_ID, GCP_LOCATION, and DOCAI_PROCESSOR_ID to be set"
      );
    }

    return new DocumentAiProvider({
      projectId,
      location,
      processorId,
      credentialsPath: process.env.GOOGLE_APPLICATION_CREDENTIALS,
    });
  }

  return new MockOCRProvider();
}
