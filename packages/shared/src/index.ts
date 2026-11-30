import { z } from "zod";

export const roles = ["Student", "Lecturer", "Admin"] as const;
export type Role = (typeof roles)[number];
export interface Entity {
  kind: string;
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  scope1?: string;
  sort1?: string;
  scope2?: string;
  sort2?: string;
  ttl?: number;
}
export interface User extends Entity {
  kind: "users";
  displayName: string;
  role: Role;
  campusId: string;
  email: string;
}
export interface Room extends Entity {
  kind: "rooms";
  label: string;
  code: string;
  building: string;
  floor: string;
  capacity: number;
  features: string[];
  active: boolean;
  category: string;
  description: string;
}
export type BookingStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export interface Booking extends Entity {
  kind: "bookings";
  roomId: string;
  requesterId: string;
  requesterName: string;
  startAt: string;
  endAt: string;
  purpose: string;
  count: number;
  status: BookingStatus;
  reason?: string;
}
export interface Lock extends Entity {
  kind: "locks";
  roomId: string;
  bookingId: string;
  slotStartAt: string;
}
export interface Course extends Entity {
  kind: "courses";
  name: string;
  code: string;
  lecturerId: string;
  term: string;
}
export interface Enrollment extends Entity {
  kind: "enrollments";
  courseId: string;
  studentId: string;
}
export interface Session extends Entity {
  kind: "sessions";
  courseId: string;
  lecturerId: string;
  openUntil: string;
  status: "OPEN" | "CLOSED";
  nonce: string;
}
export interface Attendance extends Entity {
  kind: "attendance";
  sessionId: string;
  studentId: string;
  checkedAt: string;
  status: "PRESENT" | "ABSENT" | "EXCUSED";
  method: "QR" | "MANUAL";
  reason?: string;
}
export interface Ticket extends Entity {
  kind: "tickets";
  roomId: string;
  reporterId: string;
  reporterName: string;
  title: string;
  description: string;
  category: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  assignedTo?: string;
}
export interface TicketHistory extends Entity {
  kind: "ticketHistory";
  ticketId: string;
  actorId: string;
  from: string;
  to: string;
  reason: string;
}
export interface Attachment extends Entity {
  kind: "attachments";
  ticketId: string;
  ownerId: string;
  key: string;
  mime: string;
  size: number;
  status: "PENDING" | "READY";
  expiresAt: string;
}
export interface Device extends Entity {
  kind: "devices";
  roomId: string;
  campusId: string;
  label: string;
  enabled: boolean;
  expectedTopic: string;
}
export const telemetrySchema = z
  .object({
    schemaVersion: z.literal(1),
    messageId: z.string().uuid(),
    deviceId: z.string().min(1).max(80),
    roomId: z.string().min(1).max(80),
    recordedAt: z.iso.datetime(),
    temperatureC: z.number().min(-10).max(60),
    humidityPct: z.number().min(0).max(100),
    motionDetected: z.boolean(),
    batteryPct: z.number().min(0).max(100).optional(),
  })
  .strict();
export type TelemetryPayload = z.infer<typeof telemetrySchema>;
export interface Telemetry extends Entity, TelemetryPayload {
  kind: "telemetry";
  receivedAt: string;
}
export interface Latest extends Entity {
  kind: "latest";
  deviceId: string;
  roomId: string;
  sample: TelemetryPayload;
  receivedAt: string;
  consecutiveHot: number;
  lastAlertAt?: string;
  alert: boolean;
}
export interface Notification extends Entity {
  kind: "notifications";
  userId: string;
  title: string;
  summary: string;
  target: string;
  readAt?: string;
}
export interface Outbox extends Entity {
  kind: "outbox";
  summary: string;
  status: "PENDING" | "PROCESSING" | "SENT" | "SIMULATED" | "FAILED";
  attempts: number;
  nextAttemptAt: string;
  lastError?: string;
  publishedAt?: string;
}
export interface Audit extends Entity {
  kind: "audit";
  actorId: string;
  action: string;
  targetId: string;
  requestId: string;
  reason?: string;
}
export interface CampusEvent extends Entity {
  kind: "events";
  title: string;
  description: string;
  venue: string;
  startAt: string;
  endAt: string;
  capacity: number;
  count: number;
  state: "DRAFT" | "PUBLISHED" | "CANCELLED";
  category: string;
}
export interface Registration extends Entity {
  kind: "registrations";
  eventId: string;
  userId: string;
  status: "REGISTERED" | "CANCELLED";
}

