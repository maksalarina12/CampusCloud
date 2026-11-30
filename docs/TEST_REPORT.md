# Laporan pengujian CampusCloud

Tanggal bukti: **30 November 2026 UTC**. Lingkungan: Linux x86_64, Node 24.18.0, npm 11.16.0, Google Chrome/Playwright; data seluruhnya sintetis. Semua hasil di bawah berasal dari eksekusi lokal. Tidak ada AWS account, layanan deployed, perangkat fisik, atau pengiriman email yang diuji.

## Hasil akhir

**20 unit/adapter/transport tests + 28 HTTP/SQLite integration tests + 6 browser journeys lulus.** Smoke produksi lokal, build, artifact checks, OpenAPI, dan template checks juga lulus. Angka ini bukan persentase code coverage atau jaminan semua kombinasi workflow telah diuji.

Run lengkap pertama dimulai `2026-11-30T14:18:53Z`. Semua pemeriksaan sebelum browser lulus; browser menghasilkan 5 lulus/1 gagal pada skip-link readiness. Setelah test menunggu shell authenticated sebelum menekan Tab, test terkait lulus tersendiri, kemudian **seluruh enam browser journey**, lint dan typecheck lulus pada run `2026-11-30T14:23:15Z`–`2026-11-30T14:24:58Z`. Perubahan tersebut hanya menambah penantian kondisi halaman pada test, tanpa mengubah kode aplikasi atau melemahkan assertion fokus.

| Perintah | Hasil aktual | Cakupan/batas |
|---|---|---|
| `npm run lint` | PASS, nol warning | Diulang setelah perbaikan readiness E2E |
| `npm run typecheck` | PASS | Diulang setelah perbaikan readiness E2E |
| `npm run test` | PASS, 20 tests / 4 files | Domain, SDK contracts mocked, Lambda HTTP v2 lokal |
| `npm run test:integration` | PASS, 28 tests / 5 files | HTTP terhadap aplikasi dan SQLite nyata; AWS mode boundary memakai fixture/stub |
| `npm run build` | PASS | `dist/web`, `dist/api`, `dist/lambda`; tidak deploy |
| `npm run test:smoke` | PASS, tujuh checkpoint | Restart API produksi, lima pola simulator, outbox SIMULATED |
| `npm run artifacts:validate` | PASS | AWS frontend tanpa local selector/endpoints; tiga handler exports dan Sharp import/decode Linux x64 |
| `npm run infra:validate` | PASS | Syntax/invariant resources, auth, scoped policy dan private storage; tanpa cloud calls |
| `npm run api:validate` | PASS, 48 paths / 54 operations | Drift, schema references, cakupan rute statis |
| `bash -n infrastructure/ec2/deploy-frontend.sh` | PASS | Shell syntax saja; script tidak dijalankan pada server |
| cfn-lint 1.51.4, dua template, `ap-southeast-1` | PASS | Schema resource lokal; bukan permitted-region/preflight atau deployment proof |
| `npm run test:e2e` | PASS, 6 / 6, sekitar 1,3 menit | Chrome, satu worker; API 4101/web 5199, database sementara |

Log yang dipertahankan: [run lengkap awal, termasuk kegagalan E2E](evidence/verification-initial.log) dan [run browser/lint/typecheck setelah perbaikan](evidence/verification-browser.log). Path workspace pada salinan log diganti `${PROJECT_ROOT}`; hasil/failure tidak dihapus. Log mentah asal berada di `/tmp/opencode/campuscloud-final-verification.log` dan `/tmp/opencode/campuscloud-browser-verification.log` pada mesin verifikasi. Dokumentasi dan audit akhir diselesaikan setelah run kode di atas.

Pemeriksaan penutupan tersimpan di [final-review.json](evidence/final-review.json): 21 berkas deliverable tersedia, expected ignore rules hadir, tautan Markdown lokal valid, sepuluh screenshot dicatat SHA-256, dan tidak ada kecocokan pola access-key/private-key/JWT/GitHub-token pada teks sumber serta build yang dipindai. Ini pemeriksaan heuristik; credential/local-state yang diabaikan tidak dibuka, tidak ada klaim semua bentuk secret pasti terdeteksi, dan staging Git tidak diperiksa karena workspace tidak memiliki metadata Git.

Command cfn-lint yang digunakan pada lingkungan ini:

```bash
/tmp/opencode/campuscloud-validate/bin/cfn-lint \
  -t infrastructure/template.yaml infrastructure/ec2/template.yaml \
  -r ap-southeast-1
```

