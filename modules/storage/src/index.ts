import { homedir } from "os";
import { join } from "path";
import { LocalDiskStorageProvider } from "./providers/localDiskProvider";
import { S3StorageProvider } from "./providers/s3Provider";
import type { StorageProvider } from "./types";

export * from "./types";
export { LocalDiskStorageProvider } from "./providers/localDiskProvider";
export { S3StorageProvider } from "./providers/s3Provider";

export function getStorageProvider(): StorageProvider {
  if (process.env.STORAGE_PROVIDER === "s3") {
    const bucket = process.env.S3_BUCKET;
    const region = process.env.S3_REGION;
    if (!bucket || !region) {
      throw new Error("STORAGE_PROVIDER=s3 requires S3_BUCKET and S3_REGION");
    }
    return new S3StorageProvider({ bucket, region });
  }

  // Must be an absolute, process-independent path: the web app and the worker
  // run as separate processes with different cwds, so a relative default like
  // "./storage-local" would resolve to two different folders on disk.
  const root = process.env.LOCAL_STORAGE_DIR || join(homedir(), ".invoice-parser-pro", "storage-local");
  return new LocalDiskStorageProvider(root);
}
