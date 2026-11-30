import { createHash } from "node:crypto";
import {
  bookingSchema,
  bookingSlots,
  versionSchema,
  type Booking,
  type Entity,
  type Lock,
  type Room,
} from "@campuscloud/shared";
import { Domain, type ActorContext } from "./context.js";
import { ensure } from "./errors.js";
import { put, type Write } from "../repositories/store.js";

interface Idempotency extends Entity {
  bookingId: string;
  fingerprint: string;
}
export class BookingService {
  constructor(private d: Domain) {}
  async request(actor: ActorContext, input: unknown, key: string) {
    const data = bookingSchema.parse(input);
    ensure(
      /^[a-zA-Z0-9_-]{8,100}$/.test(key),
      400,
      "IDEMPOTENCY_REQUIRED",
      "Idempotency-Key (8–100 karakter) diperlukan.",
    );
    const opId = `${actor.user.id}:${key}`;
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(data))
      .digest("hex");
    const prior = await this.d.store.get<Idempotency>("idempotency", opId);
    if (prior) {
      ensure(
        prior.fingerprint === fingerprint,
        409,
        "IDEMPOTENCY_MISMATCH",
        "Kunci permintaan telah digunakan untuk data berbeda.",
      );
      return this.d.require<Booking>("bookings", prior.bookingId);
    }
    const room = await this.d.require<Room>("rooms", data.roomId);
    ensure(
      room.active && data.count <= room.capacity,
      400,
      "ROOM_CAPACITY",
      "Ruangan tidak aktif atau jumlah peserta melebihi kapasitas.",
    );
    const start = Date.parse(data.startAt),
      end = Date.parse(data.endAt);
    const localStart = new Date(start + 7 * 3600000),
      localEnd = new Date(end + 7 * 3600000);
    ensure(
      start > this.d.clock() &&
        end > start &&
        end - start >= 1800000 &&
        end - start <= 14400000 &&
        start % 1800000 === 0 &&
        end % 1800000 === 0 &&
        localStart.toISOString().slice(0, 10) ===
          localEnd.toISOString().slice(0, 10) &&
        localStart.getUTCHours() >= 8 &&
        (localEnd.getUTCHours() < 18 ||
          (localEnd.getUTCHours() === 18 && localEnd.getUTCMinutes() === 0)),
      400,
      "INVALID_INTERVAL",
      "Pilih waktu mendatang pukul 08.00–18.00 WIB, kelipatan 30 menit, durasi 30–240 menit pada hari yang sama.",
    );
    const booking: Booking = {
      ...this.d.base("bookings"),
      ...data,
      requesterId: actor.user.id,
      requesterName: actor.user.displayName,
      status: "PENDING",
      scope1: data.roomId,
      sort1: data.startAt,
      scope2: actor.user.id,
      sort2: data.startAt,
    };
    const operation: Idempotency = {
      ...this.d.base("idempotency", opId),
      bookingId: booking.id,
      fingerprint,
    };
    try {
      await this.d.store.transact([
        put(booking),
        put(operation),
        this.d.audit(actor, "BOOKING_REQUEST", booking.id),
      ]);
    } catch (error) {
      const duplicate = await this.d.store.get<Idempotency>(
        "idempotency",
        opId,
      );
      if (duplicate && duplicate.fingerprint === fingerprint)
        return this.d.require<Booking>("bookings", duplicate.bookingId);
      throw error;
    }
    return booking;
  }
  async transition(
    actor: ActorContext,
    id: string,
    action: "approve" | "reject" | "cancel",
    input: unknown,
  ) {
    const data = versionSchema.parse(input);
    if (action !== "cancel") this.d.admin(actor);
    const b = await this.d.require<Booking>("bookings", id);
    if (action === "cancel") this.d.owner(actor, b.requesterId);
    ensure(
      b.version === data.version,
      409,
      "VERSION_CONFLICT",
      "Data berubah. Muat ulang.",
    );
    ensure(
      Date.parse(b.startAt) > this.d.clock(),
      409,
      "BOOKING_STARTED",
      "Reservasi yang sudah dimulai tidak dapat diubah.",
    );
    ensure(
      action === "cancel"
        ? ["PENDING", "APPROVED"].includes(b.status)
        : b.status === "PENDING",
      409,
      "INVALID_TRANSITION",
      "Status reservasi tidak dapat diubah.",
    );
    if (action === "reject")
      ensure(
        data.reason && data.reason.length >= 5,
        400,
        "REASON_REQUIRED",
        "Berikan alasan penolakan minimal 5 karakter.",
      );
    const status =
      action === "approve"
        ? "APPROVED"
        : action === "reject"
          ? "REJECTED"
          : "CANCELLED";
    const next = this.d.update(b, {
      status,
      ...(data.reason ? { reason: data.reason } : {}),
    });
    const writes: Write[] = [put(next, b.version)];
    for (const slot of bookingSlots(b.startAt, b.endAt)) {
      const lockId = `${b.roomId}:${slot}`;
      if (action === "approve") {
        const lock: Lock = {
          ...this.d.base("locks", lockId),
          roomId: b.roomId,
          bookingId: b.id,
          slotStartAt: slot,
          scope1: b.roomId,
          sort1: slot,
        };
        writes.push(put(lock));
      } else if (b.status === "APPROVED")
        writes.push({
          op: "delete",
          kind: "locks",
          id: lockId,
          expected: 1,
          bookingId: b.id,
        });
    }
    writes.push(
      ...this.d.notify(
        b.requesterId,
        `Reservasi ${status === "APPROVED" ? "disetujui" : status === "REJECTED" ? "ditolak" : "dibatalkan"}`,
        b.purpose,
        "/app/bookings",
      ),
      this.d.audit(actor, `BOOKING_${action.toUpperCase()}`, b.id, data.reason),
    );
    await this.d.store.transact(writes);
    return next;
  }
}
