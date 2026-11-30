import { randomUUID } from "node:crypto";
import type {
  Audit,
  Entity,
  Notification,
  Outbox,
  User,
} from "@campuscloud/shared";
import { ensure } from "./errors.js";
import type { Store, Write } from "../repositories/store.js";
import { put } from "../repositories/store.js";
export interface ActorContext {
  user: User;
  requestId: string;
}
export class Domain {
  constructor(
    public store: Store,
    public clock: () => number = Date.now,
  ) {}
  now() {
    return new Date(this.clock()).toISOString();
  }
  base<K extends string>(
    kind: K,
    id: string = randomUUID(),
  ): Entity & { kind: K } {
    return {
      kind,
      id,
      version: 1,
      createdAt: this.now(),
      updatedAt: this.now(),
    };
  }
  update<T extends Entity>(
    item: T,
    fields: Partial<Omit<T, "id" | "kind" | "version" | "createdAt">>,
  ): T {
    return {
      ...item,
      ...fields,
      version: item.version + 1,
      updatedAt: this.now(),
    };
  }
  async require<T extends Entity>(kind: string, id: string) {
    const item = await this.store.get<T>(kind, id);
    ensure(item, 404, "NOT_FOUND", "Data tidak ditemukan.");
    return item;
  }
  admin(actor: ActorContext) {
    ensure(
      actor.user.role === "Admin",
      403,
      "FORBIDDEN",
      "Akses administrator diperlukan.",
    );
  }
  owner(actor: ActorContext, userId: string) {
    ensure(
      actor.user.role === "Admin" || actor.user.id === userId,
      404,
      "NOT_FOUND",
      "Data tidak ditemukan.",
    );
  }
  audit(
    actor: ActorContext,
    action: string,
    targetId: string,
    reason?: string,
  ): Write {
    const event: Audit = {
      ...this.base("audit"),
      actorId: actor.user.id,
      action,
      targetId,
      requestId: actor.requestId,
      ...(reason ? { reason } : {}),
    };
    return put(event);
  }
  notify(
    userId: string,
    title: string,
    summary: string,
    target: string,
  ): Write[] {
    const n: Notification = {
      ...this.base("notifications"),
      userId,
      title,
      summary,
      target,
      scope1: userId,
      sort1: this.now(),
    };
    const o: Outbox = {
      ...this.base("outbox"),
      summary:
        "CampusCloud: pembaruan layanan kampus tersedia. Buka aplikasi dengan akun berizin untuk detail.",
      status: "PENDING",
      attempts: 0,
      nextAttemptAt: this.now(),
      scope1: "PENDING",
      sort1: this.now(),
    };
    return [put(n), put(o)];
  }
}
