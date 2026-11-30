# CAMPUSCLOUD
## BUSINESS, PRODUCT & TECHNICAL BIBLE
**One Campus. One Connected Platform.**

Version 1.0 | 30 November 2026  
Status: concept and implementation baseline | Academic prototype  
Prepared for: CampusCloud project team, Computer Engineering, Universitas Syiah Kuala  
Document owner: CampusCloud team (Maksalmina and teammates)

> Pedoman utama untuk pengembangan produk, penjelasan bisnis, desain sistem, pengujian, dan demonstrasi proyek perkuliahan. Semua angka bisnis berikut merupakan hipotesis, bukan data pasar tervalidasi. Kampus USK adalah konteks contoh, bukan klaim kerja sama resmi.

---

## 1. Executive summary

CampusCloud adalah platform layanan kampus terintegrasi berbasis AWS untuk mengelola kehadiran, peminjaman ruangan, fasilitas, kegiatan, dan monitoring kondisi ruangan dengan IoT. Mahasiswa dan dosen tidak perlu berpindah dari satu layanan ke layanan lain; pengelola fasilitas memperoleh data operasional dan riwayat aktivitas dari satu tempat.

Produk ini memanfaatkan sembilan layanan AWS: IoT Core, Lambda, S3, DynamoDB, API Gateway, SNS, CloudWatch, Cognito, dan EC2. Integrasi ini adalah rancangan target, bukan klaim deployment yang sudah berhasil.

**Core experience:** Discover → Reserve → Attend → Monitor → Improve.

**Hero workflow:** peminjaman laboratorium dengan status aktual dari perangkat IoT, validasi bentrok jadwal, persetujuan petugas, notifikasi, dan riwayat aktivitas.

**Value proposition:** membantu kampus menggunakan fasilitas secara lebih terorganisasi, terlihat, dan dapat diaudit, sekaligus mengurangi proses manual yang tidak terhubung.

## 2. Problem statement

| Masalah | Dampak | Solusi CampusCloud |
|---|---|---|
| Peminjaman lewat chat/form terpisah | Jadwal bertabrakan, follow-up manual | Kalender dan persetujuan terpusat |
| Absensi manual | Rekap lama, duplikasi data | Sesi digital dengan QR berumur pendek |
| Kondisi ruangan tidak terlihat | Ketidaknyamanan dan respons lambat | IoT telemetry dengan status kesegaran data |
| Pelaporan kerusakan informal | Tidak jelas siapa menangani dan kapan selesai | Ticketing dan bukti foto |
| Informasi acara tersebar | Mahasiswa sulit menemukan kegiatan | Event hub dan pendaftaran |
| Pengelola tidak punya gambaran operasional | Keputusan hanya berdasarkan asumsi | Dashboard, log, laporan terukur |

### Hipotesis yang perlu divalidasi
- Pengguna ingin informasi ruang dan kegiatan dalam satu aplikasi.
- Pengelola bersedia melakukan approval digital, dengan kontrol akses yang tepat.
- Sensor suhu/kelembapan/gerak bermanfaat sebagai informasi tambahan, bukan satu-satunya penentu ketersediaan ruang.
- Implementasi cloud dapat dijalankan dalam batas izin dan kredit akun kelas.

Lakukan wawancara ringan dengan minimal 3 mahasiswa, 1 dosen dan 1 pengelola fasilitas bila tersedia. Catat alur saat ini, masalah, dan komitmen pilot; jangan mengarang hasil wawancara.

## 3. Vision, mission & principles

**Vision:** menjadi infrastruktur layanan kampus digital yang terhubung, efisien dan mudah dikembangkan.

**Mission:** menyederhanakan layanan mahasiswa dan staf; meningkatkan visibilitas fasilitas; mengintegrasikan cloud dan IoT; menjaga keamanan dan akuntabilitas data.