AWS CLI/SAM CLI tidak tersedia; `sam validate`/`sam build` belum dijalankan. Tidak ada asumsi hasilnya setara dengan cfn-lint atau build esbuild yang sudah dilakukan.

## Matriks acceptance

`PASS lokal` berarti assertion dijalankan pada lingkungan yang disebutkan, bukan layanan cloud. Detail kasus dan expected status dapat ditelusuri langsung ke source test.

| ID | Status | Bukti |
|---|---|---|
| AUTH-01 | PASS lokal | `booking.integration.test.ts` tiga role; login Mahasiswa/Dosen/Admin pada journeys |
| AUTH-02/03/04 | PASS lokal | Missing/forged 401, student approval 403, owner/body-injection boundary; tickets foreign attachment |
| AUTH-05 | PASS kontrak lokal | `aws.test.ts` missing essential config; execution-mode test meniadakan route lokal |
| BOOK-01/02 | PASS lokal | PENDING/idempotency, APPROVED/locks/notifikasi/outbox; browser refresh |
| BOOK-03 | PASS lokal, cloud NOT RUN | Dua approval HTTP bersamaan menghasilkan tepat `[200,409]`, tanpa partial locks/outbox |
| BOOK-04/05 | PASS lokal | Adjacent intervals, cancel hanya lock pemilik, released slot dapat disetujui lagi |
| BOOK-06 | PASS lokal | Enam parameter kasus kapasitas, lampau, grid, opening hours, beda tanggal, terlalu lama |
| ATT-01/02/03/04 | PASS lokal | Sesi, enrolled check-in, duplicate, forged/expired/rotated/closed token, wrong actor/course, correction reason/audit |
| TKT-01/02/03 | PASS lokal | Byte gambar valid/private download, legal history, foreign/forged key, metadata/invalid/oversize ditolak |
| IOT-01/02 | PASS domain lokal | Persist/dedupe/out-of-order; latest tidak mundur |
| IOT-03 | PASS lokal terbatas | Fake-clock freshness boundary pada telemetry tests, offline fixture UI; bukan menunggu sensor nyata disconnect |
| IOT-04/05 | PASS domain lokal | Dua hot sample, cooldown/stale-hot, mapping/range/time/unknown device ditolak |
| NOT-01/02 | PASS lokal | Failed publisher injected tidak undo booking, retry persisted; read/unread owner scoped |
| EVT-01 | PASS lokal | Dua request memperebutkan satu kursi, cancellation satu kali, released seat; browser admin/edit/student/CSV |
| UI-01/02 | PASS sampled lokal | 360/768/1440px terpilih; empty/error/retry/forbidden/logout, keyboard drawer/skip link; bukan semua halaman × ukuran |
| PERSIST-01 | PASS lokal | Refresh browser, independent/reopened DB, production process restart dan signing key persistence |
| AWS-01 | PASS scaffold lokal | Sembilan adapter/template responsibilities dan dokumentasi; cfn-lint/invariants/artifacts |
| AWS-02 | BLOCKED, NOT RUN | Belum ada approval/resource/account context; **0/9 cloud verified** |
| QA-01 | PASS lokal | Lint/typecheck/build dan log di atas |

Source: `apps/api/tests/booking.integration.test.ts`, `attendance.integration.test.ts`, `tickets.integration.test.ts`, `events.integration.test.ts`, `execution-mode.integration.test.ts`, `telemetry.test.ts`, `notifications.test.ts`, `aws.test.ts`, `lambda.test.ts`; `tests/e2e/journeys.spec.ts`; `scripts/smoke-local.ts`; `scripts/check-artifacts.ts`.

## Enam browser journeys dan evidence

1. Mahasiswa mengajukan reservasi → refresh → Admin menyetujui → Mahasiswa melihat status/notifikasi persisted.
2. Dosen membuka sesi/QR → mahasiswa enrolled check-in → duplicate ditolak → correction selection mahasiswa lain tidak mengubah status yang dikirim.
3. Mahasiswa membuat laporan dan PNG sintetis → Admin mengubah ke Ditangani → timeline terbaca.
4. Admin mengirim pembacaan sintetis valid → angka/grafik dari API → invalid ditolak → sembilan service cards bertanda Simulasi.
5. Admin membuat/mengedit kegiatan → mahasiswa daftar via detail → refresh → peserta/CSV admin → mahasiswa batal dan refresh.
6. Landing/dashboard, keyboard skip link, drawer mobile (focus/Escape/restore), empty search, room detail 360px, tablet directory 768px, error/retry, akses terbatas, logout.

