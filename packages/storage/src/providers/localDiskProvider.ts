import { mkdir, readFile, rm, writeFile } from "fs/promises";
import { dirname, join } from "path";
import type { StorageProvider, UploadResult } from "../types";

// Set STORAGE_PROVIDER=s3 to switch to S3 in staging/prod.
export class LocalDiskStorageProvider implements StorageProvider {
  readonly name = "local-disk";
  private rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = rootDir;
  }

  private pathFor(key: string): string {
    return join(this.rootDir, key);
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
