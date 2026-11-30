import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { Entity } from "@campuscloud/shared";
import { AppError } from "../domain/errors.js";
import type { Store, Write, ListQuery, Page } from "./store.js";

export class SqliteStore implements Store {
  private db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL, createdAt TEXT NOT NULL, scope1 TEXT, sort1 TEXT, scope2 TEXT, sort2 TEXT, data TEXT NOT NULL, PRIMARY KEY(kind,id));
      CREATE INDEX IF NOT EXISTS kind_time ON records(kind,createdAt,id);
      CREATE INDEX IF NOT EXISTS scope1_time ON records(kind,scope1,sort1,id);
      CREATE INDEX IF NOT EXISTS scope2_time ON records(kind,scope2,sort2,id);
      PRAGMA user_version=1;`);
  }
  async get<T extends Entity>(
    kind: string,
    id: string,
  ): Promise<T | undefined> {
    const row = this.db
      .prepare("SELECT data FROM records WHERE kind=? AND id=?")
      .get(kind, id);
    return row ? (JSON.parse(String(row.data)) as T) : undefined;
  }
  async list<T extends Entity>(
    kind: string,
    q: ListQuery = {},
  ): Promise<Page<T>> {
    const index = q.index === 2 ? 2 : 1;
    const sort = q.scope ? `sort${index}` : "createdAt";
    const clauses = ["kind=?"];
    const params: (string | number)[] = [kind];
    if (q.scope) {
      clauses.push(`scope${index}=?`);
      params.push(q.scope);
    }
    if (q.from) {
      clauses.push(`${sort}>=?`);
      params.push(q.from);
    }
    if (q.to) {
      clauses.push(`${sort}<=?`);
      params.push(q.to);
    }
    if (q.after) {
      clauses.push(`(${sort} || '#' || id)<?`);
      params.push(q.after);
    }
    const limit = Math.min(Math.max(q.limit ?? 100, 1), 100);
    params.push(limit + 1);
    const rows = this.db
      .prepare(
        `SELECT data FROM records WHERE ${clauses.join(" AND ")} ORDER BY ${sort} DESC,id DESC LIMIT ?`,
      )
      .all(...params);
    const more = rows.length > limit;
    const items = rows
      .slice(0, limit)
      .map((r) => JSON.parse(String(r.data)) as T);
    const last = items.at(-1);
    return {
      items,
      ...(more && last
        ? {
            cursor: `${q.scope ? (index === 2 ? last.sort2 : last.sort1) : last.createdAt}#${last.id}`,
          }
        : {}),
    };
  }
  async transact(writes: Write[]) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const w of writes) {
        const kind = w.op === "put" ? w.item.kind : w.kind;
        const id = w.op === "put" ? w.item.id : w.id;
        const row = this.db
          .prepare("SELECT version,data FROM records WHERE kind=? AND id=?")
          .get(kind, id);
        if (
          w.expected === "absent" ? !!row : !row || row.version !== w.expected
        )
          throw new AppError(
            409,
            "CONFLICT",
            "Data berubah atau slot telah digunakan. Muat ulang dan coba lagi.",
          );
        if (w.op === "delete") {
          if (
            w.bookingId &&
            JSON.parse(String(row?.data)).bookingId !== w.bookingId
          )
            throw new AppError(409, "CONFLICT", "Kunci reservasi tidak cocok.");
          this.db
            .prepare("DELETE FROM records WHERE kind=? AND id=?")
            .run(kind, id);
        } else {
          const x = w.item;
          this.db
            .prepare(
              "INSERT INTO records VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(kind,id) DO UPDATE SET version=excluded.version,scope1=excluded.scope1,sort1=excluded.sort1,scope2=excluded.scope2,sort2=excluded.sort2,data=excluded.data",
            )
            .run(
              x.kind,
              x.id,
              x.version,
              x.createdAt,
              x.scope1 ?? null,
              x.sort1 ?? x.createdAt,
              x.scope2 ?? null,
              x.sort2 ?? x.createdAt,
              JSON.stringify(x),
            );
        }
      }
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  close() {
    this.db.close();
  }
}