export const bookingSchema = z
  .object({
    roomId: z.string().min(1).max(100),
    startAt: z.iso.datetime(),
    endAt: z.iso.datetime(),
    purpose: z.string().trim().min(5).max(300),
    count: z.number().int().min(1).max(1000),
  })
  .strict();
export const versionSchema = z
  .object({
    version: z.number().int().positive(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();
export const sessionSchema = z
  .object({
    courseId: z.string().min(1).max(100),
    durationMinutes: z.number().int().min(1).max(120).default(15),
  })
  .strict();
export const ticketSchema = z
  .object({
    roomId: z.string().min(1).max(100),
    title: z.string().trim().min(5).max(120),
    description: z.string().trim().min(10).max(2000),
    category: z.enum(["ELECTRICAL", "FURNITURE", "NETWORK", "AC", "OTHER"]),
    severity: z.enum(["LOW", "MEDIUM", "HIGH"]),
  })
  .strict();
export const attachmentSchema = z
  .object({
    mime: z.enum(["image/jpeg", "image/png"]),
    size: z
      .number()
      .int()
      .positive()
      .max(5 * 1024 * 1024),
  })
  .strict();
export const correctionSchema = z
  .object({
    status: z.enum(["PRESENT", "ABSENT", "EXCUSED"]),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();
export const eventSchema = z
  .object({
    title: z.string().trim().min(5).max(150),
    description: z.string().trim().min(10).max(2000),
    venue: z.string().trim().min(2).max(150),
    startAt: z.iso.datetime(),
    endAt: z.iso.datetime(),
    capacity: z.number().int().min(1).max(10000),
    category: z.string().trim().min(2).max(40),
    state: z.enum(["DRAFT", "PUBLISHED", "CANCELLED"]),
  })
  .strict();
export const roomSchema = z
  .object({
    label: z.string().trim().min(3).max(100),
    code: z.string().trim().min(2).max(30),
    building: z.string().trim().min(2).max(80),
    floor: z.string().trim().max(20),
    capacity: z.number().int().positive().max(1000),
    features: z.array(z.string().trim().min(1).max(50)).max(15),
    active: z.boolean(),
    category: z.string().trim().min(2).max(40),
    description: z.string().trim().min(5).max(500),
  })
  .strict();

export function canTeach(user: User, course: Course) {
  return (
    user.role === "Admin" ||
    (user.role === "Lecturer" && course.lecturerId === user.id)
  );
}
export function freshness(
  recordedAt: string | undefined,
  now = Date.now(),
): "FRESH" | "STALE" | "OFFLINE" | "UNAVAILABLE" {
  if (!recordedAt) return "UNAVAILABLE";
  const age = (now - Date.parse(recordedAt)) / 1000;
  return age >= 600 ? "OFFLINE" : age >= 180 ? "STALE" : "FRESH";
}
export const labels: Record<string, string> = {
  Student: "Mahasiswa",
  Lecturer: "Dosen",
  Admin: "Administrator",
  PENDING: "Menunggu persetujuan",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
  OPEN: "Terbuka",
  CLOSED: "Ditutup",
  IN_PROGRESS: "Ditangani",
  RESOLVED: "Selesai diperbaiki",
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
  FRESH: "Data terkini",
  STALE: "Data terlambat",
  OFFLINE: "Offline",
  UNAVAILABLE: "Belum ada data",
  PRESENT: "Hadir",
  ABSENT: "Tidak hadir",
  EXCUSED: "Izin",
  PUBLISHED: "Dipublikasikan",
  DRAFT: "Draf",
  REGISTERED: "Terdaftar",
  SIMULATED: "Simulasi",
  NOT_CONFIGURED: "Belum dikonfigurasi",
  CONFIGURED_UNVERIFIED: "Belum diverifikasi",
};
export const wibDate = (
  value: string | Date,
  options: Intl.DateTimeFormatOptions = {},
) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options,
  }).format(new Date(value));
export const wibTime = (value: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
export const wibDay = (date: Date = new Date()) =>
  new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 10);
export function bookingSlots(startAt: string, endAt: string) {
  const slots: string[] = [];
  for (let t = Date.parse(startAt); t < Date.parse(endAt); t += 1800000)
    slots.push(new Date(t).toISOString());
  return slots;
}
