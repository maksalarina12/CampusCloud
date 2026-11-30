import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { stringify, parse } from "yaml";
import { z } from "zod";
import {
  bookingSchema,
  versionSchema,
  sessionSchema,
  ticketSchema,
  attachmentSchema,
  correctionSchema,
  eventSchema,
  roomSchema,
  telemetrySchema,
} from "@campuscloud/shared";

const text = z.string(),
  timestamp = z.iso.datetime(),
  id = text.min(1).max(200);
const entity = z
  .object({
    kind: text,
    id,
    version: z.number().int().positive(),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .passthrough();
const user = entity.extend({
  displayName: text,
  role: z.enum(["Student", "Lecturer", "Admin"]),
  campusId: text,
  email: text,
});
const room = entity.extend(roomSchema.shape);
const booking = entity.extend({
  ...bookingSchema.shape,
  requesterId: id,
  requesterName: text,
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]),
  reason: text.optional(),
});
const session = entity.extend({
  courseId: id,
  lecturerId: id,
  openUntil: timestamp,
  status: z.enum(["OPEN", "CLOSED"]),
});
const attendance = entity.extend({
  sessionId: id,
  studentId: id,
  checkedAt: timestamp,
  status: correctionSchema.shape.status,
  method: z.enum(["QR", "MANUAL"]),
  reason: text.optional(),
});
const ticket = entity.extend({
  ...ticketSchema.shape,
  reporterId: id,
  reporterName: text,
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  assignedTo: id.optional(),
});
const attachment = entity.extend({
  ticketId: id,
  ownerId: id,
  key: text,
  mime: attachmentSchema.shape.mime,
  size: attachmentSchema.shape.size,
  status: z.enum(["PENDING", "READY"]),
  expiresAt: timestamp,
});
const registration = entity.extend({
  eventId: id,
  userId: id,
  status: z.enum(["REGISTERED", "CANCELLED"]),
});
const event = entity.extend({
  ...eventSchema.shape,
  count: z.number().int().nonnegative(),
  registration: registration.nullable().optional(),
});
const notification = entity.extend({
  userId: id,
  title: text,
  summary: text,
  target: text,
  readAt: timestamp.optional(),
});
const device = entity.extend({
  roomId: id,
  campusId: text,
  label: text,
  enabled: z.boolean(),
  expectedTopic: text,
  latest: z.unknown().nullable(),
  freshness: z.enum(["FRESH", "STALE", "OFFLINE", "UNAVAILABLE"]),
});
const tokenResult = z.object({ session, token: text, expiresAt: timestamp });
const schemas: Record<string, z.ZodType> = {
  Error: z.object({
    error: z.object({
      code: text,
      message: text,
      requestId: text,
      fieldErrors: z.array(z.object({ field: text, message: text })).optional(),
    }),
  }),
  Entity: entity,
  User: user,
  Room: room,
  Booking: booking,
  Session: session,
  Attendance: attendance,
  Ticket: ticket,
  Attachment: attachment,
  Event: event,
  Registration: registration,
  Notification: notification,
  Device: device,
  BookingInput: bookingSchema,
  VersionInput: versionSchema,
  SessionInput: sessionSchema,
  TicketInput: ticketSchema,
  AttachmentInput: attachmentSchema,
  CorrectionInput: correctionSchema,
  EventInput: eventSchema,
  RoomInput: roomSchema,
  TelemetryInput: telemetrySchema,
  RoomEdit: z
    .object({ version: z.number().int().positive(), room: roomSchema })
    .strict(),
  EventEdit: z
    .object({ version: z.number().int().positive(), event: eventSchema })
    .strict(),
  DeviceEdit: z
    .object({ version: z.number().int().positive(), enabled: z.boolean() })
    .strict(),
  TicketStatus: z
    .object({
      version: z.number().int().positive(),
      status: ticket.shape.status,
      reason: text.trim().min(5).max(500),
      assignedTo: text.trim().max(100).optional(),
    })
    .strict(),
  CheckIn: z.object({ token: text.min(10).max(2000) }).strict(),
  AttachmentComplete: z.object({ attachmentId: z.uuid() }).strict(),
  LocalAuth: z.object({ accountId: text.min(1).max(100) }).strict(),
  LocalTelemetry: z
    .object({
      deviceId: text.max(100),
      topic: text.max(300),
      payload: telemetrySchema,
    })
    .strict(),
  Health: z.object({ status: z.literal("ok") }),
  TokenResult: tokenResult,
  AuthResult: z.object({ token: text, user, expiresIn: z.number() }),
  LocalAccount: user.pick({ id: true, displayName: true, role: true }),
  TelemetryResult: z.object({
    duplicate: z.boolean(),
    sample: entity
      .extend({ ...telemetrySchema.shape, receivedAt: timestamp })
      .optional(),
  }),
  OutboxResult: z.object({
    id,
    status: z.enum(["PENDING", "FAILED", "SENT", "SIMULATED"]),
  }),
  UploadAccepted: z.object({ uploaded: z.literal(true) }),
  Availability: z.array(
    z.object({
      id,
      startAt: timestamp,
      endAt: timestamp,
      status: z.literal("APPROVED"),
    }),
  ),
  TicketDetail: z.object({
    ticket,
    history: z.array(entity),
    attachments: z.array(attachment),
  }),
  UploadResult: z.object({
    attachment,
    upload: z.object({
      url: text,
      method: z.enum(["PUT", "POST"]),
      fields: z.record(text, text).optional(),
    }),
  }),
  DownloadLink: z.object({ url: z.url(), expiresIn: z.literal(60) }),
  RosterRow: z.object({
    studentId: id,
    displayName: text,
    record: attendance.nullable(),
  }),
  Participant: registration.extend({ displayName: text }),
  Course: entity.extend({ name: text, code: text, lecturerId: id, term: text }),
  Telemetry: entity.extend({ ...telemetrySchema.shape, receivedAt: timestamp }),
  Dashboard: z.object({
    rooms: z.number(),
    bookings: z.number(),
    pending: z.number(),
    tickets: z.number(),
    unread: z.number(),
    devices: z.array(device),
    upcoming: z.array(booking),
    recentNotifications: z.array(notification),
    pendingBookings: z.array(booking),
    scope: text,
    truncated: z.boolean(),
  }),
  System: z.object({
    mode: z.enum(["local", "aws"]),
    observedAt: timestamp,
    services: z.array(
      z.object({
        name: text,
        description: text,
        status: z.enum([
          "SIMULATED",
          "NOT_CONFIGURED",
          "CONFIGURED_UNVERIFIED",
        ]),
        verifiedAt: z.null(),
        message: text,
      }),
    ),
    outbox: z.array(entity),
    outboxTruncated: z.boolean(),
  }),
};
type Json = Record<string, unknown>;
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const envelope = (name: string) => ({
  type: "object",
  required: ["data"],
  properties: { data: ref(name) },
});
const paged = (name: string) => ({
  type: "object",
  required: ["data", "meta"],
  properties: {
    data: { type: "array", items: ref(name) },
    meta: {
      type: "object",
      required: ["limit"],
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 100 },
        cursor: {
          type: "string",
          description:
            "Opaque signed cursor bound to actor, path and query. Reuse with identical filters.",
        },
      },
    },
  },
});
const paths: Record<string, Record<string, Json>> = {};
const pageParameters = [
  {
    name: "limit",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 100, default: 100 },
  },
  { name: "cursor", in: "query", schema: { type: "string", maxLength: 5000 } },
];
function route(
  method: string,
  path: string,
  summary: string,
  output: string,
  options: {
    input?: string;
    page?: boolean;
    array?: boolean;
    created?: boolean;
    public?: boolean;
    local?: boolean;
    description?: string;
    params?: Json[];
    binary?: boolean;
  } = {},
) {
  assert(schemas[output], `Unknown output schema ${output}`);
  const parameters: Json[] = [
    ...Array.from(path.matchAll(/\{(\w+)\}/g), (match) => ({
      name: match[1],
      in: "path",
      required: true,
      schema: { type: "string", minLength: 1, maxLength: 200 },
    })),
    ...(options.page ? pageParameters : []),
    ...(options.params ?? []),
  ];
  const schema = options.page
    ? paged(output)
    : options.array
      ? {
          type: "object",
          required: ["data"],
          properties: { data: { type: "array", items: ref(output) } },
        }
      : envelope(output);
  const responses: Json = {
    [options.created ? "201" : "200"]: {
      description: "Authoritative result",
      content: {
        "application/json": { schema },
        ...(options.binary
          ? {
              "image/png": { schema: { type: "string", format: "binary" } },
              "image/jpeg": { schema: { type: "string", format: "binary" } },
            }
          : {}),
      },
    },
  };
  for (const code of ["400", "401", "403", "404", "409", "413", "429", "500"])
    responses[code] = { $ref: `#/components/responses/Error${code}` };
  const op: Json = {
    operationId: `${method}_${path.replaceAll(/[^a-zA-Z0-9]+/g, "_")}`,
    summary,
    description:
      options.description ??
      "Resource authorization is enforced on the server. Only synthetic data is used in the local demo.",
    responses,
    ...(parameters.length ? { parameters } : {}),
    ...(options.public ? { security: [] } : {}),
    ...(options.local ? { "x-execution-modes": ["local"] } : {}),
  };
  if (options.input) {
    assert(schemas[options.input]);
    op.requestBody = {
      required: true,
      content: { "application/json": { schema: ref(options.input) } },
    };
  }
  (paths[path] ??= {})[method] = op;
}
route("get", "/health", "Minimal public liveness", "Health", { public: true });
route("get", "/me", "Authenticated profile", "User");
route("get", "/dashboard", "Role-scoped bounded dashboard", "Dashboard");
route("get", "/rooms", "Room directory", "Room", {
  page: true,
  params: [
    {
      name: "building",
      in: "query",
      schema: { type: "string", maxLength: 100 },
    },
    {
      name: "capacity",
      in: "query",
      schema: { type: "integer", minimum: 0, maximum: 1000 },
    },
  ],
  description:
    "Building and minimum capacity filter the bounded repository page. Continue cursors even if a filtered page is empty.",
});
route("post", "/rooms", "Admin creates room", "Room", {
  input: "RoomInput",
  created: true,
});
route("get", "/rooms/{id}", "Room details", "Room");
route(
  "patch",
  "/rooms/{id}",
  "Admin replaces room attributes with version check",
  "Room",
  { input: "RoomEdit" },
);
route(
  "get",
  "/rooms/{id}/availability",
  "Approved intervals from 20 strong slot reads",
  "Availability",
  {
    params: [
      {
        name: "date",
        in: "query",
        required: true,
        schema: { type: "string", format: "date" },
        example: "2026-12-05",
      },
    ],
  },
);
route(
  "get",
  "/rooms/{id}/telemetry/latest",
  "Room devices and freshness",
  "Device",
  { array: true },
);
route(
  "get",
  "/rooms/{id}/telemetry/history",
  "Newest samples for the first mapped device, bounded to 24h",
  "Telemetry",
  {
    page: true,
    params: ["from", "to"].map((name) => ({
      name,
      in: "query",
      schema: { type: "string", format: "date-time" },
    })),
    description:
      "from defaults to now minus 24 hours; to defaults to now. Maximum window 24h, inclusive range. Preserve explicit from/to when reusing a cursor.",
  },
);
route("post", "/bookings", "Request a future room booking", "Booking", {
  input: "BookingInput",
  created: true,
  params: [
    {
      name: "Idempotency-Key",
      in: "header",
      required: true,
      schema: { type: "string", pattern: "^[a-zA-Z0-9_-]{8,100}$" },
      example: "demo-booking-0001",
    },
  ],
  description:
    "Same actor/key/body returns the same booking; changed body returns 409. 08:00–18:00 WIB, same day, 30-minute grid, 30–240-minute duration, active room and capacity. PENDING does not reserve.",
});
route("get", "/bookings/mine", "Own bookings", "Booking", { page: true });
route("get", "/bookings/{id}", "Own booking or authorized admin", "Booking");
route("get", "/admin/bookings", "Admin booking queue", "Booking", {
  page: true,
  params: [
    {
      name: "status",
      in: "query",
      schema: {
        type: "string",
        enum: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],
      },
    },
  ],
});
for (const action of ["approve", "reject", "cancel"])
  route(
    "post",
    `/bookings/{id}/${action}`,
    `${action === "cancel" ? "Owner/admin" : "Admin"} ${action} booking`,
    "Booking",
    {
      input: "VersionInput",
      description:
        "Expected version required. Approval conditionally creates every slot lock atomically; conflict is 409. Reject requires reason of at least 5 characters. Cancel is before start and releases only owned locks.",
    },
  );