Prinsip:
1. Mobile-friendly, accessible, clear.
2. Transaksi fisik dan digital tetap dipisahkan: reservasi bukan bukti ruangan benar-benar kosong.
3. Cloud-native where meaningful; jangan menambah layanan hanya untuk dekorasi.
4. Privacy by design, least privilege, data sintetis untuk demo.
5. Honest demo: mode simulasi selalu berlabel; tidak mengaku terintegrasi bila belum teruji.
6. Satu codebase dan domain rules yang sama untuk mode demo dan AWS.
7. Utamakan workflow selesai daripada 20 fitur setengah jadi.

## 4. Positioning & target market

### Customer segments
- Primary user: mahasiswa, dosen, petugas operasional.
- Economic buyer (hipotesis): pengelola universitas/fakultas, unit TI, bagian sarana-prasarana.
- Beachhead: satu fakultas atau satu laboratorium; baru ekspansi ke gedung dan kampus lain.
- Secondary future: politeknik, sekolah vokasional, training center.

### Jobs to be done
- Mahasiswa: “Saya ingin memesan ruang tersedia dan tahu status permintaan tanpa menanyakan berkali-kali.”
- Dosen: “Saya ingin merekam kehadiran kelas dan melihat rekap dengan cepat.”
- Admin: “Saya ingin menghindari konflik reservasi dan menangani masalah fasilitas dengan jejak jelas.”
- Petugas laboratorium: “Saya ingin melihat kondisi terakhir perangkat dan mengetahui jika ada gangguan.”

### Alternatif yang dihadapi
Spreadsheet dan WhatsApp; sistem informasi akademik; room scheduling mandiri; facility helpdesk; platform IoT terpisah. Diferensiasi yang diusulkan ialah kombinasi workflow kampus dan telemetry yang benar-benar memengaruhi keputusan operasional, bukan klaim bahwa tidak ada kompetitor.

## 5. Business model canvas

| Block | Rancangan |
|---|---|
| Segments | Universitas, fakultas, unit sarpras, komunitas kampus |
| Value propositions | One-stop services, booking transparan, monitoring, jejak audit |
| Channels | Pilot kampus, demo fakultas, pengadaan institusional |
| Relationships | Onboarding admin, dokumentasi, pelatihan, bantuan teknis |
| Revenue | B2B SaaS per institusi, onboarding/integrasi, instalasi perangkat opsional |
| Key resources | Aplikasi, backend AWS, dokumentasi, firmware/simulator, tim |
| Key activities | Pengembangan, operasi, konfigurasi, security review, support |
| Partners | Unit TI kampus, pengelola lab, penyedia perangkat dan cloud (potensial, belum ada perjanjian) |
| Costs | Infrastruktur, pengembangan, support, perangkat, pemeliharaan |

### Monetization hypothesis (bukan fitur MVP)
- Starter: satu fakultas, kuota ruang dan pengguna.
- Campus: multi-gedung, reporting lebih lengkap.
- Enterprise: integrasi identitas, sistem akademik, SLA, audit.
- One-time fee: onboarding, setup perangkat, training.

Tidak menentukan harga sebelum wawancara dan pengukuran biaya. Pertanyaan willingness-to-pay: anggaran software per tahun, jumlah ruang, jam administratif yang dapat dihemat, kebutuhan SLA dan integrasi. Biaya infrastruktur bulanan harus dihitung dari workload aktual, region, penyimpanan, log, request dan EC2 uptime. Margin hipotetis = (pendapatan - biaya layanan langsung) / pendapatan. Jangan menjanjikan gratis selamanya atau keuntungan yang tidak diukur.

### Go-to-market
1. Demo perkuliahan dengan data sintetis.
2. Pilot terbatas 1–2 ruang dengan izin institusi.
3. Uji usability dan perbaiki workflow.
4. Evaluasi dampak vs baseline proses manual.
5. Proposal implementasi hanya jika data valid dan kebutuhan terkonfirmasi.

## 6. Scope and non-goals

