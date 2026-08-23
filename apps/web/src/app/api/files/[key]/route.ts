import { NextRequest, NextResponse } from "next/server";
import { getStorageProvider } from "@invoice-parser/storage";
import { requireTenantContext } from "@/lib/tenant";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  await requireTenantContext();

  const { key } = await params;
  const storage = getStorageProvider();

  try {
    const buffer = await storage.get(decodeURIComponent(key));
    return new NextResponse(new Uint8Array(buffer), {
      headers: { "Content-Type": "application/octet-stream" },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