route("get", "/courses", "Enrolled/teaching/admin courses", "Course", {
  page: true,
});
route("get", "/attendance/sessions", "Lecturer/admin sessions", "Session", {
  page: true,
});
route(
  "post",
  "/attendance/sessions",
  "Course lecturer/admin opens session",
  "TokenResult",
  { input: "SessionInput", created: true },
);
route(
  "post",
  "/attendance/sessions/{id}/token",
  "Rotate nonce and issue signed 60-second token",
  "TokenResult",
);
route(
  "post",
  "/attendance/sessions/{id}/close",
  "Owner lecturer/admin closes session",
  "Session",
);
route(
  "get",
  "/attendance/sessions/{id}/roster",
  "Owned course roster",
  "RosterRow",
  { page: true },
);
route(
  "patch",
  "/attendance/sessions/{id}/records/{studentId}",
  "Owned lecturer/admin correction with reason and audit",
  "Attendance",
  { input: "CorrectionInput" },
);
route(
  "post",
  "/attendance/check-in",
  "Enrolled student checks in",
  "Attendance",
  {
    input: "CheckIn",
    created: true,
    description:
      "Signature, purpose, current nonce, expiry, session state/window and enrollment are checked. Deterministic session/student key rejects repeats with 409. Token sharing remains possible.",
  },
);
route("get", "/attendance/me", "Student attendance history", "Attendance", {
  page: true,
});
for (const path of ["/tickets", "/tickets/mine"])
  route("get", path, "Own facility tickets", "Ticket", { page: true });
