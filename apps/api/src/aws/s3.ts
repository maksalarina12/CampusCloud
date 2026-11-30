import {
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Attachment } from "@campuscloud/shared";
import type { BlobStore } from "../adapters/blobs.js";
import { ensure } from "../domain/errors.js";
export class S3Blobs implements BlobStore {
  constructor(
    private bucket: string,
    private client = new S3Client({ maxAttempts: 3 }),
  ) {}
  async authorizeUpload(a: Attachment) {
    const p = await createPresignedPost(this.client, {
      Bucket: this.bucket,
      Key: a.key,
      Expires: 300,
      Conditions: [
        ["content-length-range", a.size, a.size],
        ["eq", "$Content-Type", a.mime],
        ["eq", "$x-amz-server-side-encryption", "AES256"],
      ],
      Fields: {
        "Content-Type": a.mime,
        "x-amz-server-side-encryption": "AES256",
      },
    });
    return { url: p.url, fields: p.fields, method: "POST" as const };
  }
  async get(key: string) {
    const metadata = await this.client.send(
      new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    ensure(
      metadata.ContentLength &&
        metadata.ContentLength <= 5 * 1024 * 1024 &&
        ["image/png", "image/jpeg"].includes(metadata.ContentType ?? ""),
      400,
      "INVALID_FILE",
      "Metadata lampiran tidak valid.",
    );
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ...(metadata.ETag ? { IfMatch: metadata.ETag } : {}),
      }),
    );
    ensure(response.Body, 400, "UPLOAD_MISSING", "Lampiran belum diunggah.");
    return response.Body.transformToByteArray();
  }
  async seal(key: string, bytes: Uint8Array, mime: string) {
    const finalKey = `ready/${key.replace(/^pending\//, "")}/${createHash("sha256").update(bytes).digest("hex")}`;
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: finalKey,
          Body: bytes,
          ContentType: mime,
          ServerSideEncryption: "AES256",
          IfNoneMatch: "*",
        }),
      );
    } catch (e) {
      if (!(e instanceof Error) || e.name !== "PreconditionFailed") throw e;
    }
    return finalKey;
  }
  async authorizeDownload(a: Attachment) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: a.key,
        ResponseContentType: a.mime,
        ResponseContentDisposition: `attachment; filename="campuscloud-${a.id}.${a.mime === "image/png" ? "png" : "jpg"}"`,
      }),
      { expiresIn: 60 },
    );
  }
  async remove(key: string) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }
}
