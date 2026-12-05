import { mkdir, readFile, rm, writeFile } from "fs/promises";
import { dirname, isAbsolute, relative, resolve } from "path";
import type { StorageProvider, UploadResult } from "../types";

// Set STORAGE_PROVIDER=s3 to switch to S3 in staging/prod.
export class LocalDiskStorageProvider implements StorageProvider {
  readonly name = "local-disk";
  private rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = resolve(rootDir);
  }

  /** Resolves a key inside the storage root; refuses anything that escapes it (e.g. "../"). */
  private pathFor(key: string): string {
    if (!key || key.includes(String.fromCharCode(0))) {
      throw new Error("Invalid storage key");
    }
    const filePath = resolve(this.rootDir, key);
    const rel = relative(this.rootDir, filePath);
    if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
      throw new Error("Invalid storage key");
    }
    return filePath;
  }

  async put(key: string, data: Buffer, _contentType: string): Promise<UploadResult> {
    const filePath = this.pathFor(key);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, data);
    return { key, url: `/api/files/${encodeURIComponent(key)}` };
  }

  async get(key: string): Promise<Buffer> {
    return readFile(this.pathFor(key));
  }

  async delete(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }
}