route("post", "/tickets", "Create own facility ticket", "Ticket", {
  input: "TicketInput",
  created: true,
});
route("get", "/admin/tickets", "Admin facility queue", "Ticket", {
  page: true,
});
route(
  "get",
  "/tickets/{id}",
  "Authorized ticket with newest 100 history/attachment records",
  "TicketDetail",
);
route(
  "patch",
  "/tickets/{id}/status",
  "Admin legal transition with reason",
  "Ticket",
  {
    input: "TicketStatus",
    description:
      "OPEN → IN_PROGRESS → RESOLVED → CLOSED. Version and reason required; assignment is a synthetic staff label, not an identity privilege.",
  },
);
route(
  "post",
  "/tickets/{id}/attachments/presign",
  "Authorize exact JPG/PNG upload, max 5 MiB",
  "UploadResult",
  {
    input: "AttachmentInput",
    created: true,
    description:
      "Owner/admin. Generated stage/campus/ticket key. AWS POST policy binds key, MIME and exact declared bytes for 300 seconds. Local upload returns authenticated PUT path.",
  },
);
route(
  "post",
  "/tickets/{id}/attachments/complete",
  "Validate uploaded bytes and seal immutable ready key",
  "Attachment",
  { input: "AttachmentComplete" },
);
route(
  "get",
  "/tickets/{id}/attachments/{attachmentId}",
  "Authorized private download",
  "DownloadLink",
  {
    binary: true,
    description:
      "AWS returns JSON {data:{url,expiresIn:60}} after authorization; local returns image/png or image/jpeg bytes with attachment disposition. READY required. Signed URL is a temporary bearer capability.",
  },
);
route(
  "get",
  "/monitoring",
  "Mapped devices with latest readings/freshness",
  "Device",
  { page: true },
);
route("get", "/admin/devices", "Admin devices", "Device", { page: true });
route(
  "patch",
  "/admin/devices/{id}",
  "Admin toggles known device, version required",
  "Entity",
  { input: "DeviceEdit" },
);
route("get", "/notifications", "Own in-app notifications", "Notification", {
  page: true,
});
route(
  "patch",
  "/notifications/{id}/read",
  "Owner marks notification read idempotently",
  "Notification",
);
route("get", "/admin/audit", "Admin audit events", "Entity", { page: true });
route(
  "get",
  "/admin/system",
  "Admin truthful integration configuration and outbox state",
  "System",
);
route("get", "/events", "Published events; admin also sees drafts", "Event", {
  page: true,
});
route("post", "/events", "Admin creates event", "Event", {
  input: "EventInput",
  created: true,
});
route(
  "get",
  "/events/{id}",
  "Published event details and own registration; admin sees draft",
  "Event",
);
route(
  "patch",
  "/events/{id}",
  "Admin edits future event with version check",
  "Event",
  { input: "EventEdit" },
);
route(
  "get",
  "/events/{id}/participants",
  "Admin participant list",
  "Participant",
  { page: true },
);
route(
  "post",
  "/events/{id}/register",
  "Register atomically against capacity",
  "Registration",
  { created: true },
);
route(
  "post",
  "/events/{id}/cancel",
  "Cancel own registration once before start",
  "Registration",
);
route(
  "get",
  "/local/accounts",
  "Synthetic accounts; loopback local mode only",
  "LocalAccount",
  { public: true, local: true, array: true },
);
route(
  "post",
  "/local/auth",
  "Signed synthetic identity; loopback local mode only",
  "AuthResult",
  { input: "LocalAuth", public: true, local: true },
);
route(
  "post",
  "/local/telemetry",
  "Local admin synthetic simulator ingest",
  "TelemetryResult",
  { input: "LocalTelemetry", local: true, created: true },
);
route(
  "post",
  "/local/outbox/process",
  "Local admin processes at most 20 simulated outbox entries",
  "OutboxResult",
  { local: true, array: true },
);
const localUpload = "/tickets/{id}/attachments/{attachmentId}/content";
route(
  "put",
  localUpload,
  "Local authenticated binary upload",
  "UploadAccepted",
  { local: true },
);
paths[localUpload].put.requestBody = {
  required: true,
  content: {
    "image/png": { schema: { type: "string", format: "binary" } },
    "image/jpeg": { schema: { type: "string", format: "binary" } },
  },
};
const errorDescriptions: Record<string, string> = {
  "400": "Validation or invalid request",
  "401": "Missing/invalid/expired identity",
  "403": "Role, origin or device mapping forbidden",
  "404":
    "Not found, foreign object concealed or route unavailable in this mode",
  "409": "Version, state, duplicate, capacity or slot conflict",
  "413": "Request/file too large",
  "429": "Rate limit exceeded",
  "500": "Sanitized internal/dependency failure",
};
const spec = {
  openapi: "3.1.0",
  info: {
    title: "CampusCloud API",
    version: "0.1.0",
    description:
      "Academic prototype. UTC persisted timestamps, WIB presentation. All protected routes require Bearer identity. Local routes are absent in AWS mode. Lists use signed query/actor-bound cursors, limit 1–100 (default 100); UI currently displays one bounded page. Errors have requestId and X-Request-Id. API JSON limit 64 KiB; local binary upload limit 5 MiB. Exact origin CORS; local per-process 600 requests/IP/minute; planned gateway 10 requests/s, burst 20. No deployed AWS verification is implied.",
  },
  servers: [
    { url: "http://127.0.0.1:4000/v1", description: "Loopback local demo" },
    {
      url: "https://{apiId}.execute-api.{region}.amazonaws.com/{stage}/v1",
      description: "AWS placeholder; not deployed",
      variables: {
        apiId: { default: "NOT_DEPLOYED" },
        region: { default: "ap-southeast-1" },
        stage: { default: "demo" },
      },
    },
  ],
  security: [{ BearerAuth: [] }],
  paths,
  components: {
    securitySchemes: {
      BearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: Object.fromEntries(
      Object.entries(schemas).map(([name, schema]) => {
        const json = z.toJSONSchema(schema);
        delete json.$schema;
        return [name, json];
      }),
    ),
    responses: Object.fromEntries(
      Object.entries(errorDescriptions).map(([code, description]) => [
        `Error${code}`,
        {
          description,
          content: {
            "application/json": {
              schema: ref("Error"),
              example: {
                error: {
                  code: code === "409" ? "CONFLICT" : "VALIDATION",
                  message: description,
                  requestId: "synthetic-correlation-id",
                },
              },
            },
          },
        },
      ]),
    ),
  },
};
const yaml =
  "# Generated by npm run api:generate from shared Zod input schemas and route metadata.\n" +
  stringify(spec, { lineWidth: 100 });
if (process.argv.includes("--check"))
  assert.equal(
    await readFile("docs/openapi.yaml", "utf8"),
    yaml,
    "OpenAPI drift: run npm run api:generate.",
  );
else await writeFile("docs/openapi.yaml", yaml);
const parsed = parse(yaml);
const source = await readFile("apps/api/src/app.ts", "utf8");
for (const match of source.matchAll(
  /app\.(get|post|patch|put)\(\s*["'`]\/v1([^"'`]+)["'`]/g,
)) {
  if (match[2].includes("${")) continue; // expanded booking transition loop is declared above
  const path = match[2].replace(/:(\w+)/g, "{$1}");
  assert(paths[path]?.[match[1]], `Undocumented ${match[1]} ${path}`);
}
for (const match of yaml.matchAll(/#\/components\/schemas\/([a-zA-Z0-9_]+)/g))
  assert(parsed.components.schemas[match[1]], `Missing $ref ${match[1]}`);
console.log(
  `OpenAPI ${process.argv.includes("--check") ? "drift/reference check" : "generation"} PASS: ${Object.keys(paths).length} paths, ${Object.values(paths).reduce((n, methods) => n + Object.keys(methods).length, 0)} operations. No cloud calls.`,
);
