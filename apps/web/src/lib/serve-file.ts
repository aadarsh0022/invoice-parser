import { NextResponse } from "next/server";
import { getStorageProvider } from "@invoice-parser/storage";

const SERVABLE = new Set(["application/pdf", "image/png", "image/jpeg"]);

/**
 * Streams a stored invoice file back to its owner. Works the same for local
 * disk and S3 (presigned S3 URLs saved at upload time expire after an hour,
 * so links always go through the app instead).
 */
export async function serveInvoiceFile(file: { fileKey: string; fileName: string; mimeType: string }) {
  let buffer: Buffer;
  try {
    buffer = await getStorageProvider().get(file.fileKey);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const contentType = SERVABLE.has(file.mimeType) ? file.mimeType : "application/octet-stream";
  const asciiName = file.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `inline; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
