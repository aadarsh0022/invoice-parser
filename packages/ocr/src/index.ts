import { MockOCRProvider } from "./providers/mockProvider";
import { DocumentAiProvider } from "./providers/documentAiProvider";
import type { OCRProvider } from "./types";

export * from "./types";
export { MockOCRProvider } from "./providers/mockProvider";
export { DocumentAiProvider } from "./providers/documentAiProvider";

/**
 * Selects the OCR provider based on env config. Defaults to the mock
 * provider so the pipeline runs without any GCP setup; set
 * OCR_PROVIDER=document-ai once real credentials are available.
 */
export function getOCRProvider(): OCRProvider {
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
