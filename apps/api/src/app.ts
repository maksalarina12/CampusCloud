import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import helmet from "helmet";
import cors from "cors";
import {
  createHash,
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { z, ZodError } from "zod";
import {
  freshness,
  roomSchema,
  type User,
  type Room,
  type Booking,
  type Device,
  type Latest,
  type Lock,
  type Telemetry,
  type Ticket,
  type Attachment,
  type Course,
  type Enrollment,
  type Session,
  type Attendance,
  type Notification,
  type Outbox,
  type CampusEvent,
  type Registration,
} from "@campuscloud/shared";
import type { Store, ListQuery } from "./repositories/store.js";
import { put } from "./repositories/store.js";
import { Domain, type ActorContext } from "./domain/context.js";
import { AppError, ensure } from "./domain/errors.js";
import { BookingService } from "./domain/bookings.js";
import { AttendanceService } from "./domain/attendance.js";
import { TicketService } from "./domain/tickets.js";
import { TelemetryService } from "./domain/telemetry.js";
import { EventService } from "./domain/events.js";
import { processOutbox } from "./domain/outbox.js";
import type { SignedTokens } from "./auth/tokens.js";
import type { BlobStore } from "./adapters/blobs.js";

export interface AppOptions {
  store: Store;
  mode: "local" | "aws";
  stage?: string;
  configuredServices?: string[];
  tokens: SignedTokens;
  blobs: BlobStore;
  resolveIdentity: (token: string) => Promise<User>;
  origin: string;
  additionalOrigins?: string[];
  publicDemo?: boolean;
  cursorSecret: string;
  clock?: () => number;
  send?: (message: string) => Promise<void>;
}
export function createApp(o: AppOptions) {
  const app = express();
  const allowedOrigins = [o.origin, ...(o.additionalOrigins ?? [])];
  app.disable("x-powered-by");
  const d = new Domain(o.store, o.clock),
    booking = new BookingService(d),
    attendance = new AttendanceService(d, o.tokens),
    tickets = new TicketService(d, o.blobs, o.stage ?? o.mode),
    telemetry = new TelemetryService(d),
    events = new EventService(d);
  const actors = new WeakMap<Request, ActorContext>();
  const actor = (req: Request) => {
    const a = actors.get(req);
    ensure(a, 401, "UNAUTHORIZED", "Silakan masuk.");
    return a;
  };
  const id = (req: Request) => z.string().min(1).max(200).parse(req.params.id);
  const json = (res: Response, data: unknown, status = 200) =>
    res.status(status).json({ data });
  const rate = new Map<string, { count: number; until: number }>();
  app.use(
    helmet({ crossOriginResourcePolicy: { policy: "same-site" } }),
    cors({ origin: allowedOrigins, exposedHeaders: ["X-Request-Id"] }),
  );
  app.use((req, res, next) => {
    const gatewayId =
      o.mode === "aws" ? req.get("x-campuscloud-request-id") : undefined;
    const requestId =
      gatewayId && /^[A-Za-z0-9_=.-]{1,100}$/.test(gatewayId)
        ? gatewayId
        : randomUUID();
    res.locals.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);
    res.setHeader("Cache-Control", "no-store");
    const now = Date.now();
    if (o.mode === "aws")
      res.on("finish", () =>
        console.log(
          JSON.stringify({
            level: "info",
            requestId,
            method: req.method,
            route:
              typeof req.route?.path === "string"
                ? req.route.path
                : "unmatched",
            status: res.statusCode,
            durationMs: Date.now() - now,
          }),
        ),
      );
    if (rate.size > 1000)
      for (const [k, v] of rate) if (v.until <= now) rate.delete(k);
    const key = req.ip ?? "local";
    const entry = rate.get(key);
    const current =
      !entry || entry.until < now ? { count: 0, until: now + 60000 } : entry;
    current.count++;
    rate.set(key, current);
    if (current.count > 600) {
      next(
        new AppError(
          429,
          "RATE_LIMIT",
          "Terlalu banyak permintaan. Coba satu menit lagi.",
        ),
      );
      return;
    }
    if (
      req.method !== "GET" &&
      req.headers.origin &&
      !allowedOrigins.includes(req.headers.origin)
    ) {
      next(new AppError(403, "ORIGIN", "Origin tidak diizinkan."));
      return;
    }
    next();
  });
  app.use(express.json({ limit: "64kb" }));
  app.get("/v1/health", (_req, res) =>
    json(res, {
      status: "ok",
      ...(o.publicDemo
        ? { mode: "shared-demo", storage: "postgres", awsConnected: false }
        : {}),
    }),
  );
  // Only the local composition root exposes synthetic account sign-in.
  if (o.mode === "local") {
    app.get("/v1/local/accounts", async (_req, res) => {
      const page = await o.store.list<User>("users");
      json(
        res,
        page.items.map((u) => ({
          id: u.id,
          displayName: u.displayName,
          role: u.role,
        })),
      );
    });
    app.post("/v1/local/auth", async (req, res) => {
      const body = z
        .object({ accountId: z.string().min(1).max(100) })
        .strict()
        .parse(req.body);
      const user = await d.require<User>("users", body.accountId);
      if (o.publicDemo)
        ensure(
          [
            "student-ayu",
            "student-rizki",
            "lecturer-nadia",
            "admin-sarah",
          ].includes(user.id),
          403,
          "DEMO_ACCOUNT",
          "Pilih salah satu akun demo publik.",
        );
      json(res, {
        token: await o.tokens.sign(
          { sub: user.id, role: user.role },
          "local-identity",
          7200,
        ),
        user,
        expiresIn: 7200,
      });
    });
  }
  app.use("/v1", async (req, _res, next) => {
    try {
      const auth = req.headers.authorization;
      ensure(
        typeof auth === "string" && auth.startsWith("Bearer "),
        401,
        "UNAUTHORIZED",
        "Silakan masuk.",
      );
      const user = await o.resolveIdentity(auth.slice(7));
      actors.set(req, { user, requestId: String(_res.locals.requestId) });
      next();
    } catch (e) {
      next(e);
    }
  });
  function pageQuery(req: Request, extra: ListQuery = {}): ListQuery {
    const limit = z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(100)
      .parse(req.query.limit);
    let after: string | undefined;
    if (req.query.cursor) {
      const encoded = z.string().max(5000).parse(req.query.cursor),
        split = encoded.lastIndexOf(".");
      ensure(split > 0, 400, "INVALID_CURSOR", "Cursor tidak valid.");
      const text = encoded.slice(0, split),
        sig = encoded.slice(split + 1),
        expected = createHmac("sha256", o.cursorSecret)
          .update(text)
          .digest("base64url");
      ensure(
        sig.length === expected.length &&
          timingSafeEqual(Buffer.from(sig), Buffer.from(expected)),
        400,
        "INVALID_CURSOR",
        "Cursor tidak valid.",
      );
      let parsed: { path?: string; after?: string };
      try {
        parsed = JSON.parse(Buffer.from(text, "base64url").toString());
      } catch {
        throw new AppError(400, "INVALID_CURSOR", "Cursor tidak valid.");
      }
      ensure(
        parsed.path === queryBinding(req) && typeof parsed.after === "string",
        400,
        "INVALID_CURSOR",
        "Cursor tidak sesuai filter.",
      );
      after = parsed.after;
    }
    return { limit, ...extra, ...(after ? { after } : {}) };
  }
  function queryBinding(req: Request) {
    const params = new URLSearchParams(req.originalUrl.split("?")[1] ?? "");
    params.delete("cursor");
    params.sort();
    return `${actor(req).user.id}:${req.path}?${params}`;
  }
  function paged(
    res: Response,
    req: Request,
    page: { items: unknown[]; cursor?: string },
  ) {
    let cursor: string | undefined;
    if (page.cursor) {
      const text = Buffer.from(
        JSON.stringify({ path: queryBinding(req), after: page.cursor }),
      ).toString("base64url");
      cursor = `${text}.${createHmac("sha256", o.cursorSecret).update(text).digest("base64url")}`;
    }
    return res.json({
      data: page.items,
      meta: {
        limit: Number(req.query.limit ?? 100),
        ...(cursor ? { cursor } : {}),
      },
    });
  }
  app.get("/v1/me", (req, res) => json(res, actor(req).user));
  app.get("/v1/rooms", async (req, res) => {
    const page = await o.store.list<Room>("rooms", pageQuery(req));
    const building = z.string().max(100).optional().parse(req.query.building),
      min = z.coerce
        .number()
        .int()
        .min(0)
        .max(1000)
        .default(0)
        .parse(req.query.capacity);
    page.items = page.items.filter(
      (r) => (!building || r.building === building) && r.capacity >= min,
    );
    paged(res, req, page);
  });
  app.get("/v1/rooms/:id", async (req, res) =>
    json(res, await d.require<Room>("rooms", id(req))),
  );
  app.post("/v1/rooms", async (req, res) => {
    const a = actor(req);
    d.admin(a);
    const room: Room = { ...d.base("rooms"), ...roomSchema.parse(req.body) };
    await o.store.transact([put(room), d.audit(a, "ROOM_CREATE", room.id)]);
    json(res, room, 201);
  });
  app.patch("/v1/rooms/:id", async (req, res) => {
    const a = actor(req);
    d.admin(a);
    const body = z
      .object({ version: z.number().int().positive(), room: roomSchema })
      .strict()
      .parse(req.body);
    const old = await d.require<Room>("rooms", id(req));
    ensure(
      old.version === body.version,
      409,
      "VERSION_CONFLICT",
      "Data berubah.",
    );
    const room = d.update(old, body.room);
    await o.store.transact([
      put(room, old.version),
      d.audit(a, "ROOM_UPDATE", room.id),
    ]);
    json(res, room);
  });
  app.get("/v1/rooms/:id/availability", async (req, res) => {
    await d.require<Room>("rooms", id(req));
    const date = z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .parse(req.query.date);
    const from = new Date(`${date}T00:00:00+07:00`);
    ensure(
      !Number.isNaN(from.getTime()),
      400,
      "INVALID_DATE",
      "Tanggal tidak valid.",
    );
    // Strong point reads of the bounded operational day avoid GSI lag or a
    // hundred pending requests hiding an approved reservation in availability.
    const locks = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        o.store.get<Lock>(
          "locks",
          `${id(req)}:${new Date(from.getTime() + (8 * 60 + i * 30) * 60000).toISOString()}`,
        ),
      ),
    );
    const ids = [
      ...new Set(locks.flatMap((lock) => (lock ? [lock.bookingId] : []))),
    ];
    const items = await Promise.all(
      ids.map((bookingId) => d.require<Booking>("bookings", bookingId)),
    );
    json(
      res,
      items
        .filter((b) => b.status === "APPROVED")
        .map((b) => ({
          id: b.id,
          startAt: b.startAt,
          endAt: b.endAt,
          status: b.status,
        })),
    );
  });
  app.get("/v1/bookings/mine", async (req, res) =>
    paged(
      res,
      req,
      await o.store.list<Booking>(
        "bookings",
        pageQuery(req, { scope: actor(req).user.id, index: 2 }),
      ),
    ),
  );
  app.get("/v1/admin/bookings", async (req, res) => {
    d.admin(actor(req));
    const page = await o.store.list<Booking>("bookings", pageQuery(req));
    const status = z
      .enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"])
      .optional()
      .parse(req.query.status);
    page.items = page.items.filter((b) => !status || b.status === status);
    paged(res, req, page);
  });
  app.get("/v1/bookings/:id", async (req, res) => {
    const b = await d.require<Booking>("bookings", id(req));
    d.owner(actor(req), b.requesterId);
    json(res, b);
  });
  app.post("/v1/bookings", async (req, res) =>
    json(
      res,
      await booking.request(
        actor(req),
        req.body,
        req.get("Idempotency-Key") ?? "",
      ),
      201,
    ),
  );
  for (const action of ["approve", "reject", "cancel"] as const)
    app.post(`/v1/bookings/:id/${action}`, async (req, res) =>
      json(
        res,
        await booking.transition(actor(req), id(req), action, req.body),
      ),
    );
  app.get("/v1/courses", async (req, res) => {
    const a = actor(req);
    if (a.user.role === "Student") {
      const members = await o.store.list<Enrollment>(
        "enrollments",
        pageQuery(req, { scope: a.user.id, index: 2 }),
      );
      const data = await Promise.all(
        members.items.map((e) => d.require<Course>("courses", e.courseId)),
      );
      paged(res, req, { items: data, cursor: members.cursor });
    } else
      paged(
        res,
        req,
        await o.store.list<Course>(
          "courses",
          pageQuery(
            req,
            a.user.role === "Lecturer" ? { scope: a.user.id } : {},
          ),
        ),
      );
  });
  app.get("/v1/attendance/sessions", async (req, res) => {
    const a = actor(req);
    ensure(
      a.user.role !== "Student",
      403,
      "FORBIDDEN",
      "Akses pengajar diperlukan.",
    );
    const sessions = await o.store.list<Session>(
      "sessions",
      pageQuery(
        req,
        a.user.role === "Lecturer" ? { scope: a.user.id, index: 2 } : {},
      ),
    );
    paged(res, req, {
      ...sessions,
      items: sessions.items.map((s) => attendance.publicSession(s)),
    });
  });
  app.post("/v1/attendance/sessions", async (req, res) =>
    json(res, await attendance.create(actor(req), req.body), 201),
  );
  app.post("/v1/attendance/sessions/:id/token", async (req, res) =>
    json(res, await attendance.rotate(actor(req), id(req))),
  );
  app.post("/v1/attendance/sessions/:id/close", async (req, res) =>
    json(res, await attendance.close(actor(req), id(req))),
  );
  app.get("/v1/attendance/sessions/:id/roster", async (req, res) => {
    const s = await attendance.owned(actor(req), id(req));
    const members = await o.store.list<Enrollment>(
      "enrollments",
      pageQuery(req, { scope: s.courseId }),
    );
    const rows = await Promise.all(
      members.items.map(async (m) => ({
        studentId: m.studentId,
        displayName: (await d.require<User>("users", m.studentId)).displayName,
        record:
          (await o.store.get<Attendance>(
            "attendance",
            `${s.id}:${m.studentId}`,
          )) ?? null,
      })),
    );
    paged(res, req, { items: rows, cursor: members.cursor });
  });
  app.patch(
    "/v1/attendance/sessions/:id/records/:studentId",
    async (req, res) =>
      json(
        res,
        await attendance.correct(
          actor(req),
          id(req),
          z.string().max(100).parse(req.params.studentId),
          req.body,
        ),
      ),
  );
  app.post("/v1/attendance/check-in", async (req, res) => {
    const data = z
      .object({ token: z.string().min(10).max(2000) })
      .strict()
      .parse(req.body);
    json(res, await attendance.checkIn(actor(req), data.token), 201);
  });
  app.get("/v1/attendance/me", async (req, res) => {
    ensure(
      actor(req).user.role === "Student",
      403,
      "STUDENT_ONLY",
      "Akses mahasiswa diperlukan.",
    );
    paged(
      res,
      req,
      await o.store.list<Attendance>(
        "attendance",
        pageQuery(req, { scope: actor(req).user.id, index: 2 }),
      ),
    );
  });
  app.post("/v1/tickets", async (req, res) =>
    json(res, await tickets.create(actor(req), req.body), 201),
  );
  app.get("/v1/tickets/mine", async (req, res) =>
    paged(
      res,
      req,
      await o.store.list<Ticket>(
        "tickets",
        pageQuery(req, { scope: actor(req).user.id }),
      ),
    ),
  );
  app.get("/v1/tickets", async (req, res) =>
    paged(
      res,
      req,
      await o.store.list<Ticket>(
        "tickets",
        pageQuery(req, { scope: actor(req).user.id }),
      ),
    ),
  );
  app.get("/v1/admin/tickets", async (req, res) => {
    d.admin(actor(req));
    paged(res, req, await o.store.list<Ticket>("tickets", pageQuery(req)));
  });
  app.get("/v1/tickets/:id", async (req, res) => {
    const t = await tickets.owned(actor(req), id(req));
    const history = await o.store.list("ticketHistory", { scope: t.id });
    const attachments = await o.store.list<Attachment>("attachments", {
      scope: t.id,
    });
    json(res, {
      ticket: t,
      history: history.items,
      attachments: attachments.items.filter((a) => a.status === "READY"),
    });
  });
  app.patch("/v1/tickets/:id/status", async (req, res) =>
    json(res, await tickets.status(actor(req), id(req), req.body)),
  );
  app.post("/v1/tickets/:id/attachments/presign", async (req, res) =>
    json(res, await tickets.presign(actor(req), id(req), req.body), 201),
  );
  app.post("/v1/tickets/:id/attachments/complete", async (req, res) => {
    const body = z
      .object({ attachmentId: z.string().uuid() })
      .strict()
      .parse(req.body);
    json(res, await tickets.complete(actor(req), id(req), body.attachmentId));
  });
  if (o.mode === "local")
    app.put(
      "/v1/tickets/:id/attachments/:attachmentId/content",
      express.raw({
        type: ["image/png", "image/jpeg"],
        limit: 5 * 1024 * 1024,
      }),
      async (req, res) => {
        ensure(
          Buffer.isBuffer(req.body),
          400,
          "INVALID_FILE",
          "Unggah data JPG/PNG.",
        );
        json(
          res,
          await tickets.upload(
            actor(req),
            id(req),
            String(req.params.attachmentId),
            req.body,
            req.get("content-type") ?? "",
          ),
        );
      },
    );
  app.get("/v1/tickets/:id/attachments/:attachmentId", async (req, res) => {
    if (o.blobs.authorizeDownload) {
      const attachment = await tickets.attachment(
        actor(req),
        id(req),
        String(req.params.attachmentId),
      );
      ensure(
        attachment.status === "READY",
        404,
        "NOT_FOUND",
        "Lampiran belum tersedia.",
      );
      json(res, {
        url: await o.blobs.authorizeDownload(attachment),
        expiresIn: 60,
      });
      return;
    }
    const { attachment, bytes } = await tickets.download(
      actor(req),
      id(req),
      String(req.params.attachmentId),
    );
    res.setHeader("Content-Type", attachment.mime);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="campuscloud-${attachment.id}.${attachment.mime === "image/png" ? "png" : "jpg"}"`,
    );
    res.send(Buffer.from(bytes));
  });
  async function deviceState(device: Device) {
    const latest = await o.store.get<Latest>("latest", device.id);
    return {
      ...device,
      latest: latest ?? null,
      freshness: freshness(latest?.sample.recordedAt, d.clock()),
    };
  }
  app.get("/v1/monitoring", async (req, res) => {
    const page = await o.store.list<Device>("devices", pageQuery(req));
    paged(res, req, {
      ...page,
      items: await Promise.all(page.items.map(deviceState)),
    });
  });
  app.get("/v1/admin/devices", async (req, res) => {
    d.admin(actor(req));
    const page = await o.store.list<Device>("devices", pageQuery(req));
    paged(res, req, {
      ...page,
      items: await Promise.all(page.items.map(deviceState)),
    });
  });
  app.patch("/v1/admin/devices/:id", async (req, res) => {
    const a = actor(req);
    d.admin(a);
    const data = z
      .object({ enabled: z.boolean(), version: z.number().int().positive() })
      .strict()
      .parse(req.body);
    const dev = await d.require<Device>("devices", id(req));
    ensure(
      dev.version === data.version,
      409,
      "VERSION_CONFLICT",
      "Perangkat berubah.",
    );
    const next = d.update(dev, { enabled: data.enabled });
    await o.store.transact([
      put(next, dev.version),
      d.audit(a, "DEVICE_UPDATE", next.id),
    ]);
    json(res, next);
  });
  app.get("/v1/rooms/:id/telemetry/latest", async (req, res) => {
    await d.require<Room>("rooms", id(req));
    const devices = await o.store.list<Device>("devices", { scope: id(req) });
    json(res, await Promise.all(devices.items.map(deviceState)));
  });
  app.get("/v1/rooms/:id/telemetry/history", async (req, res) => {
    await d.require<Room>("rooms", id(req));
    const devs = await o.store.list<Device>("devices", {
      scope: id(req),
      limit: 1,
    });
    if (!devs.items[0]) {
      paged(res, req, { items: [] });
      return;
    }
    const from = z.iso
      .datetime()
      .default(new Date(d.clock() - 86400000).toISOString())
      .parse(req.query.from);
    const to = z.iso.datetime().default(d.now()).parse(req.query.to);
    ensure(
      Date.parse(to) >= Date.parse(from) &&
        Date.parse(to) - Date.parse(from) <= 86400000,
      400,
      "DATE_RANGE",
      "Riwayat dibatasi rentang 24 jam.",
    );
    paged(
      res,
      req,
      await o.store.list<Telemetry>(
        "telemetry",
        pageQuery(req, { scope: devs.items[0].id, from, to }),
      ),
    );
  });
  if (o.mode === "local") {
    app.post("/v1/local/telemetry", async (req, res) => {
      d.admin(actor(req));
      const body = z
        .object({
          topic: z.string().max(300),
          deviceId: z.string().max(100),
          payload: z.unknown(),
        })
        .strict()
        .parse(req.body);
      json(
        res,
        await telemetry.ingest(body.payload, {
          topic: body.topic,
          deviceId: body.deviceId,
        }),
        201,
      );
    });
    app.post("/v1/local/outbox/process", async (req, res) => {
      d.admin(actor(req));
      json(res, await processOutbox(d, async () => {}, true));
    });
  }
  app.get("/v1/notifications", async (req, res) =>
    paged(
      res,
      req,
      await o.store.list<Notification>(
        "notifications",
        pageQuery(req, { scope: actor(req).user.id }),
      ),
    ),
  );
  app.patch("/v1/notifications/:id/read", async (req, res) => {
    const n = await d.require<Notification>("notifications", id(req));
    ensure(
      n.userId === actor(req).user.id,
      404,
      "NOT_FOUND",
      "Notifikasi tidak ditemukan.",
    );
    if (n.readAt) {
      json(res, n);
      return;
    }
    const next = d.update(n, { readAt: d.now() });
    await o.store.transact([put(next, n.version)]);
    json(res, next);
  });
  app.get("/v1/admin/audit", async (req, res) => {
    d.admin(actor(req));
    paged(res, req, await o.store.list("audit", pageQuery(req)));
  });
  app.get("/v1/admin/system", async (req, res) => {
    d.admin(actor(req));
    const descriptions: Record<string, string> = {
      Cognito: "Identitas, login PKCE, dan grup pengguna",
      "API Gateway": "Rute HTTP terlindungi JWT",
      Lambda: "Aturan bisnis dan pemrosesan asinkron",
      DynamoDB: "Data operasional dan kunci reservasi atomik",
      S3: "Lampiran privat dan unggahan terikat izin",
      SNS: "Ringkasan operasional ke penerima demo",
      "IoT Core": "Perangkat, MQTT TLS, dan pemetaan topik",
      CloudWatch: "Log terstruktur dan metrik layanan",
      EC2: "Hosting SPA Nginx dengan HTTPS",
    };
    const outbox = await o.store.list<Outbox>("outbox");
    json(res, {
      mode: o.publicDemo ? "shared-demo" : o.mode,
      observedAt: d.now(),
      services: Object.entries(descriptions).map(([name, description]) => ({
        name,
        description,
        status:
          o.mode === "local"
            ? "SIMULATED"
            : o.configuredServices?.includes(name)
              ? "CONFIGURED_UNVERIFIED"
              : "NOT_CONFIGURED",
        verifiedAt: null,
        message: o.publicDemo
          ? "Demo publik Vercel + PostgreSQL bersama. Layanan AWS ini belum terhubung; gunakan data sintetis saja."
          : o.mode === "local"
            ? "Mode lokal; bukan koneksi AWS. Lihat docs/AWS_EVIDENCE.md."
            : o.configuredServices?.includes(name)
              ? "Konfigurasi tersedia. Bukti uji layanan AWS belum direkam."
              : "Konfigurasi layanan ini belum dicatat pada backend; lihat panduan deployment.",
      })),
      outbox: outbox.items,
      outboxTruncated: !!outbox.cursor,
    });
  });
  app.get("/v1/dashboard", async (req, res) => {
    const a = actor(req),
      admin = a.user.role === "Admin";
    const [rooms, bookings, ticketsPage, notifications, devices] =
      await Promise.all([
        o.store.list<Room>("rooms"),
        o.store.list<Booking>(
          "bookings",
          admin ? {} : { scope: a.user.id, index: 2 },
        ),
        o.store.list<Ticket>("tickets", admin ? {} : { scope: a.user.id }),
        o.store.list<Notification>("notifications", { scope: a.user.id }),
        o.store.list<Device>("devices"),
      ]);
    const states = await Promise.all(devices.items.map(deviceState));
    json(res, {
      rooms: rooms.items.length,
      bookings: bookings.items.length,
      pending: bookings.items.filter((b) => b.status === "PENDING").length,
      tickets: ticketsPage.items.filter(
        (t) => !["CLOSED", "RESOLVED"].includes(t.status),
      ).length,
      unread: notifications.items.filter((n) => !n.readAt).length,
      devices: states,
      upcoming: bookings.items
        .filter(
          (b) => b.status === "APPROVED" && Date.parse(b.endAt) > d.clock(),
        )
        .sort((x, y) => x.startAt.localeCompare(y.startAt))
        .slice(0, 5),
      recentNotifications: notifications.items.slice(0, 4),
      pendingBookings: admin
        ? bookings.items.filter((b) => b.status === "PENDING").slice(0, 5)
        : [],
      scope: "Ringkasan maksimal 100 data terbaru per kategori",
      truncated: [rooms, bookings, ticketsPage, notifications, devices].some(
        (p) => !!p.cursor,
      ),
    });
  });
  app.get("/v1/events", async (req, res) => {
    const a = actor(req);
    const page = await o.store.list<CampusEvent>(
      "events",
      pageQuery(req, a.user.role === "Admin" ? {} : { scope: "PUBLISHED" }),
    );
    const registrations = await Promise.all(
      page.items.map((e) =>
        o.store.get<Registration>("registrations", `${e.id}:${a.user.id}`),
      ),
    );
    paged(res, req, {
      ...page,
      items: page.items.map((e) => ({
        ...e,
        registration: registrations.find((r) => r?.eventId === e.id) ?? null,
      })),
    });
  });
  app.get("/v1/events/:id", async (req, res) => {
    const e = await d.require<CampusEvent>("events", id(req));
    ensure(
      e.state === "PUBLISHED" || actor(req).user.role === "Admin",
      404,
      "NOT_FOUND",
      "Acara tidak ditemukan.",
    );
    json(res, {
      ...e,
      registration:
        (await o.store.get<Registration>(
          "registrations",
          `${e.id}:${actor(req).user.id}`,
        )) ?? null,
    });
  });
  app.post("/v1/events", async (req, res) =>
    json(res, await events.create(actor(req), req.body), 201),
  );
  app.patch("/v1/events/:id", async (req, res) =>
    json(res, await events.edit(actor(req), id(req), req.body)),
  );
  app.get("/v1/events/:id/participants", async (req, res) => {
    d.admin(actor(req));
    await d.require<CampusEvent>("events", id(req));
    const page = await o.store.list<Registration>(
      "registrations",
      pageQuery(req, { scope: id(req), index: 2 }),
    );
    paged(res, req, {
      ...page,
      items: await Promise.all(
        page.items.map(async (r) => ({
          ...r,
          displayName: (await d.require<User>("users", r.userId)).displayName,
        })),
      ),
    });
  });
  app.post("/v1/events/:id/register", async (req, res) =>
    json(res, await events.register(actor(req), id(req), false), 201),
  );
  app.post("/v1/events/:id/cancel", async (req, res) =>
    json(res, await events.register(actor(req), id(req), true)),
  );
  app.use((_req, _res, next) =>
    next(new AppError(404, "NOT_FOUND", "Rute tidak ditemukan.")),
  );
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      void _next;
      if (error instanceof ZodError) {
        res.status(400).json({
          error: {
            code: "VALIDATION",
            message: "Periksa isian formulir.",
            requestId: res.locals.requestId,
            fieldErrors: error.issues.map((x) => ({
              field: x.path.join("."),
              message: x.message,
            })),
          },
        });
        return;
      }
      const size =
        error instanceof Error &&
        "type" in error &&
        error.type === "entity.too.large";
      const syntax = error instanceof SyntaxError;
      const status =
        error instanceof AppError
          ? error.status
          : size
            ? 413
            : syntax
              ? 400
              : 500;
      const code =
        error instanceof AppError
          ? error.code
          : size
            ? "FILE_TOO_LARGE"
            : syntax
              ? "INVALID_JSON"
              : "INTERNAL_ERROR";
      if (status >= 500)
        console.error(
          JSON.stringify({
            level: "error",
            requestId: res.locals.requestId,
            code,
            fingerprint: createHash("sha256")
              .update(error instanceof Error ? error.name : "unknown")
              .digest("hex")
              .slice(0, 12),
          }),
        );
      res.status(status).json({
        error: {
          code,
          message:
            error instanceof AppError
              ? error.message
              : size
                ? "Ukuran unggahan melebihi 5 MiB."
                : syntax
                  ? "JSON tidak valid."
                  : "Layanan belum dapat memproses permintaan.",
          requestId: res.locals.requestId,
        },
      });
    },
  );
  return {
    app,
    domain: d,
    services: { booking, attendance, tickets, telemetry, events },
  };
}
