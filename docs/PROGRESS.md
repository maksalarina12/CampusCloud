# Progres dan backlog

Status penutupan implementasi lokal: **30 November 2026**. Kedua spesifikasi root sudah dibaca penuh dan menjadi authority produk. **MVP lokal persisten selesai dan teruji; integrasi cloud aktual tetap BLOCKED, 0/9 verified.** COMPLETE lokal bukan klaim production-ready atau seluruh P1 selesai.

## Milestone

| Fase | Status | Bukti |
|---|---|---|
| 0 — Foundation | COMPLETE lokal | npm workspaces, pinned lockfile, shared Zod, design contract, signed local identities, SQLite |
| 1 — Booking | COMPLETE lokal | Rooms/availability, conditional slot locks, idempotency, notifications; HTTP concurrency dan refresh/restart tests |
| 2 — Attendance/facilities | COMPLETE lokal | QR/manual/scanner UI, enrollment/ownership, correction audit; private validated images/history; integration + browser |
| 3 — IoT | COMPLETE lokal | Persisted telemetry/latest, mapping/dedupe/order/freshness/alerts; lima bounded CLI patterns dan charts |
| 4 — AWS readiness | COMPLETE scaffold; BLOCKED runtime | DynamoDB/Cognito/S3/SNS roots, API/IoT/outbox handlers, SAM/EC2/IoT templates, setup/security/cost/evidence docs; local cfn-lint/contracts/artifacts PASS |
| 5 — P1/hardening | PARTIAL scope; COMPLETE local verification | Events/detail/edit/registration/CSV, responsive/keyboard/selected axe, CI definition; broader P1 backlog below |

## P0/P1 requirement status

| Requirement | Status | Jalur/bukti |
|---|---|---|
| Landing, login tiga role, RBAC, dashboard | COMPLETE lokal | `/`, `/login`, `/app`; AUTH-01–05, AWS bundle separation |
| Directory/detail/day availability/request/approve/reject/cancel | COMPLETE lokal | `/app/rooms`, `/app/bookings`; BOOK-01–06, atomic local conflict `[200,409]` |
| Attendance sessions/rotation/check-in/history/roster/correction | COMPLETE lokal | `/app/attendance`; ATT-01–04, browser correction regression |
| Facilities + private JPG/PNG + lifecycle/history | COMPLETE lokal | `/app/facilities`; TKT-01–03, byte validation/private download |
| Monitoring/latest/history/freshness/alert/simulator | COMPLETE lokal | `/app/iot`; IOT-01–05, smoke seluruh patterns |
| In-app notifications + simulated outbox | COMPLETE lokal | `/app/notifications`, `/app/system`; NOT-01/02 dan smoke |
| Room/course/enrollment/device administration | COMPLETE documented seed/admin alternative; UI PARTIAL | `seed.ts`, gated `scripts/aws-seed.ts`, `AWS_SETUP.md`; device state UI tersedia, bukan full CRUD semua entity |
| Audit dan honest system integration status | COMPLETE lokal | `/app/audit`, `/app/system`; sembilan SIMULATED local cards |
| Persistence, API contract, deployment/security/cleanup docs | COMPLETE lokal/scaffold | Process-restart smoke, OpenAPI 48 paths/54 operations, dokumen di `docs/` |
| Real SNS/Cognito/DynamoDB/S3/IoT/CloudWatch/EC2/API Gateway/Lambda | BLOCKED | [AWS_EVIDENCE.md](AWS_EVIDENCE.md), belum akses akun/kelayakan Free Tier |
| P1 events creation/edit/publication/detail/register/cancel/capacity | COMPLETE lokal | `/app/events`; EVT-01 last-seat HTTP race + full browser journey |
| P1 CSV dan selected accessibility/responsive polish | PARTIAL broader scope | Loaded/filtered rows only; selected axe/keyboard/360–1440px tests PASS |
| P1 weekly calendar/full reporting/full-dataset navigation | PENDING | Daily 30-minute agenda tersedia; weekly calendar belum ada |

## Hasil verifikasi akhir