### P0 — Must have (academic MVP)
- Login dan RBAC student/lecturer/admin.
- Dashboard sesuai role, global search sederhana bila relevan, navigasi mobile.
- Booking room + agenda + approval/rejection/cancel, pencegahan konflik secara atomik.
- Sesi absensi QR, enrollment sintetis, manual fallback dengan audit.
- Facility issue reporting dengan foto, status, riwayat.
- IoT room monitoring dengan last seen, chart dan simulator/perangkat.
- Notifikasi in-app serta SNS email untuk penerima demo yang sudah terverifikasi.
- Integration status/evidence, CloudWatch, setup EC2, IaC/documentation dan local demo.

### P1 — Should have
- Event hub, detail acara, daftar peserta, registrasi kapasitas.
- Export CSV yang terfilter dan hanya untuk role berizin.
- Dashboard analytics, pengelolaan room/device/course sederhana.
- Kalender mingguan, filter, integrasi dashboard dengan audit trail.

### P2 — Future product
- SSO kampus dan sinkronisasi sistem akademik.
- Multi-tenant, integrasi smart lock, QR lokasi, PWA offline terbatas, native mobile.
- Prediksi penggunaan ruangan (jika data dan validasi tersedia).
- Pembayaran, procurement, marketplace perangkat (tidak di MVP).

### Explicit non-goals
Tidak membuat ERP/SIAKAD penuh, pembayaran, pengenalan wajah, pelacakan GPS mahasiswa, monitoring rahasia, kontrol akses fisik otomatis, atau pengkajian nilai akademik dari sensor. Tidak menggunakan data pribadi nyata tanpa izin. Tidak mengganti DynamoDB/Cognito/AWS dengan layanan lain sebagai cloud target.

## 7. Roles & permission matrix

| Action | Student | Lecturer | Admin |
|---|:---:|:---:|:---:|
| View room availability/allowed room telemetry | Yes | Yes | Yes |
| Request/cancel own upcoming reservation | Yes | Yes | Yes |
| Approve/reject bookings; manage rooms | No | No | Yes |
| Check own attendance; scan token | Yes | No | No |
| Create/end attendance session | No | Own courses | Manage with audit |
| View roster & attendance | Own only | Own courses | Authorized scope |
| Report issue/view own issue | Yes | Yes | Yes |
| Triage/update/assign facility issue | No | No | Yes |
| View and join events | Yes | Yes | Yes |
| Create/edit events | No | No | Yes |
| View own notifications | Yes | Yes | Yes |
| Manage devices, audit, system evidence | No | No | Yes |

Authoritative roles berasal dari Cognito group atau signed local dev identity (development only). Backend cek kepemilikan data dan scope resource setiap request; sidebar bukan security boundary. Privilege assignment hanya lewat admin provisioning yang sah, bukan registrasi publik. Admin audit berisi tindakan, waktu, actor ID, target ID dan perubahan minimal.

## 8. Information architecture & experience

### Public
Landing, login, access denied, maintenance/unavailable state.

### Shared authenticated
Dashboard, Room Booking, Facilities, Campus Events (P1), Notifications, Settings/Profile.

### Student additional
My Attendance, My Bookings, My Reports, My Events.

### Lecturer additional
Attendance Sessions, Course Roster, Attendance Reports, My Bookings.

### Admin additional
Overview, Booking Approvals, Rooms, Facilities Queue, Courses/Users (limited), IoT Monitoring, Events Management, System & AWS, Audit.

### Core navigation
Sidebar desktop; mobile drawer/bottom navigation for primary modules. Global header: breadcrumb, campus label, notifications, profile. Always-visible demo badge when local. Error banners do not expose backend internals. All pages have loading, empty, error, permission denied, offline/stale state.

### Brand and UI
- Product name CampusCloud; tagline "One Campus. One Connected Platform."
- Visual language: modern academic operations dashboard, light editorial UI, structured density, subtle borders, strong legibility; default light mode with optional dark if polished.
- Palette proposal: ink #142033, deep navy #102844, blue #2563EB, canvas #F5F7FA, card #FFFFFF, success #15803D, warning #B45309, error #B91C1C. WCAG AA contrast verify; color never sole status indicator.
- Typography Inter or system sans; 8px spacing system, 12px radius, restrained shadow, consistent icons (Lucide).
- Use real semantic content, sample fictional room data, floor/room imagery only if licensed or original; no external broken images. No generic gradient blobs, fake charts, or copying proprietary dashboards.
- Indonesia-first UI; English service labels acceptable. Dates displayed Asia/Jakarta (WIB), persisted UTC. Responsive from 360px; keyboard accessible dialogs, focus, form labels and reduced motion.

