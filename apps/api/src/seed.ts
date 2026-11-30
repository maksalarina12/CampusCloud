import type { Store, Write } from "./repositories/store.js";
import { put } from "./repositories/store.js";
import { Domain } from "./domain/context.js";
import {
  bookingSlots,
  type User,
  type Room,
  type Course,
  type Enrollment,
  type Booking,
  type Lock,
  type Device,
  type Telemetry,
  type Latest,
  type Ticket,
  type Notification,
  type CampusEvent,
} from "@campuscloud/shared";

export async function seed(store: Store, clock: () => number = Date.now) {
  const d = new Domain(store, clock);
  const future = (days: number, h: number) => {
    const x = new Date(clock() + days * 86400000 + 7 * 3600000)
      .toISOString()
      .slice(0, 10);
    return new Date(
      `${x}T${String(h).padStart(2, "0")}:00:00+07:00`,
    ).toISOString();
  };
  const users: User[] = [
    {
      ...d.base("users", "student-ayu"),
      displayName: "Ayu Pratama",
      role: "Student",
      campusId: "usk",
      email: "a***@example.invalid",
      scope1: "Student",
    },
    {
      ...d.base("users", "student-rizki"),
      displayName: "Rizki Fadli",
      role: "Student",
      campusId: "usk",
      email: "r***@example.invalid",
      scope1: "Student",
    },
    {
      ...d.base("users", "lecturer-nadia"),
      displayName: "Dr. Nadia Rahman",
      role: "Lecturer",
      campusId: "usk",
      email: "n***@example.invalid",
      scope1: "Lecturer",
    },
    {
      ...d.base("users", "lecturer-bima"),
      displayName: "Dr. Bima Putra",
      role: "Lecturer",
      campusId: "usk",
      email: "b***@example.invalid",
      scope1: "Lecturer",
    },
    {
      ...d.base("users", "admin-sarah"),
      displayName: "Sarah Putri",
      role: "Admin",
      campusId: "usk",
      email: "s***@example.invalid",
      scope1: "Admin",
    },
  ];
  const rooms: Room[] = [
    {
      ...d.base("rooms", "lab-iot"),
      label: "Laboratorium Internet of Things",
      code: "TK · 201",
      building: "Gedung Teknik Komputer",
      floor: "Lantai 2",
      capacity: 32,
      category: "Laboratorium",
      features: ["Wi-Fi", "Proyektor", "AC", "Kit ESP32"],
      active: true,
      description:
        "Ruang eksplorasi perangkat terhubung, embedded system, dan praktikum IoT.",
    },
    {
      ...d.base("rooms", "lab-jaringan"),
      label: "Laboratorium Jaringan",
      code: "TK · 202",
      building: "Gedung Teknik Komputer",
      floor: "Lantai 2",
      capacity: 28,
      category: "Laboratorium",
      features: ["Wi-Fi", "Proyektor", "AC", "Router & switch"],
      active: true,
      description:
        "Praktikum jaringan komputer dengan workstation dan perangkat jaringan.",
    },
    {
      ...d.base("rooms", "ruang-kolaborasi"),
      label: "Ruang Kolaborasi",
      code: "TK · 105",
      building: "Gedung Teknik Komputer",
      floor: "Lantai 1",
      capacity: 12,
      category: "Diskusi",
      features: ["Wi-Fi", "Whiteboard", "AC"],
      active: true,
      description: "Ruang diskusi kelompok kecil dan kolaborasi lintas tim.",
    },
    {
      ...d.base("rooms", "aula-teknik"),
      label: "Aula Fakultas Teknik",
      code: "FT · 301",
      building: "Gedung Fakultas Teknik",
      floor: "Lantai 3",
      capacity: 120,
      category: "Auditorium",
      features: ["Wi-Fi", "Proyektor", "AC", "Sound system"],
      active: true,
      description:
        "Seminar, kuliah tamu, dan kegiatan akademik dengan kapasitas besar.",
    },
    {
      ...d.base("rooms", "kelas-104"),
      label: "Ruang Kuliah 104",
      code: "FT · 104",
      building: "Gedung Fakultas Teknik",
      floor: "Lantai 1",
      capacity: 40,
      category: "Ruang kelas",
      features: ["Proyektor", "Whiteboard", "AC"],
      active: true,
      description: "Ruang perkuliahan dan presentasi akademik.",
    },
  ];
  const courses: Course[] = [
    {
      ...d.base("courses", "course-iot"),
      name: "Internet of Things",
      code: "TKT 401",
      lecturerId: "lecturer-nadia",
      term: "Ganjil 2026/2027",
      scope1: "lecturer-nadia",
    },
    {
      ...d.base("courses", "course-cloud"),
      name: "Komputasi Awan",
      code: "TKT 403",
      lecturerId: "lecturer-nadia",
      term: "Ganjil 2026/2027",
      scope1: "lecturer-nadia",
    },
    {
      ...d.base("courses", "course-network"),
      name: "Jaringan Komputer",
      code: "TKT 301",
      lecturerId: "lecturer-bima",
      term: "Ganjil 2026/2027",
      scope1: "lecturer-bima",
    },
  ];
  const enrollments: Enrollment[] = ["student-ayu", "student-rizki"].flatMap(
    (studentId) =>
      ["course-iot", "course-cloud"].map((courseId) => ({
        ...d.base("enrollments", `${courseId}:${studentId}`),
        courseId,
        studentId,
        scope1: courseId,
        scope2: studentId,
      })),
  );
  const bookings: Booking[] = [
    {
      ...d.base("bookings", "booking-seed-1"),
      roomId: "lab-iot",
      requesterId: "student-ayu",
      requesterName: "Ayu Pratama",
      startAt: future(1, 9),
      endAt: future(1, 11),
      purpose: "Praktikum sensor & embedded system",
      count: 24,
      status: "APPROVED",
      scope1: "lab-iot",
      sort1: future(1, 9),
      scope2: "student-ayu",
      sort2: future(1, 9),
    },
    {
      ...d.base("bookings", "booking-seed-2"),
      roomId: "ruang-kolaborasi",
      requesterId: "student-rizki",
      requesterName: "Rizki Fadli",
      startAt: future(1, 13),
      endAt: future(1, 15),
      purpose: "Diskusi rancangan proyek akhir",
      count: 6,
      status: "PENDING",
      scope1: "ruang-kolaborasi",
      sort1: future(1, 13),
      scope2: "student-rizki",
      sort2: future(1, 13),
    },
    {
      ...d.base("bookings", "booking-seed-3"),
      roomId: "lab-jaringan",
      requesterId: "lecturer-nadia",
      requesterName: "Dr. Nadia Rahman",
      startAt: future(2, 10),
      endAt: future(2, 12),
      purpose: "Workshop arsitektur cloud",
      count: 25,
      status: "PENDING",
      scope1: "lab-jaringan",
      sort1: future(2, 10),
      scope2: "lecturer-nadia",
      sort2: future(2, 10),
    },
  ];
  const devices: Device[] = rooms.slice(0, 3).map((r, i) => ({
    ...d.base("devices", `esp32-${i + 1}`),
    roomId: r.id,
    campusId: "usk",
    label: `ESP32 · ${r.code}`,
    enabled: true,
    expectedTopic: `campuscloud/usk/${r.id}/telemetry`,
    scope1: r.id,
  }));
  const ticket: Ticket = {
    ...d.base("tickets", "ticket-seed-1"),
    roomId: "lab-jaringan",
    reporterId: "student-ayu",
    reporterName: "Ayu Pratama",
    title: "Koneksi jaringan workstation terputus",
    description:
      "Port jaringan pada meja praktikum baris kedua tidak dapat terhubung sejak sesi pagi.",
    category: "NETWORK",
    severity: "MEDIUM",
    status: "OPEN",
    scope1: "student-ayu",
    scope2: "OPEN",
  };
  const notification: Notification = {
    ...d.base("notifications", "notification-welcome"),
    userId: "student-ayu",
    title: "Selamat datang di CampusCloud",
    summary:
      "Akun, ruangan, dan semua data dalam mode ini adalah data sintetis untuk demonstrasi.",
    target: "/app/rooms",
    scope1: "student-ayu",
  };
  const event: CampusEvent = {
    ...d.base("events", "event-cloud"),
    title: "Cloud & Connected Campus",
    description:
      "Sesi berbagi rancangan cloud dan demonstrasi perangkat kampus terhubung. Acara sintetis untuk demo.",
    venue: "Aula Fakultas Teknik",
    startAt: future(7, 9),
    endAt: future(7, 12),
    capacity: 60,
    count: 0,
    category: "Seminar",
    state: "PUBLISHED",
    scope1: "PUBLISHED",
    sort1: future(7, 9),
  };
  const all = [
    ...users,
    ...rooms,
    ...courses,
    ...enrollments,
    ...devices,
    ticket,
    notification,
    event,
  ];
  let inserted = 0;
  for (const item of all)
    if (!(await store.get(item.kind, item.id))) {
      await store.transact([put(item)]);
      inserted++;
    }
  for (const b of bookings)
    if (!(await store.get("bookings", b.id))) {
      const writes: Write[] = [put(b)];
      if (b.status === "APPROVED")
        for (const slot of bookingSlots(b.startAt, b.endAt)) {
          const lock: Lock = {
            ...d.base("locks", `${b.roomId}:${slot}`),
            roomId: b.roomId,
            bookingId: b.id,
            slotStartAt: slot,
            scope1: b.roomId,
            sort1: slot,
          };
          writes.push(put(lock));
        }
      await store.transact(writes);
      inserted++;
    }
  // Seed historical samples once only. Never refresh last-seen on a server restart.
  for (const [i, device] of devices.entries())
    if (!(await store.get("seedMarkers", `telemetry:${device.id}`))) {
      const samples: Telemetry[] = [];
      for (let j = 0; j < 12; j++) {
        const recordedAt = new Date(
          clock() -
            (11 - j) * 60000 -
            (i === 1 ? 700000 : i === 2 ? 240000 : 20000),
        ).toISOString();
        samples.push({
          ...d.base("telemetry", `seed:${device.id}:${j}`),
          schemaVersion: 1,
          messageId: `00000000-0000-4000-8000-${String(i * 100 + j).padStart(12, "0")}`,
          deviceId: device.id,
          roomId: device.roomId,
          recordedAt,
          receivedAt: recordedAt,
          temperatureC: 26.5 + i + Math.sin(j / 2) * 0.7,
          humidityPct: 62 + Math.cos(j) * 3,
          motionDetected: i === 0,
          batteryPct: 92 - i * 9,
          scope1: device.id,
          sort1: recordedAt,
          ttl: Math.floor(clock() / 1000) + 30 * 86400,
        });
      }
      const last = samples.at(-1)!;
      const {
        kind: _kind,
        id: _id,
        version: _v,
        createdAt: _c,
        updatedAt: _u,
        scope1: _s,
        sort1: _t,
        ttl: _ttl,
        receivedAt,
        ...payload
      } = last;
      void [_kind, _id, _v, _c, _u, _s, _t, _ttl];
      const latest: Latest = {
        ...d.base("latest", device.id),
        deviceId: device.id,
        roomId: device.roomId,
        sample: payload,
        receivedAt,
        consecutiveHot: 0,
        alert: false,
      };
      await store.transact([
        ...samples.map((s) => put(s)),
        put(latest),
        put(d.base("seedMarkers", `telemetry:${device.id}`)),
      ]);
    }
  return { inserted };
}
