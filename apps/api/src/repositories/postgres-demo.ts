import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { Entity } from "@campuscloud/shared";
import type { Store, ListQuery, Page, Write } from "./store.js";
import { AppError } from "../domain/errors.js";

// Dedicated, bounded PostgreSQL store for the public demonstration. The HTTP
// driver keeps no process-local database or long-lived connection on Vercel.
export class PostgresDemoStore implements Store {
  readonly sql: NeonQueryFunction<false, false>;
  constructor(url: string) {
    this.sql = neon(url);
  }
  async initialize() {
    const [existing] = await this
      .sql`SELECT to_regclass('public.campuscloud_demo_records') AS name`;
    if (existing.name) return;
    await this.sql.transaction([
      this.sql`CREATE TABLE IF NOT EXISTS campuscloud_demo_records (
        kind text NOT NULL, id text NOT NULL, data jsonb NOT NULL,
        PRIMARY KEY(kind,id))`,
      this
        .sql`CREATE TABLE IF NOT EXISTS campuscloud_demo_settings (key text PRIMARY KEY, value text NOT NULL)`,
      this
        .sql`CREATE TABLE IF NOT EXISTS campuscloud_demo_blobs (key text PRIMARY KEY, bytes bytea NOT NULL)`,
      this
        .sql`CREATE INDEX IF NOT EXISTS campuscloud_demo_scope1 ON campuscloud_demo_records(kind,(data->>'scope1'))`,
      this
        .sql`CREATE INDEX IF NOT EXISTS campuscloud_demo_scope2 ON campuscloud_demo_records(kind,(data->>'scope2'))`,
      this.sql
        .query(`CREATE OR REPLACE FUNCTION campuscloud_demo_apply(writes jsonb) RETURNS void
        LANGUAGE plpgsql AS $$
        DECLARE w jsonb; affected integer; item_count integer;
        BEGIN
          PERFORM pg_advisory_xact_lock(428571);
          SELECT count(*) INTO item_count FROM campuscloud_demo_records;
          IF item_count + jsonb_array_length(writes) > 20000 THEN
            RAISE EXCEPTION 'CC_DEMO_LIMIT' USING ERRCODE='P0001';
          END IF;
          FOR w IN SELECT value FROM jsonb_array_elements(writes) LOOP
            IF w->>'op' = 'put' THEN
              IF w->>'expected' = 'absent' THEN
                INSERT INTO campuscloud_demo_records(kind,id,data)
                  VALUES(w->'item'->>'kind',w->'item'->>'id',w->'item');
              ELSE
                UPDATE campuscloud_demo_records SET data=w->'item'
                  WHERE kind=w->'item'->>'kind' AND id=w->'item'->>'id'
                    AND (data->>'version')::integer=(w->>'expected')::integer;
                GET DIAGNOSTICS affected = ROW_COUNT;
                IF affected <> 1 THEN RAISE EXCEPTION 'CC_DEMO_CONFLICT' USING ERRCODE='P0001'; END IF;
              END IF;
            ELSIF w->>'op' = 'delete' THEN
              DELETE FROM campuscloud_demo_records WHERE kind=w->>'kind' AND id=w->>'id'
                AND (data->>'version')::integer=(w->>'expected')::integer
                AND (w->>'bookingId' IS NULL OR data->>'bookingId'=w->>'bookingId');
              GET DIAGNOSTICS affected = ROW_COUNT;
              IF affected <> 1 THEN RAISE EXCEPTION 'CC_DEMO_CONFLICT' USING ERRCODE='P0001'; END IF;
            ELSE RAISE EXCEPTION 'CC_DEMO_INVALID_WRITE';
            END IF;
          END LOOP;
        END $$`),
      this.sql
        .query(`CREATE OR REPLACE FUNCTION campuscloud_demo_put_blob(blob_key text, content bytea) RETURNS void
        LANGUAGE plpgsql AS $$
        BEGIN
          PERFORM pg_advisory_xact_lock(428572);
          IF octet_length(content) > 2097152 OR
            (SELECT COALESCE(sum(octet_length(bytes)),0) FROM campuscloud_demo_blobs WHERE key<>blob_key)
              + octet_length(content) > 20971520 THEN
            RAISE EXCEPTION 'CC_DEMO_BLOB_LIMIT' USING ERRCODE='P0001';
          END IF;
          INSERT INTO campuscloud_demo_blobs(key,bytes) VALUES(blob_key,content)
            ON CONFLICT(key) DO UPDATE SET bytes=excluded.bytes;
        END $$`),
    ]);
  }
  async get<T extends Entity>(
    kind: string,
    id: string,
  ): Promise<T | undefined> {
    const [row] = await this
      .sql`SELECT data FROM campuscloud_demo_records WHERE kind=${kind} AND id=${id}`;
    return row?.data as T | undefined;
  }
  async list<T extends Entity>(
    kind: string,
    q: ListQuery = {},
  ): Promise<Page<T>> {
    const scope = q.scope ?? null;
    const scopeKey = q.index === 2 ? "scope2" : "scope1";
    const sortKey = scope ? (q.index === 2 ? "sort2" : "sort1") : "createdAt";
    const limit = Math.min(Math.max(q.limit ?? 100, 1), 100);
    const rows = await this.sql`SELECT data FROM (
      SELECT data, COALESCE(data->>${sortKey},data->>'createdAt') AS sort FROM campuscloud_demo_records
      WHERE kind=${kind} AND (${scope}::text IS NULL OR data->>${scopeKey}=${scope})
    ) r WHERE (${q.from ?? null}::text IS NULL OR sort>=${q.from ?? null})
      AND (${q.to ?? null}::text IS NULL OR sort<=${q.to ?? null})
      AND (${q.after ?? null}::text IS NULL OR (sort || '#' || (data->>'id'))<${q.after ?? null})
      ORDER BY sort DESC, (data->>'id') DESC LIMIT ${limit + 1}`;
    const items = rows.slice(0, limit).map((row) => row.data as T);
    const last = items.at(-1);
    const sort =
      last &&
      (sortKey === "createdAt"
        ? last.createdAt
        : q.index === 2
          ? last.sort2
          : last.sort1);
    return {
      items,
      ...(rows.length > limit && last
        ? { cursor: `${sort ?? last.createdAt}#${last.id}` }
        : {}),
    };
  }
  async transact(writes: Write[]) {
    if (!writes.length) return;
    try {
      await this
        .sql`SELECT campuscloud_demo_apply(${JSON.stringify(writes)}::jsonb)`;
    } catch (error) {
      if (error instanceof Error && "code" in error) {
        if (
          error.code === "23505" ||
          (error.code === "P0001" && error.message.includes("CONFLICT"))
        )
          throw new AppError(
            409,
            "CONFLICT",
            "Data berubah atau slot telah digunakan. Muat ulang dan coba lagi.",
          );
        if (error.code === "P0001" && error.message.includes("LIMIT"))
          throw new AppError(
            503,
            "DEMO_LIMIT",
            "Batas penyimpanan demo tercapai. Hubungi pemilik preview.",
          );
      }
      throw error;
    }
  }
  async setting(key: string, initial: string) {
    await this
      .sql`INSERT INTO campuscloud_demo_settings(key,value) VALUES(${key},${initial}) ON CONFLICT DO NOTHING`;
    const [row] = await this
      .sql`SELECT value FROM campuscloud_demo_settings WHERE key=${key}`;
    return String(row.value);
  }
}