| Screenshot pada `docs/evidence/` | Tampilan/kondisi |
|---|---|
| `landing-desktop.png` | Ilustrasi jadwal dan arsitektur berlabel, 1440px |
| `student-dashboard-desktop.png` | KPI/agendas/notifikasi dari API lokal, 1440px |
| `admin-bookings-desktop.png` | Hasil approval nyata lokal, 1440px |
| `lecturer-attendance-desktop.png` | Sesi/roster; QR dan field token **dimask magenta** oleh Playwright |
| `facility-ticket-desktop.png` | Lampiran privat dan timeline lokal, 1440px |
| `iot-monitoring-desktop.png` | Latest/history tersimpan, label simulasi/freshness/PIR, 1440px |
| `event-detail-desktop.png` | Registrasi/kursi dari server lokal, 1440px |
| `rooms-mobile-360.png` | Direktori ruangan, 360px |
| `room-detail-mobile-360.png` | Agenda/form reservasi, 360px |
| `rooms-tablet-768.png` | Direktori/filter dengan rail yang mengecil, 768px |

Seluruh screenshot menggunakan fixture atau mutation sintetis. Identitas pada screenshot adalah nama akun demo. Gambar denah adalah ilustrasi, bukan peta ruangan aktual. Trace/video/failure attachment Playwright berada dalam direktori ignored dan dapat berisi token demo: jangan bagikan tanpa review. Tidak ada token aktif pada screenshot attendance yang dibagikan.

## Aksesibilitas, desain, dan kegagalan yang diperbaiki

Axe dengan tag WCAG2 A/AA dan WCAG2.1 AA menghasilkan nol violation pada landing, dashboard mahasiswa, direktori mobile dan detail ruang mobile yang diuji. Assertion fokus menguji skip link menuju main, initial focus drawer, Escape dan fokus kembali ke trigger. Overflow halaman diuji pada direktori/detail 360px dan direktori 768px. Hasil ini **bukan sertifikasi WCAG**; screen-reader, zoom 200/400%, semua dialog/halaman, browser lain, physical keyboard/mobile dan audit manual menyeluruh belum selesai.

Run lengkap awal menemukan `Lewati navigasi` tidak focused. Failure context menunjukkan test menekan Tab saat shell autentikasi masih loading. Perbaikan menunggu `main` visible; tablet capture juga menunggu field pencarian. Assertion `toBeFocused` tetap dipertahankan. Test targeted dan full suite kemudian lulus. History ini disimpan agar run awal tidak disajikan sebagai all-green.

Audit visual mengikuti [.design/AUDIT.md](../.design/AUDIT.md): hirarki, room codes, agenda, token palette, label waktu dan mobile layout diperiksa dari screenshot. Tidak ada redesign pada penutupan verifikasi.

## Belum diuji dan batas hasil

- Sembilan layanan AWS aktual, IAM, quota, TLS deployment, credentials/session lifecycle, DynamoDB concurrent transactions, S3 anonymous/expiry nyata, MQTT TLS, SNS inbox: belum dijalankan. Mock SDK tidak membuktikan integrasi deployed.
- Lambda import/Sharp decode hanya host Linux x64, belum Amazon Linux Lambda invocation. AWS frontend `.invalid` adalah artifact test, bukan release configuration.
- Physical camera scan, ESP32/DHT22/PIR, Safari/Firefox, Windows/macOS, hosted Cognito logout/revocation dan CI remote belum diuji.
- Tidak ada measured p95/throughput/load/soak, pentest/dependency vulnerability audit independen, cloud backup/restore, user interviews, usability success/time atau adopsi institusi. Target bisnis/performa tetap hipotesis, tidak dilaporkan sebagai tercapai.
- UI/CSV/dashboard membaca halaman bounded maksimal 100; riwayat grafik 24 jam/100 sample. Full-dataset paging/export, weekly calendar, advanced reporting, course/enrollment CRUD UI, SQLite TTL janitor dan orphan-ready cleanup masih backlog.
- Sesi logout aplikasi menghapus state lokal; belum mengakhiri hosted Cognito SSO. At-least-once SNS worker berpotensi duplicate setelah crash. Tidak ada klaim cheat-proof QR atau exact occupancy PIR.

Lihat [AWS_EVIDENCE.md](AWS_EVIDENCE.md), [SECURITY.md](SECURITY.md), dan [PROGRESS.md](PROGRESS.md) sebelum memakai hasil ini untuk keputusan di luar demo lokal.