- Run kode lengkap mulai `2026-11-30T14:18:53Z`: lint, typecheck, **20** unit/SDK/transport tests, **28** integration tests, production build, restart/simulator/outbox smoke, AWS artifact validation, infra invariants, OpenAPI, shell syntax dan cfn-lint dua template lulus.
- Browser awal **5/6**: skip-link test menekan Tab sebelum authenticated shell siap. Test diperbaiki dengan menunggu elemen halaman; assertion fokus tetap ada. Targeted test lulus lalu run lint/typecheck + seluruh **6/6** journeys lulus `14:23:15Z`–`14:24:58Z`.
- Sepuluh screenshot lokal tersimpan di `docs/evidence/`; QR/token aktif dimask. Review visual dan batas audit di [`.design/AUDIT.md`](../.design/AUDIT.md).
- Pemeriksaan deliverable/tautan/ignore rules/pola secret dan hash screenshot PASS; hasil tersimpan di `docs/evidence/final-review.json`. Scan bersifat heuristik dan tidak membuka credential/local-state yang diabaikan.
- Artifact AWS memakai URL `.synthetic.invalid`, tanpa local-login chunk/selector atau action endpoint simulator/outbox. Tiga Lambda exports dan packaged Sharp dapat dimuat/dipakai decode di Linux/x64 host tanpa invoke; bukan Amazon Linux/cloud proof.
- CI `.github/workflows/ci.yml` tersedia, belum dieksekusi GitHub Actions. Workspace awal tidak memiliki metadata Git; tidak dibuat commit atau push. Dependency/security scanner independen dan production load test belum dijalankan.
- Detail perintah, acceptance matrix, failure history dan log: [TEST_REPORT.md](TEST_REPORT.md). Prosedur demo 5–7 menit: [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

## Keputusan dan perbaikan penting

Strong point reads untuk slot menghindari salah availability karena GSI lag/list truncation; conditional transaction tetap authority. S3 seal memakai ETag + immutable ready key dan GET 60 detik. Browser attendance correction menyimpan selection per mahasiswa. Drawer mengelola fokus/Escape/restore; keyboard tests menunggu shell. HTTP v2 stage prefix dinormalisasi dan trusted gateway correlation mengganti header palsu. Nginx log tidak merekam query callback. Semua keputusan rinci ada di [DECISIONS.md](DECISIONS.md).

## Pending yang tidak menghalangi demo lokal

1. P1: weekly calendar, pagination UI lintas semua halaman, whole-dataset CSV, extended reporting dan CRUD course/enrollment/room penuh. Saat ini API cursor tersedia, UI/dashboard/CSV bounded maksimal 100; grafik 24 jam/100 sample.
2. Cloud hardening: hosted Cognito logout/revocation, actual account/IAM/TLS/service verification, Amazon Linux Lambda invocation, backup/restore, distributed rate limiting dan deployment smoke setelah izin.
3. Operations: TTL janitor SQLite, orphan-ready attachment reconciliation, tamper-evident audit dan retention policy bila memakai data nyata. Local seed/reset bukan pengganti proses produksi.
4. Evaluation: physical camera/device, browser/OS matrix, screen-reader/zoom audit, measured p95/load, usability/interview outcomes. Target bisnis/performa belum diukur.
5. P2 sengaja tidak dibangun: multi-tenancy production, payment, advanced SSO, smart lock, facial recognition, predictive AI.

## Gate cloud berikutnya

Pengguna meminta koneksi AWS dengan batas hanya yang gratis (tanpa mengaktifkan biaya/paid plan). Target akun/profil/session, region/permitted services, kelayakan free plan/credit dan recipient consent belum tersedia. AWS CLI/SAM CLI belum tersedia; pemeriksaan keberadaan konfigurasi tidak menemukan credential/config atau connector AWS. Tidak ada AWS account preflight/mutation, resource, IAM change, real MQTT atau SNS subscription. Frontend preview dan film sudah dipublikasikan di Vercel; status serta bukti ada di [FRONTEND_DEPLOYMENT.md](FRONTEND_DEPLOYMENT.md). Public documentation fetches bukan account calls.

Operator meninjau `AWS_SETUP.md`, `COST_AND_CLEANUP.md` dan daftar resource/estimate region lengkap sebelum satu approval provisioning. Pricing contoh belum menjadi total biaya regional yang disetujui. Cleanup resource/data memerlukan authorization terpisah; retained S3/DynamoDB tidak otomatis terhapus bersama stack.
