import { describe, expect, it, vi } from "vitest";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { generateKeyPair, SignJWT } from "jose";
import { awsConfig } from "../src/aws/config.js";
import { DynamoStore } from "../src/aws/dynamo.js";
import { cognitoIdentity } from "../src/aws/cognito.js";
import { put } from "../src/repositories/store.js";
import { fixture } from "./helpers.js";
import {
  S3Client,
  HeadObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { S3Blobs } from "../src/aws/s3.js";
import type { Attachment } from "@campuscloud/shared";
const base = {
  kind: "locks",
  id: "room:slot",
  version: 1,
  createdAt: "2026-11-30T00:00:00.000Z",
  updatedAt: "2026-11-30T00:00:00.000Z",
};
function client() {
  const sdk = DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region: "ap-southeast-1",
      credentials: { accessKeyId: "synthetic", secretAccessKey: "synthetic" },
    }),
  );
  return {
    sdk,
    send: vi
      .spyOn(sdk, "send")
      .mockImplementation(async () => ({ $metadata: {} })),
  };
}
describe("AWS adapter contracts — SDK mocked, not deployed tests", () => {
  it("AUTH-05 missing essential config fails closed", () => {
    expect(() => awsConfig({ CAMPUSCLOUD_MODE: "aws" })).toThrow(
      "No local fallback",
    );
    expect(() => awsConfig({ CAMPUSCLOUD_MODE: "local" })).toThrow();
  });
  it("Dynamo transaction creates conditional locks and compare-version update", async () => {
    const c = client(),
      store = new DynamoStore("test-campuscloud", c.sdk);
    await store.transact([
      put({ ...base, kind: "bookings", version: 2 }, 1),
      put(base),
    ]);
    const cmd = c.send.mock.calls[0][0];
    expect(cmd).toBeInstanceOf(TransactWriteCommand);
    if (!(cmd instanceof TransactWriteCommand))
      throw new Error("wrong command");
    expect(cmd.input.TransactItems?.[0].Put?.ConditionExpression).toBe(
      "#v = :v",
    );
    expect(cmd.input.TransactItems?.[1].Put?.ConditionExpression).toBe(
      "attribute_not_exists(pk)",
    );
    expect(cmd.input.ClientRequestToken).toBeTruthy();
  });
  it("Dynamo cancellation checks lock bookingId and version", async () => {
    const c = client();
    await new DynamoStore("test", c.sdk).transact([
      {
        op: "delete",
        kind: "locks",
        id: "r:s",
        expected: 1,
        bookingId: "booking-one",
      },
    ]);
    const cmd = c.send.mock.calls[0][0];
    if (!(cmd instanceof TransactWriteCommand))
      throw new Error("wrong command");
    expect(cmd.input.TransactItems?.[0].Delete).toMatchObject({
      ConditionExpression: "#v = :v AND #b = :b",
      ExpressionAttributeValues: { ":v": 1, ":b": "booking-one" },
    });
  });
  it("Dynamo conditional rejection maps to controlled 409", async () => {
    const c = client();
    c.send.mockRejectedValue(
      Object.assign(new Error("mock conditional rejection"), {
        name: "TransactionCanceledException",
      }),
    );
    await expect(
      new DynamoStore("test", c.sdk).transact([put(base)]),
    ).rejects.toMatchObject({ status: 409 });
  });
  it("Dynamo strongly consistent point read and indexed bounded query; no scan", async () => {
    const c = client(),
      store = new DynamoStore("test", c.sdk);
    await store.get("bookings", "b");
    await store.list("bookings", {
      scope: "r",
      from: "2026-12-01",
      to: "2026-12-02",
      limit: 10,
    });
    const get = c.send.mock.calls[0][0],
      query = c.send.mock.calls[1][0];
    expect(get).toBeInstanceOf(GetCommand);
    if (get instanceof GetCommand) expect(get.input.ConsistentRead).toBe(true);
    expect(query).toBeInstanceOf(QueryCommand);
    if (query instanceof QueryCommand)
      expect(query.input).toMatchObject({
        IndexName: "Scope1Index",
        Limit: 10,
        KeyConditionExpression: "#pk = :pk AND #sk BETWEEN :from AND :to",
      });
  });
  it("Cognito verifies signature, access token type, client, scope and group against provisioned profile", async () => {
    const f = await fixture();
    try {
      const keys = await generateKeyPair("RS256");
      const issuer =
        "https://cognito-idp.ap-southeast-1.amazonaws.com/ap-southeast-1_test";
      const verify = cognitoIdentity(
        f.store,
        "ap-southeast-1",
        "ap-southeast-1_test",
        "test-client",
        async () => keys.publicKey,
      );
      const token = (overrides: Record<string, unknown> = {}) =>
        new SignJWT({
          token_use: "access",
          client_id: "test-client",
          scope: "openid campuscloud/api",
          "cognito:groups": ["Student"],
          ...overrides,
        })
          .setProtectedHeader({ alg: "RS256" })
          .setSubject("student-ayu")
          .setIssuer(issuer)
          .setExpirationTime("1h")
          .sign(keys.privateKey);
      expect((await verify(await token())).role).toBe("Student");
      await expect(
        verify(await token({ token_use: "id" })),
      ).rejects.toMatchObject({ status: 401 });
      await expect(
        verify(await token({ client_id: "foreign" })),
      ).rejects.toMatchObject({ status: 401 });
      await expect(
        verify(await token({ "cognito:groups": ["Admin"] })),
      ).rejects.toMatchObject({ status: 403 });
      await expect(
        verify(await token({ scope: "openid" })),
      ).rejects.toMatchObject({ status: 401 });
    } finally {
      f.close();
    }
  });
  it("S3 policy binds exact key/type/size; sealed object differs from replayable upload key; download expires", async () => {
    const sdk = new S3Client({
      region: "ap-southeast-1",
      credentials: { accessKeyId: "synthetic", secretAccessKey: "synthetic" },
    });
    const send = vi
      .spyOn(sdk, "send")
      .mockImplementation(async () => ({ $metadata: {} }));
    const blobs = new S3Blobs("synthetic-private-bucket", sdk);
    const a: Attachment = {
      ...base,
      kind: "attachments",
      id: "00000000-0000-4000-8000-000000000001",
      ticketId: "ticket",
      ownerId: "student",
      key: "pending/demo/usk/ticket/image",
      mime: "image/png",
      size: 20,
      status: "PENDING",
      expiresAt: "2026-12-01T00:00:00.000Z",
    };
    const p = await blobs.authorizeUpload(a);
    const policy = JSON.parse(
      Buffer.from(p.fields.Policy, "base64").toString(),
    );
    expect(policy.conditions).toContainEqual(["content-length-range", 20, 20]);
    expect(policy.conditions).toContainEqual([
      "eq",
      "$Content-Type",
      "image/png",
    ]);
    expect(p.fields.key).toBe(a.key);
    const key = await blobs.seal(a.key, new Uint8Array([1, 2, 3]), a.mime);
    expect(key).toMatch(/^ready\/demo\/usk\/ticket\/image\/[a-f0-9]{64}$/);
    const cmd = send.mock.calls[0][0];
    expect(cmd).toBeInstanceOf(PutObjectCommand);
    if (cmd instanceof PutObjectCommand)
      expect(cmd.input.IfNoneMatch).toBe("*");
    const url = new URL(
      await blobs.authorizeDownload({ ...a, key, status: "READY" }),
    );
    expect(url.searchParams.get("X-Amz-Expires")).toBe("60");
    expect(url.searchParams.get("response-content-disposition")).toContain(
      "attachment;",
    );
  });
  it("S3 validates metadata before downloading and uses ETag to bind the inspected object", async () => {
    const sdk = new S3Client({
      region: "ap-southeast-1",
      credentials: { accessKeyId: "synthetic", secretAccessKey: "synthetic" },
    });
    const send = vi
      .spyOn(sdk, "send")
      .mockImplementation(async () => ({
        $metadata: {},
        ContentLength: 3,
        ContentType: "image/png",
        ETag: "same-version",
        Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) },
      }));
    expect(await new S3Blobs("test", sdk).get("pending/demo/image")).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    expect(send.mock.calls[0][0]).toBeInstanceOf(HeadObjectCommand);
    const get = send.mock.calls[1][0];
    if (!(get instanceof GetObjectCommand)) throw new Error("wrong command");
    expect(get.input.IfMatch).toBe("same-version");
    send.mockImplementation(async () => ({
      $metadata: {},
      ContentLength: 6 * 1024 * 1024,
      ContentType: "image/png",
    }));
    await expect(
      new S3Blobs("test", sdk).get("pending/demo/image"),
    ).rejects.toMatchObject({ status: 400 });
  });
});