## 9. Detailed product workflows

### 9.1 Smart Room Booking (hero)
1. Browse rooms with capacity, facilities, booking timeline, sensor status (healthy/stale/offline/unavailable).
2. Choose date, 30-minute grid, purpose, participant count.
3. Request: validate eligible role, room active, capacity, future start, working hours (configurable demo 08:00–18:00 WIB), duration 30–240 minutes, same local day.
4. Persist PENDING. Multiple pending requests may overlap; status label explains not reserved yet.
5. Admin approve with atomic lock creation for every 30-minute slot. Exactly one conflicting approval succeeds. Reject if unavailable. Do not trust check-then-write or GSI for locking.
6. Approval commits booking and in-app notification/outbox; SNS publish asynchronously or via explicit bounded retry. No real email in local mode; retry does not roll back approval.
7. Cancel before start: conditional update and release only own slot locks atomically. Rejection leaves no locks.
8. Calendar and dashboard update; distinguish booked/unbooked from sensor movement.
9. Upcoming/past are derived from start/end, not arbitrary editable statuses.

State machine: PENDING → APPROVED / REJECTED / CANCELLED; APPROVED → CANCELLED (before start); historical completion derived. Approval cannot be repeated; idempotency safeguards retries. End is exclusive [start,end), adjacent bookings allowed.

Acceptance: two parallel approvals for same slot → one 200, one 409; refresh persists both statuses; cancel frees locks; unauthorized approve 403; capacity and invalid interval rejected.

### 9.2 Smart Attendance
Lecturer selects course and opens session with configurable window (demo 15 min). Authenticated lecturer generates rotating signed QR payload: session ID, expiry (e.g. 60 sec), random nonce; no PII in QR. Token signature validated backend, session open, time window, enrollment. Student scans with camera or enters equivalent short-lived token, sees confirmed result; duplicate deterministic key sessionId#studentId. Session closed after window or lecturer action. Manual correction requires lecturer ownership/admin scope, reason and audit. QR does not prove physical presence; token sharing is a known limitation. Avoid claiming anti-cheat certification.

### 9.3 Facilities
Student/dosen choose room/category, describe problem, optionally upload image. Ticket status OPEN → IN_PROGRESS → RESOLVED → CLOSED (admin); reporter sees history. Optional REOPEN admin action with reason. Severity low/medium/high; emergency message directs to applicable campus channel, not automatically claiming emergency response.
Private attachments: request scoped S3 upload authorization with generated object key, size/type; verify object exists and allowed metadata before finalize; never store public URL as auth. Download requires authorized ticket access. Limit JPG/PNG up to 5 MB, check actual bytes or quarantine; reject executable/HTML/SVG. Local storage uses safe names and same authorization. Remove orphan uploads periodically with lifecycle policy if configured.

### 9.4 IoT Monitoring
One ESP32 + DHT22 + optional PIR, or Python publisher. Publish MQTT over TLS with device-specific certificate/policy to campuscloud/{campusId}/{roomId}/telemetry. JSON fields: schemaVersion, messageId, deviceId, roomId, recordedAt (UTC ISO), temperatureC, humidityPct, motionDetected, optional batteryPct. Payload validates identity and ranges; topic/device mapping checked. Backend sets receivedAt using server time; ignores invalid messages, deduplicates by messageId, handles out-of-order events, stores history and latest separately.
- Demo sample every 60 seconds; last seen older than 180 seconds = stale, 600 seconds = offline (configurable).
- No motion is not evidence that room is vacant. Missing readings shown as unavailable, never zero.
- Illustrative temperature alert >30°C for 2 consecutive fresh samples; cooldown 15 min, one event per incident. Configurable; not a safety-critical engineering certification.
- Graph history 24h paginated/downsampled; live UI polls ~15–30 sec when visible, backoff when offline; pause hidden tab. No real-time claim unless tested.
- Reject tenant/topic mismatch, invalid timestamps, out-of-range values, duplicates; restrict device topic policy.

