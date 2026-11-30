import type { Attachment } from "@campuscloud/shared";
import type { BlobStore } from "./blobs.js";
import type { PostgresDemoStore } from "../repositories/postgres-demo.js";
import { AppError, ensure } from "../domain/errors.js";

export class DemoBlobs implements BlobStore {
  constructor(private store: PostgresDemoStore) {}
  async authorizeUpload(a: Attachment) {
    ensure(
      a.size <= 2 * 1024 * 1024,
      400,
      "FILE_TOO_LARGE",
      "Foto preview maksimal 2 MiB.",
    );
    return {
      url: `/v1/tickets/${a.ticketId}/attachments/${a.id}/content`,
      method: "PUT" as const,
    };
  }
  async put(key: string, bytes: Uint8Array) {
    try {
      await this.store
        .sql`SELECT campuscloud_demo_put_blob(${key},decode(${Buffer.from(bytes).toString("base64")},'base64'))`;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes("CC_DEMO_BLOB_LIMIT")
      )
        throw new AppError(
          413,
          "DEMO_BLOB_LIMIT",
          "Kuota foto demo 20 MiB tercapai atau foto melebihi 2 MiB.",
        );
      throw error;
    }
  }
  async get(key: string) {
    const [row] = await this.store
      .sql`SELECT encode(bytes,'base64') AS content FROM campuscloud_demo_blobs WHERE key=${key}`;
    ensure(row, 404, "NOT_FOUND", "Lampiran tidak ditemukan.");
    return Buffer.from(String(row.content), "base64");
  }
  async remove(key: string) {
    await this.store.sql`DELETE FROM campuscloud_demo_blobs WHERE key=${key}`;
  }
}
