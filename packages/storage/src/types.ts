export interface UploadResult {
  key: string;
  url: string;
}

export interface StorageProvider {
  readonly name: string;
  /** Store a file, return the storage key and a URL/path the app can use to fetch it. */
  put(key: string, data: Buffer, contentType: string): Promise<UploadResult>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}