### 9.5 Events (P1)
Admin creates event title, description, venue, start/end, capacity, optional poster. Student/lecturer browses/filter registers, cancels own registration before start. Conditional/transactional capacity update and unique registration; no overbooking. Published vs draft statuses; past events read-only. If capacity full return 409 with actionable feedback.

### 9.6 Notifications
In-app list is authoritative; unread count and mark-as-read ownership. Booking decisions, issue status, event updates, IoT alerts for relevant admin. Delivery event recorded independently of business record. SNS email demo topic subscribes only consenting team recipient(s) and includes non-sensitive summary; don't broadcast personal attendance, IDs, or other users' booking details. For personal delivery in production use dedicated recipient routing/notification service after privacy review; SNS publish success not proof mailbox received. Confirm SNS email subscription manually.

## 10. AWS architecture

Target: EC2-hosted static React SPA, API Gateway HTTP API (REST-style endpoints), Lambda domain handlers, DynamoDB persistence. Cognito managed login/public app client with authorization code + PKCE (no frontend secret). CloudWatch traces/logs and alarms. IoT Rules forward telemetry to Lambda. S3 for private user attachments. SNS for consenting demo ops email.
EC2 is intentionally used for web hosting to demonstrate the required compute service; serverless hosting could replace EC2 in a future optimized architecture.

```mermaid
flowchart LR
    U[Student / Lecturer / Admin] -->|HTTPS| EC2[EC2 / Nginx / React SPA]
    U -->|Login PKCE| COG[Cognito User Pool]
    U -->|Access token| API[API Gateway HTTP API]
    COG -. JWT authorizer .-> API
    API --> L[Lambda API handlers]
    L --> DB[(DynamoDB)]
    L -->|Presigned upload / authorized download| S3[(Private S3)]
    U -->|Scoped presigned URL| S3
    L --> SNS[SNS demo notifications]
    D[ESP32 or Python publisher] -->|MQTT TLS mTLS| IOT[AWS IoT Core]
    IOT -->|IoT Rule| T[Lambda ingestion]
    T --> DB
    T --> SNS
    API -. logs .-> CW[CloudWatch]
    L -. logs / metrics .-> CW
    T -. logs / metrics .-> CW
    IOT -. logs .-> CW
    EC2 -. metrics / configured logs .-> CW
```

| Service | Concrete responsibility | Demo proof |
|---|---|---|
| AWS IoT Core | Thing registrations, MQTT certificates, IoT Rule | MQTT test client shows message and rule delivers |
| Lambda | API, booking transactions, QR validation, telemetry; notification processing | Invoke requests + correlated logs |
| Amazon S3 | Private attachments | Object appears, anonymous request denied |
| DynamoDB | Operational entities and locks, telemetry | Real persisted item and transaction conflict |
| API Gateway | HTTP routes, JWT auth, CORS, throttling | HTTPS endpoint and invalid token 401 |
| SNS | Demo email topic/alerts | Confirmed subscription, message publish, received email if verified |
| CloudWatch | Metrics/logs/alarms and ops monitoring | Request correlation ID, visible errors/metrics |
| Cognito | User pool, three groups, login and access token | login and claims validated; RBAC 403 |
| EC2 | Nginx, compiled frontend, HTTPS via approved domain/certificate | Instance running, deployed URL accessible |

Do not mark an integration complete from IaC alone. Report provisioned vs tested vs restricted by permissions separately.
Additional AWS IAM/CloudFormation are supporting infrastructure, not substitutes for the nine required services.

## 11. Data model & access patterns

