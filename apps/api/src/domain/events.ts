import {
  eventSchema,
  type CampusEvent,
  type Registration,
} from "@campuscloud/shared";
import { Domain, type ActorContext } from "./context.js";
import { ensure } from "./errors.js";
import { put } from "../repositories/store.js";
import { z } from "zod";
export class EventService {
  constructor(private d: Domain) {}
  async create(actor: ActorContext, input: unknown) {
    this.d.admin(actor);
    const data = eventSchema.parse(input);
    ensure(
      Date.parse(data.startAt) > this.d.clock() &&
        Date.parse(data.endAt) > Date.parse(data.startAt),
      400,
      "INVALID_TIME",
      "Waktu acara tidak valid.",
    );
    const e: CampusEvent = {
      ...this.d.base("events"),
      ...data,
      count: 0,
      scope1: data.state,
      sort1: data.startAt,
    };
    await this.d.store.transact([
      put(e),
      this.d.audit(actor, "EVENT_CREATE", e.id),
    ]);
    return e;
  }
  async register(actor: ActorContext, id: string, cancel: boolean) {
    const e = await this.d.require<CampusEvent>("events", id);
    ensure(
      e.state === "PUBLISHED" && Date.parse(e.startAt) > this.d.clock(),
      409,
      "EVENT_UNAVAILABLE",
      "Acara tidak menerima perubahan pendaftaran.",
    );
    const key = `${id}:${actor.user.id}`;
    const previous = await this.d.store.get<Registration>("registrations", key);
    if (cancel && previous?.status === "CANCELLED") return previous;
    ensure(
      cancel
        ? previous?.status === "REGISTERED"
        : previous?.status !== "REGISTERED" && e.count < e.capacity,
      409,
      "EVENT_CAPACITY",
      cancel ? "Anda belum terdaftar." : "Sudah terdaftar atau kuota penuh.",
    );
    const next = this.d.update(e, { count: e.count + (cancel ? -1 : 1) });
    const r: Registration = {
      ...(previous
        ? this.d.update(previous, {})
        : this.d.base("registrations", key)),
      eventId: id,
      userId: actor.user.id,
      status: cancel ? "CANCELLED" : "REGISTERED",
      scope1: actor.user.id,
      sort1: e.startAt,
      scope2: id,
      sort2: this.d.now(),
    };
    await this.d.store.transact([
      put(next, e.version),
      put(r, previous?.version ?? "absent"),
      this.d.audit(
        actor,
        cancel ? "EVENT_CANCEL_REGISTRATION" : "EVENT_REGISTER",
        id,
      ),
    ]);
    return r;
  }
  async edit(actor: ActorContext, id: string, input: unknown) {
    this.d.admin(actor);
    const data = z
      .object({ version: z.number().int().positive(), event: eventSchema })
      .strict()
      .parse(input);
    const old = await this.d.require<CampusEvent>("events", id);
    ensure(
      old.version === data.version && Date.parse(old.startAt) > this.d.clock(),
      409,
      "EVENT_CONFLICT",
      "Kegiatan berubah atau sudah dimulai.",
    );
    ensure(
      Date.parse(data.event.startAt) > this.d.clock() &&
        Date.parse(data.event.endAt) > Date.parse(data.event.startAt) &&
        data.event.capacity >= old.count,
      400,
      "EVENT_INVALID",
      "Waktu tidak valid atau kapasitas di bawah peserta terdaftar.",
    );
    ensure(
      old.state !== "CANCELLED",
      409,
      "EVENT_CANCELLED",
      "Kegiatan yang dibatalkan tidak dapat diaktifkan kembali.",
    );
    const next = this.d.update(old, {
      ...data.event,
      scope1: data.event.state,
      sort1: data.event.startAt,
    });
    await this.d.store.transact([
      put(next, old.version),
      this.d.audit(actor, "EVENT_EDIT", id),
    ]);
    return next;
  }
}
