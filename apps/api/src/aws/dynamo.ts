import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  type TransactWriteCommandInput,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "node:crypto";
import type { Entity } from "@campuscloud/shared";
import type { Store, Write, ListQuery, Page } from "../repositories/store.js";
import { AppError, ensure } from "../domain/errors.js";

export class DynamoStore implements Store {
  constructor(
    private tableName: string,
    private client = DynamoDBDocumentClient.from(
      new DynamoDBClient({ maxAttempts: 3 }),
      { marshallOptions: { removeUndefinedValues: true } },
    ),
  ) {}
  async get<T extends Entity>(
    kind: string,
    id: string,
  ): Promise<T | undefined> {
    const response = await this.client.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { pk: `${kind}#${id}`, sk: "META" },
        ConsistentRead: true,
      }),
    );
    return response.Item?.payload as T | undefined;
  }
  async list<T extends Entity>(
    kind: string,
    q: ListQuery = {},
  ): Promise<Page<T>> {
    const index = q.scope
      ? q.index === 2
        ? "Scope2Index"
        : "Scope1Index"
      : "KindIndex";
    const prefix = q.scope ? (q.index === 2 ? "scope2" : "scope1") : "kind";
    const values: Record<string, string> = {
      ":pk": q.scope ? `${kind}#${q.scope}` : kind,
    };
    let expr = "#pk = :pk";
    if (q.from && q.to) {
      expr += " AND #sk BETWEEN :from AND :to";
      values[":from"] = `${q.from}#`;
      values[":to"] = `${q.to}#\uffff`;
    } else if (q.from) {
      expr += " AND #sk >= :from";
      values[":from"] = `${q.from}#`;
    } else if (q.to) {
      expr += " AND #sk <= :to";
      values[":to"] = `${q.to}#\uffff`;
    }
    let cursor: Record<string, string> | undefined;
    if (q.after) {
      try {
        cursor = JSON.parse(Buffer.from(q.after, "base64url").toString());
      } catch {
        throw new AppError(400, "INVALID_CURSOR", "Cursor tidak valid.");
      }
    }
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: index,
        KeyConditionExpression: expr,
        ExpressionAttributeNames: {
          "#pk": `${prefix}Pk`,
          ...(q.from || q.to ? { "#sk": `${prefix}Sk` } : {}),
        },
        ExpressionAttributeValues: values,
        Limit: Math.min(Math.max(q.limit ?? 100, 1), 100),
        ScanIndexForward: false,
        ...(cursor ? { ExclusiveStartKey: cursor } : {}),
      }),
    );
    return {
      items: (response.Items ?? []).map((i) => i.payload as T),
      ...(response.LastEvaluatedKey
        ? {
            cursor: Buffer.from(
              JSON.stringify(response.LastEvaluatedKey),
            ).toString("base64url"),
          }
        : {}),
    };
  }
  async transact(writes: Write[], requestKey?: string) {
    ensure(
      writes.length > 0 && writes.length <= 90,
      500,
      "TRANSACTION_SIZE",
      "Batas transaksi terlampaui.",
    );
    const TransactItems: NonNullable<
      TransactWriteCommandInput["TransactItems"]
    > = writes.map((w) => {
      if (w.op === "delete")
        return {
          Delete: {
            TableName: this.tableName,
            Key: { pk: `${w.kind}#${w.id}`, sk: "META" },
            ConditionExpression: `#v = :v${w.bookingId ? " AND #b = :b" : ""}`,
            ExpressionAttributeNames: {
              "#v": "version",
              ...(w.bookingId ? { "#b": "bookingId" } : {}),
            },
            ExpressionAttributeValues: {
              ":v": w.expected,
              ...(w.bookingId ? { ":b": w.bookingId } : {}),
            },
          },
        };
      const x = w.item;
      const lockBooking =
        "bookingId" in x && typeof x.bookingId === "string"
          ? x.bookingId
          : undefined;
      return {
        Put: {
          TableName: this.tableName,
          Item: {
            pk: `${x.kind}#${x.id}`,
            sk: "META",
            version: x.version,
            ...(lockBooking ? { bookingId: lockBooking } : {}),
            kindPk: x.kind,
            kindSk: `${x.createdAt}#${x.id}`,
            ...(x.scope1
              ? {
                  scope1Pk: `${x.kind}#${x.scope1}`,
                  scope1Sk: `${x.sort1 ?? x.createdAt}#${x.id}`,
                }
              : {}),
            ...(x.scope2
              ? {
                  scope2Pk: `${x.kind}#${x.scope2}`,
                  scope2Sk: `${x.sort2 ?? x.createdAt}#${x.id}`,
                }
              : {}),
            ...(x.ttl ? { ttl: x.ttl } : {}),
            payload: x,
          },
          ConditionExpression:
            w.expected === "absent" ? "attribute_not_exists(pk)" : "#v = :v",
          ...(w.expected !== "absent"
            ? {
                ExpressionAttributeNames: { "#v": "version" },
                ExpressionAttributeValues: { ":v": w.expected },
              }
            : {}),
        },
      };
    });
    try {
      await this.client.send(
        new TransactWriteCommand({
          TransactItems,
          ClientRequestToken: requestKey ?? randomUUID(),
        }),
      );
    } catch (e) {
      if (
        e instanceof Error &&
        [
          "TransactionCanceledException",
          "ConditionalCheckFailedException",
          "TransactionConflictException",
        ].includes(e.name)
      )
        throw new AppError(
          409,
          "CONFLICT",
          "Data berubah atau slot sudah digunakan. Muat ulang dan coba lagi.",
        );
      throw e;
    }
  }
}