Use DynamoDB multiple tables for readability in student project; a single-table optimization is not mandated. All tables prefixed by project/stage. ID strings are UUID/ULID except deterministic composite keys. Store server timestamps UTC. Add indexes only for explicit access patterns; query partition keys, paginate and cap. Small bounded demo scans may be documented for admin lists only; never scan for availability locking. Stage-scoped datasets; campusId checked (single campus MVP, not multi-tenant claim).

| Table | Primary key | Key attributes and access patterns |
|---|---|---|
| Users | userId (Cognito sub in AWS) | role mirror, displayName, masked email, campusId; no passwords |
| Rooms | roomId | building, label, capacity, features, active, deviceId |
| Bookings | bookingId | roomId, requesterId, startAt, endAt, purpose, count, status, version; GSIs roomId/startAt and requesterId/startAt; admin status/createdAt index |
| BookingLocks | roomId + slotStartAt | bookingId; atomic Put conditions attribute_not_exists; release conditional on same bookingId |
| Courses | courseId | name, lecturerId, code, term; lecturer index |
| Enrollments | courseId + studentId | membership; student index |
| Sessions | sessionId | courseId, lecturerId, openUntil, status; course/time index |
| Attendance | sessionId + studentId | checkedAt, status, method, audit ref; student/time index |
| Tickets | ticketId | roomId, reporterId, severity, status, attachment keys, assignment, version; reporter/time, status/time index |
| TicketHistory | ticketId + eventId | actor, prior/new status, reason, timestamp |
| Devices | deviceId | roomId binding, enabled, expected topic, telemetry settings |
| Telemetry | deviceId + recordedAt#messageId | temperature, humidity, motion, receivedAt; TTL for history retention |
| TelemetryLatest | deviceId | latest validated sample, lastSeen, alert state; conditional timestamp updates |
| Events (P1) | eventId | venue, time, capacity, count, state |
| EventRegistrations (P1) | eventId + userId | registeredAt, status, optional user/time index |
| Notifications | userId + notificationId | type, summary, target, createdAt, readAt; query latest |
| Outbox | eventId | type, sanitized payload, status, attempts, nextAttemptAt; status/due index |
| Audit | entityKey + eventId | actorId, action, timestamp, requestId, minimal metadata |

Idempotency: deterministic attendance key; booking request client idempotency key scoped to actor or unique operation ID; approval transaction conditional on current PENDING/version; dedupe telemetry with device/message control, not only timestamp. Event registration transaction unique participant + capacity bound. Outbox retries may deliver duplicates; handle at-least-once and disclose limitation. Data retention proposal: telemetry 7–30 days, logs 7 days for demo, attachments orphan expiry; academic records retained only as agreed. DynamoDB TTL eventual, not a precise deletion event; never use it to decide lock availability.

## 12. API design

Prefix /v1. JSON request/response; UTC ISO strings; cursor pagination (opaque, query-bound), limit 1–100. Auth Bearer access token. Validated body/path/query. Consistent response {data, meta?} and {error:{code,message,requestId,fieldErrors?}}. Status codes 200,201,204,400,401,403,404,409,413,429,500/503. Do not leak stack traces. Health endpoint sanitized.

| Method | Endpoint | Access |
|---|---|---|
| GET | /health | minimal public health, no details |
| GET | /me, /dashboard | authenticated |
| GET | /rooms, /rooms/:id, /rooms/:id/availability | authenticated |
| POST/PATCH | /rooms, /rooms/:id | admin |
| POST | /bookings | student/lecturer/admin |
| GET | /bookings/mine, /bookings/:id | own/admin |
| GET | /admin/bookings | admin |
| POST | /bookings/:id/approve, /reject, /cancel | approve/reject admin, cancel owner/admin |
| GET | /courses | scoped |
| POST | /attendance/sessions | lecturer own/admin |
| POST | /attendance/sessions/:id/token, /close | lecturer own/admin |
| POST | /attendance/check-in | enrolled student |
| GET | /attendance/me, /attendance/sessions/:id/roster | scoped |
| PATCH | /attendance/sessions/:id/records/:studentId | owner lecturer/admin + reason |
| POST | /tickets, /tickets/:id/attachments/presign, /attachments/complete | reporter/admin + resource scope |
| GET | /tickets/mine, /tickets/:id, /tickets/:id/attachments/:key | scoped |
| GET | /admin/tickets | admin |
| PATCH | /tickets/:id/status | admin |
| GET | /rooms/:id/telemetry/latest, /history | authenticated allowed room |
| GET | /admin/devices, /admin/system, /admin/audit | admin |
| GET/PATCH | /notifications, /notifications/:id/read | own |
| GET/POST/PATCH | /events, /events/:id, /events/:id/register, /events/:id/cancel | P1, admin mutations except own registration |

