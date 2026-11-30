import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import type { Attachment } from "@campuscloud/shared";
import { ensure } from "../domain/errors.js";
export interface BlobStore {
  authorizeUpload(a: Attachment): Promise<{
    url: string;
    fields?: Record<string, string>;
    method: "PUT" | "POST";
  }>;
  get(key: string): Promise<Uint8Array>;
  put?(key: string, bytes: Uint8Array): Promise<void>;
  seal?(key: string, bytes: Uint8Array, mime: string): Promise<string>;
  authorizeDownload?(a: Attachment): Promise<string>;
  remove(key: string): Promise<void>;
}
export class LocalBlobs implements BlobStore {
  constructor(private root: string) {}
  private path(key: string) {
    ensure(
      /^[a-zA-Z0-9/_-]+$/.test(key) && !key.includes(".."),
      400,
      "INVALID_KEY",
      "Kunci lampiran tidak valid.",
    );
    const p = resolve(this.root, key);
    ensure(
      p.startsWith(resolve(this.root) + "/"),
      400,
      "INVALID_KEY",
      "Kunci lampiran tidak valid.",
    );
    return p;
  }
  async authorizeUpload(a: Attachment) {
    return {
      url: `/v1/tickets/${a.ticketId}/attachments/${a.id}/content`,
      method: "PUT" as const,
    };
  }
  async get(key: string) {
    return readFile(this.path(key));
  }
  async put(key: string, bytes: Uint8Array) {
    const p = this.path(key);
    await mkdir(resolve(p, ".."), { recursive: true, mode: 0o700 });
    await writeFile(p, bytes, { mode: 0o600 });
  }
  async remove(key: string) {
    await unlink(this.path(key)).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== "ENOENT") throw e;
    });
  }
}
