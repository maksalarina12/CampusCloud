import { randomUUID } from "node:crypto";
import {
  canTeach,
  correctionSchema,
  sessionSchema,
  type Attendance,
  type Course,
  type Enrollment,
  type Session,
} from "@campuscloud/shared";
import { Domain, type ActorContext } from "./context.js";
import { ensure } from "./errors.js";
import { put } from "../repositories/store.js";
import type { SignedTokens } from "../auth/tokens.js";

export class AttendanceService {
  constructor(
    private d: Domain,
    private tokens: SignedTokens,
  ) {}
  async owned(actor: ActorContext, sessionId: string) {
    const s = await this.d.require<Session>("sessions", sessionId);
    const course = await this.d.require<Course>("courses", s.courseId);
    ensure(
      canTeach(actor.user, course),
      403,
      "FORBIDDEN",
      "Sesi hanya dapat dikelola pengajar mata kuliah atau admin.",
    );
    return s;
  }
  async create(actor: ActorContext, input: unknown) {
    const data = sessionSchema.parse(input);
    const c = await this.d.require<Course>("courses", data.courseId);
    ensure(
      canTeach(actor.user, c),
      403,
      "FORBIDDEN",
      "Anda bukan pengajar mata kuliah ini.",
    );
    const s: Session = {
      ...this.d.base("sessions"),
      courseId: c.id,
      lecturerId: c.lecturerId,
      openUntil: new Date(
        this.d.clock() + data.durationMinutes * 60000,
      ).toISOString(),
      status: "OPEN",
      nonce: randomUUID(),
      scope1: c.id,
      sort1: this.d.now(),
      scope2: c.lecturerId,
      sort2: this.d.now(),
    };
    await this.d.store.transact([
      put(s),
      this.d.audit(actor, "ATTENDANCE_SESSION_OPEN", s.id),
    ]);
    return this.rotate(actor, s.id);
  }
  async rotate(actor: ActorContext, id: string) {
    const s = await this.owned(actor, id);
    ensure(
      s.status === "OPEN" && Date.parse(s.openUntil) > this.d.clock(),
      409,
      "SESSION_CLOSED",
      "Sesi absensi sudah ditutup atau berakhir.",
    );
    const next = this.d.update(s, { nonce: randomUUID() });
    await this.d.store.transact([put(next, s.version)]);
    const seconds = Math.min(
      60,
      Math.floor((Date.parse(s.openUntil) - this.d.clock()) / 1000),
    );
    ensure(seconds > 0, 409, "SESSION_CLOSED", "Sesi absensi telah berakhir.");
    const token = await this.tokens.sign(
      { sessionId: s.id, nonce: next.nonce },
      "attendance",
      seconds,
    );
    return {
      session: this.publicSession(next),
      token,
      expiresAt: new Date(this.d.clock() + seconds * 1000).toISOString(),
    };
  }
  publicSession(s: Session) {
    const { nonce: _nonce, ...safe } = s;
    void _nonce;
    return safe;
  }
  async close(actor: ActorContext, id: string) {
    const s = await this.owned(actor, id);
    ensure(s.status === "OPEN", 409, "SESSION_CLOSED", "Sesi sudah ditutup.");
    const next = this.d.update(s, { status: "CLOSED", nonce: randomUUID() });
    await this.d.store.transact([
      put(next, s.version),
      this.d.audit(actor, "ATTENDANCE_SESSION_CLOSE", s.id),
    ]);
    return this.publicSession(next);
  }
  async checkIn(actor: ActorContext, token: string) {
    ensure(
      actor.user.role === "Student",
      403,
      "STUDENT_ONLY",
      "Check-in hanya untuk mahasiswa.",
    );
    const payload = await this.tokens.verify(token, "attendance");
    ensure(
      typeof payload.sessionId === "string" &&
        typeof payload.nonce === "string",
      401,
      "TOKEN_INVALID",
      "Token tidak valid.",
    );
    const s = await this.d.require<Session>("sessions", payload.sessionId);
    ensure(
      s.status === "OPEN" && Date.parse(s.openUntil) > this.d.clock(),
      409,
      "SESSION_CLOSED",
      "Sesi tidak lagi terbuka.",
    );
    ensure(
      s.nonce === payload.nonce,
      401,
      "TOKEN_ROTATED",
      "QR telah diperbarui. Gunakan token terbaru.",
    );
    const enrolled = await this.d.store.get<Enrollment>(
      "enrollments",
      `${s.courseId}:${actor.user.id}`,
    );
    ensure(
      enrolled,
      403,
      "NOT_ENROLLED",
      "Anda tidak terdaftar pada mata kuliah ini.",
    );
    const id = `${s.id}:${actor.user.id}`;
    const exists = await this.d.store.get<Attendance>("attendance", id);
    ensure(
      !exists,
      409,
      "ALREADY_CHECKED_IN",
      "Kehadiran Anda sudah tercatat.",
    );
    const record: Attendance = {
      ...this.d.base("attendance", id),
      sessionId: s.id,
      studentId: actor.user.id,
      checkedAt: this.d.now(),
      status: "PRESENT",
      method: "QR",
      scope1: s.id,
      sort1: this.d.now(),
      scope2: actor.user.id,
      sort2: this.d.now(),
    };
    // Version bump guards check-in against a concurrent close/token rotation.
    await this.d.store.transact([
      put(this.d.update(s, {}), s.version),
      put(record),
      this.d.audit(actor, "ATTENDANCE_CHECK_IN", id),
    ]);
    return record;
  }
  async correct(
    actor: ActorContext,
    sessionId: string,
    studentId: string,
    input: unknown,
  ) {
    const data = correctionSchema.parse(input);
    const s = await this.owned(actor, sessionId);
    ensure(
      await this.d.store.get<Enrollment>(
        "enrollments",
        `${s.courseId}:${studentId}`,
      ),
      400,
      "NOT_ENROLLED",
      "Mahasiswa tidak terdaftar.",
    );
    const id = `${sessionId}:${studentId}`;
    const old = await this.d.store.get<Attendance>("attendance", id);
    const record: Attendance = {
      ...(old ? this.d.update(old, {}) : this.d.base("attendance", id)),
      ...data,
      sessionId,
      studentId,
      checkedAt: old?.checkedAt ?? this.d.now(),
      method: "MANUAL",
      scope1: sessionId,
      sort1: old?.checkedAt ?? this.d.now(),
      scope2: studentId,
      sort2: old?.checkedAt ?? this.d.now(),
    };
    await this.d.store.transact([
      put(record, old?.version ?? "absent"),
      this.d.audit(actor, "ATTENDANCE_CORRECTION", id, data.reason),
    ]);
    return record;
  }
}