Exact API contract and OpenAPI specification live in repository; naming and response schemas must be consistent. IoT ingestion not an unauthenticated public browser API in cloud. Local simulator route is excluded from AWS deployment.

## 13. Security, privacy & resilience

Threats and controls:
- Broken object authorization → server-side role and resource scope checks, tests for ID swapping.
- Token theft → HTTPS, PKCE, exact redirect URLs, no credentials/secret in client bundle or logs; avoid long-lived token storage where SDK allows; revoke/expire sessions.
- Privilege escalation → no self-service role assignment; signed JWT claims plus resource validation.
- Replay/duplicate → idempotency, QR expiry, unique attend record, conditional transactions.
- Fake device → certificates per device, narrow topic policy and binding, revoke compromised cert.
- Malicious uploads → block public access, scoped presigned upload, validation, strict max size, authorized download only, safe content disposition.
- Load/cost abuse → API throttling, request limits, polling interval, reserved concurrency where appropriate, bounded retries.
- Stale sensor / connectivity → freshness badge; hide false availability claims; retries with backoff.
- Failures after commit → outbox/retry/manual recovery; show status honestly.
- Cross-origin → exact allowed origins; no wildcard with credentials.
- AWS credentials → IAM roles/temporary credentials, no root keys, no hardcoded keys, secrets ignored; do not dump env/credential files into logs or AI context.
- Audit and minimization → obscure IDs on public outputs, do not log full JWT/QR or personal data; not a production compliance claim.

Backups and recovery: document DynamoDB recovery/backup optional if permitted and budgeted, IaC rebuild, seeded local reset only by explicit command, restore test with synthetic data. Use no real student identities in public demo.

## 14. Operational & financial safety

Before any resource creation:
1. Confirm account owner, AWS Academy/Learner Lab access, permitted region, credits/end date/allowed services, and IAM permissions. Service availability cannot be assumed.
2. Use read-only preflight and list missing prerequisites; no secret disclosure.
3. Select one allowed region; prefix names and tags Project=CampusCloud, Environment=demo, Owner=team.
4. Generate deployment plan and cost estimate using current AWS pricing, workload and account constraints.
5. Obtain explicit authorization for billable deployment and domain changes. Budget alerts are not a hard cap; cloud costs may continue.
6. Prefer minimal EC2 class available under account constraints, no NAT gateway, no unnecessary load balancer, small disk, restrictive security group, no public SSH unless restricted and approved; prefer SSM when available.
7. DynamoDB on-demand for demo, low-volume telemetry, log retention ~7 days, S3 lifecycle orphan cleanup, bounded notifications, automatic local simulation stop.
8. Ensure HTTPS for cloud login and access; never pass credentials over HTTP. If no suitable hostname/cert, document blocked HTTPS deployment and use localhost secure dev flow or approved TLS solution.
9. Stop demo services after presentation; stopped EC2 may still incur related EBS/IP charges. Review all deployed resources, delete only tagged stack after explicit approval and backup/retention review. Revoke/delete device certificates as appropriate.

No real prices are assumed in this bible. Use AWS Pricing Calculator or actual console, noting quotas and lab restrictions. No purchase, domain registration or deploy by autonomous coding agent without user authorization.

## 15. Success metrics and evaluation

