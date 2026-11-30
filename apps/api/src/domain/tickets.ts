import sharp from "sharp";
import {
  attachmentSchema,
  ticketSchema,
  type Attachment,
  type Ticket,
  type TicketHistory,
  type Room,
} from "@campuscloud/shared";
import { z } from "zod";
import { Domain, type ActorContext } from "./context.js";
import { ensure, AppError } from "./errors.js";
import { put } from "../repositories/store.js";
import type { BlobStore } from "../adapters/blobs.js";
export class TicketService {
  constructor(
    private d: Domain,
    public blobs: BlobStore,
    private stage = "local",
  ) {}
  async owned(actor: ActorContext, id: string) {
    const t = await this.d.require<Ticket>("tickets", id);
    this.d.owner(actor, t.reporterId);
    return t;
  }
  history(actor: ActorContext, ticket: Ticket, from: string, reason: string) {
    const h: TicketHistory = {
      ...this.d.base("ticketHistory"),
      ticketId: ticket.id,
      actorId: actor.user.id,
      from,
      to: ticket.status,
      reason,
      scope1: ticket.id,
      sort1: this.d.now(),
    };
    return put(h);
  }
  async create(actor: ActorContext, input: unknown) {
    const data = ticketSchema.parse(input);
    await this.d.require<Room>("rooms", data.roomId);
    const t: Ticket = {
      ...this.d.base("tickets"),
      ...data,
      reporterId: actor.user.id,
      reporterName: actor.user.displayName,
      status: "OPEN",
      scope1: actor.user.id,
      sort1: this.d.now(),
      scope2: "OPEN",
      sort2: this.d.now(),
    };
    await this.d.store.transact([
      put(t),
      this.history(actor, t, "", "Laporan dibuat"),
      this.d.audit(actor, "TICKET_CREATE", t.id),
    ]);
    return t;
  }
  async status(actor: ActorContext, id: string, input: unknown) {
    this.d.admin(actor);
    const data = z
      .object({
        version: z.number().int().positive(),
        status: z.enum(["IN_PROGRESS", "RESOLVED", "CLOSED", "OPEN"]),
        reason: z.string().trim().min(5).max(500),
        assignedTo: z.string().max(100).optional(),
      })
      .strict()
      .parse(input);
    const t = await this.d.require<Ticket>("tickets", id);
    const legal: Record<Ticket["status"], Ticket["status"][]> = {
      OPEN: ["IN_PROGRESS"],
      IN_PROGRESS: ["RESOLVED"],
      RESOLVED: ["CLOSED", "OPEN"],
      CLOSED: ["OPEN"],
    };
    ensure(
      t.version === data.version && legal[t.status].includes(data.status),
      409,
      "INVALID_TRANSITION",
      "Status laporan berubah atau transisi tidak diizinkan.",
    );
    const next = this.d.update(t, {
      status: data.status,
      scope2: data.status,
      ...(data.assignedTo ? { assignedTo: data.assignedTo } : {}),
    });
    await this.d.store.transact([
      put(next, t.version),
      this.history(actor, next, t.status, data.reason),
      this.d.audit(actor, "TICKET_STATUS", id, data.reason),
      ...this.d.notify(
        t.reporterId,
        "Status laporan diperbarui",
        t.title,
        `/app/facilities/${t.id}`,
      ),
    ]);
    return next;
  }
  async presign(actor: ActorContext, ticketId: string, input: unknown) {
    await this.owned(actor, ticketId);
    const data = attachmentSchema.parse(input);
    const existing = await this.d.store.list<Attachment>("attachments", {
      scope: ticketId,
      limit: 6,
    });
    ensure(
      existing.items.length < 5,
      409,
      "ATTACHMENT_LIMIT",
      "Maksimal 5 lampiran per laporan.",
    );
    const base = this.d.base("attachments");
    const a: Attachment = {
      ...base,
      ...data,
      ticketId,
      ownerId: actor.user.id,
      key: `pending/${this.stage}/usk/${ticketId}/${base.id}`,
      status: "PENDING",
      expiresAt: new Date(this.d.clock() + 300000).toISOString(),
      scope1: ticketId,
      sort1: this.d.now(),
    };
    await this.d.store.transact([put(a)]);
    return { attachment: a, upload: await this.blobs.authorizeUpload(a) };
  }
  async attachment(actor: ActorContext, ticketId: string, id: string) {
    await this.owned(actor, ticketId);
    const a = await this.d.require<Attachment>("attachments", id);
    ensure(
      a.ticketId === ticketId,
      404,
      "NOT_FOUND",
      "Lampiran tidak ditemukan.",
    );
    return a;
  }
  async upload(
    actor: ActorContext,
    ticketId: string,
    id: string,
    bytes: Uint8Array,
    mime: string,
  ) {
    const a = await this.attachment(actor, ticketId, id);
    ensure(
      a.status === "PENDING" &&
        Date.parse(a.expiresAt) > this.d.clock() &&
        bytes.length === a.size &&
        mime === a.mime,
      400,
      "INVALID_UPLOAD",
      "Ukuran, tipe, atau masa berlaku unggahan tidak cocok.",
    );
    ensure(
      this.blobs.put,
      404,
      "NOT_FOUND",
      "Rute unggahan lokal tidak tersedia.",
    );
    await this.validateImage(bytes, a);
    await this.blobs.put(a.key, bytes);
    return { uploaded: true };
  }
  async validateImage(bytes: Uint8Array, a: Attachment) {
    ensure(
      bytes.length === a.size && bytes.length <= 5 * 1024 * 1024,
      400,
      "INVALID_FILE",
      "Ukuran lampiran tidak valid.",
    );
    try {
      const decoder = sharp(bytes, {
        limitInputPixels: 20000000,
        animated: false,
        failOn: "warning",
      });
      const metadata = await decoder.metadata();
      ensure(
        metadata.format === (a.mime === "image/png" ? "png" : "jpeg"),
        400,
        "INVALID_FILE",
        "Isi lampiran bukan JPG/PNG yang dinyatakan.",
      );
      await decoder.stats();
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw new AppError(
        400,
        "INVALID_FILE",
        "Gambar rusak atau format tidak diizinkan.",
      );
    }
  }
  async complete(actor: ActorContext, ticketId: string, id: string) {
    const a = await this.attachment(actor, ticketId, id);
    if (a.status === "READY") return a;
    ensure(
      Date.parse(a.expiresAt) > this.d.clock(),
      400,
      "UPLOAD_EXPIRED",
      "Izin unggahan telah kedaluwarsa.",
    );
    let sealedKey = a.key;
    try {
      const bytes = await this.blobs.get(a.key);
      await this.validateImage(bytes, a);
      if (this.blobs.seal)
        sealedKey = await this.blobs.seal(a.key, bytes, a.mime);
    } catch (e) {
      await this.blobs.remove(a.key);
      if (e instanceof AppError) throw e;
      throw new AppError(
        400,
        "UPLOAD_MISSING",
        "Unggah gambar sebelum menyelesaikan lampiran.",
      );
    }
    const next = this.d.update(a, { status: "READY", key: sealedKey });
    await this.d.store.transact([
      put(next, a.version),
      this.d.audit(actor, "ATTACHMENT_COMPLETE", a.id),
    ]);
    return next;
  }
  async download(actor: ActorContext, ticketId: string, id: string) {
    const a = await this.attachment(actor, ticketId, id);
    ensure(a.status === "READY", 404, "NOT_FOUND", "Lampiran belum tersedia.");
    return { attachment: a, bytes: await this.blobs.get(a.key) };
  }
}