Metrics below are pilot targets, not measured outcomes:
| Metric | Pilot target / method |
|---|---|
| Booking correctness | 100% conflict test cases pass; zero double-approval in stress test |
| QR attendance | Valid enrolled student succeeds; duplicate, expired, wrong course blocked |
| Task success | ≥80% of 5–10 consenting testers complete reservation unassisted |
| Usability | Median booking request <2 minutes in test session |
| System latency | Typical API p95 <1s at small demo workload; measure and report actual |
| Telemetry freshness | latest reading visible within two polling cycles after ingestion |
| Security | All permission/ownership tests pass; no open public attachment bucket |
| AWS proof | 9/9 only if every service independently evidenced; otherwise honest count |
| Cost | Actual usage within team-approved cap plan; check billing/credits regularly |

Instrumentation: anonymous event counters or server-side logs, no hidden tracking of people. Uptime claim requires observation period.

## 16. Delivery & team plan

Suggested roles (adapt to actual headcount):
- Product/UI lead: scope, design system, frontend experiences, user test.
- Backend lead: domain logic, API, data model, auth, transactions.
- Cloud/DevOps lead: IaC, deployment, IAM, CloudWatch, budget, docs.
- IoT lead: device/simulator, certificates, message schema, fault handling.
- QA/demo lead: acceptance tests, evidence, final narrative. Roles can be combined.

Milestones (approximate, not deadlines):
- M0: requirements, permissions audit, repo and UI skeleton, data contract.
- M1: shared types, local persistence, role auth, booking vertical slice + tests.
- M2: attendance and facility workflow; dashboard; notification outbox.
- M3: IoT simulator + charts and fault states; event hub if P0 stable.
- M4: AWS adapters and IaC; preflight, approval, provision permitted resources, integration tests.
- M5: mobile QA, security tests, demo rehearsal, screenshots/evidence, cleanup plan.

Definition of Done: documented, real data persisted in selected mode, role checked server side, errors handled, test passing with command evidence, build clean, no credentials in repo, demo evidence and limitations recorded.

## 17. Pitch & live demo (5–7 minutes)

0:00–0:45 — problem: scattered bookings, attendance and facility data. Present hero workflow.
0:45–1:15 — login as student, select lab, review availability and recent sensor values.
1:15–2:15 — request booking, switch admin, approve. Show notification and persisted booking.
2:15–2:50 — attempt overlapping approval, prove conflict; cancellation releases slot if time.
2:50–3:40 — switch lecturer, create QR session, student checks in, duplicate blocked.
3:40–4:20 — report facility issue, attach photo, admin resolves.
4:20–5:20 — publish IoT sample, show latest chart/state and alert; clearly label simulator if used.
5:20–6:30 — architecture and AWS service proof with CloudWatch logs, DynamoDB, S3, SNS, Cognito, API Gateway, EC2.
6:30–7:00 — value, measured results, limitations, next steps and responsible resource cleanup.

Prepare deterministic demo dataset; clear stale reservations by explicit local reset only. For unstable internet, use local mode, but do not claim AWS working from local demo. Save non-sensitive cloud evidence ahead of presentation only if verified. Label evidence date and environment.

### Presentation rubric
Problem 15%; functional workflows 30%; nine-service meaningful integration 25%; correctness/security 15%; UI/accessibility 10%; demo/documentation 5%. Suggested internal rubric, not official course grading.

## 18. References (official AWS documentation)

- Serverless multi-tier architectures: https://docs.aws.amazon.com/whitepapers/latest/serverless-multi-tier-architectures-api-gateway-lambda/web-application.html
- AWS IoT rules: https://docs.aws.amazon.com/iot/latest/developerguide/iot-rules.html
- HTTP API JWT authorizers: https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html
- DynamoDB transactions: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html
- S3 presigned access: https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html
- AWS budgets: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
- AWS pricing calculator: https://calculator.aws/

---

**Implementation companion:** CAMPUSCLOUD_MEGA_PROMPT.md. Treat this bible as product authority; technical decisions in companion are implementation baseline and must respect this document's security and scope.
