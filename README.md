# CampusCloud

**One Campus. One Connected Platform.** Prototipe akademik layanan kampus dengan reservasi atomik, absensi QR, laporan fasilitas privat, dan monitoring ruangan. UI berbahasa Indonesia; waktu tampil WIB, data disimpan UTC.

Implementasi mengikuti `CAMPUSCLOUD_BUSINESS_BIBLE.md` dan `CAMPUSCLOUD_MEGA_PROMPT.md`. Konteks USK merupakan contoh akademik, bukan kerja sama atau integrasi sistem resmi. Semua akun, ruangan operasional, laporan, dan pembacaan awal adalah data sintetis.

**Status:** aplikasi lokal persisten dan **preview online dengan database bersama** sudah berjalan. Preview: https://campuscloud-web-20261130.vercel.app/login — pilih Mahasiswa (Ayu/Rizki), Dosen, atau Administrator tanpa membuat akun. Perubahan tersimpan di Neon PostgreSQL dan tersinkron otomatis sekitar 5 detik antarperangkat saat halaman aktif. Semua pengunjung dapat menjadi Admin; gunakan data dan foto sintetis saja. Adapter serta template sembilan layanan AWS tersedia, tetapi AWS belum terhubung atau terverifikasi. Lihat [panduan deployment](docs/FRONTEND_DEPLOYMENT.md) dan [matriks bukti AWS](docs/AWS_EVIDENCE.md).

## Jalankan lokal

Prasyarat: Node.js **24.14 atau lebih baru**, npm, Linux/macOS/Windows dengan dukungan Node SQLite. Dependensi dikunci dalam `package-lock.json`.

```bash
npm ci
cp .env.example .env
npm run dev
```

Buka **http://127.0.0.1:5173**. API: `http://127.0.0.1:4000/v1`. Gunakan `127.0.0.1` secara konsisten agar origin cocok. Tidak diperlukan akun AWS untuk mode lokal; setelah dependensi terpasang aplikasi tidak memerlukan koneksi AWS.

Di `/login`, pilih **Mahasiswa**, **Dosen**, atau **Admin**. Pilihan akun sintetis tersedia pada mode lokal dan preview bersama yang diaktifkan secara eksplisit; mode AWS tetap memakai autentikasi Cognito. Akun tambahan tersedia melalui API lokal untuk pengujian kepemilikan.

| Role lokal | ID sintetis | Alur utama |
|---|---|---|
| Mahasiswa | `student-ayu`, `student-rizki` | Minta ruangan, batalkan permintaan sendiri, check-in, laporkan fasilitas, daftar kegiatan |
| Dosen | `lecturer-nadia`, `lecturer-bima` | Reservasi, buka/tutup sesi mata kuliah sendiri, QR, roster, koreksi dengan alasan, CSV |
| Admin | `admin-sarah` | Approval, antrean fasilitas, perangkat, kegiatan/peserta, audit, status layanan |

Data otomatis disemai hanya jika belum ada; refresh dan restart tidak menghapus perubahan atau menyegarkan last-seen sensor. Penyimpanan default: `.local/campuscloud.sqlite`, `.local/attachments`, dan kunci penandatanganan `.local/signing-secret`. Direktori ini diabaikan dari source control.

```bash
npm run seed:local
# Hanya jika memang ingin membuang seluruh data sintetis default; hentikan server dahulu:
npm run reset:local -- --confirm-local-reset
```

Reset menolak mode AWS dan menolak `LOCAL_DATA_DIR` khusus. Cadangkan data sebelum reset bila ingin mempertahankan demo.

## Halaman yang berfungsi

| Path | Fungsi |
|---|---|
| `/`, `/login`, `/auth/callback` | Landing, login lokal atau Cognito PKCE sesuai build |
| `/app` | Dashboard sesuai role dari respons API |
| `/app/rooms`, `/app/rooms/:id` | Filter, detail, agenda harian 30 menit, pengajuan reservasi |
| `/app/bookings` | Reservasi sendiri atau antrean approval admin, alasan penolakan, batal, CSV |
| `/app/attendance` | Kehadiran mahasiswa; sesi, QR, roster, koreksi dan CSV untuk pengajar/admin |
| `/app/facilities`, `/app/facilities/:id` | Laporan, unggah JPG/PNG privat, unduh terotorisasi, timeline, triase |
| `/app/iot` | Perangkat, suhu/kelembapan/PIR, riwayat, freshness, simulasi lokal admin |
| `/app/events`, `/app/events/:id` | Detail, daftar/batal, kuota atomik; edit dan peserta/CSV admin |
| `/app/notifications`, `/app/settings` | Notifikasi sendiri, profil dan panduan |
| `/app/system`, `/app/audit` | Khusus admin: sembilan status layanan, outbox simulasi, jejak audit |

Reservasi `PENDING` belum mengunci ruang. Hanya persetujuan admin yang mengambil seluruh slot dalam satu transaksi. PIR mendeteksi gerakan, bukan jumlah orang atau bukti ruangan kosong. Absensi QR berumur pendek tidak membuktikan keberadaan fisik.

## Simulator dan notifikasi

Dengan API lokal berjalan:

```bash
npm run iot:simulate -- --count 2 --interval 1 --pattern normal
npm run iot:simulate -- --count 2 --interval 1 --pattern hot
npm run iot:simulate -- --count 1 --pattern invalid
npm run outbox:process
```

Default simulator berhenti setelah maksimal 10 sampel dengan interval 60 detik. Pola `no-motion` dan `disconnect` juga tersedia. Proses outbox lokal hanya menghasilkan `SIMULATED`; tidak mengirim email. Panduan MQTT TLS yang memerlukan persetujuan ada di [simulator/README.md](simulator/README.md).

## Pemeriksaan dan build

Hasil verifikasi lokal 30 November 2026: **20 unit/adapter tests, 28 integration tests, dan 6 browser journeys lulus**, bersama lint/typecheck/build, restart/simulator smoke, artifact, OpenAPI dan template checks. Rincian cakupan, failure awal yang diperbaiki, log dan hal yang belum diuji ada di [TEST_REPORT.md](docs/TEST_REPORT.md).

```bash
npm run lint
npm run typecheck
npm run test
npm run test:integration
npm run test:e2e
npm run build
npm run test:smoke
npm run infra:validate
npm run api:validate
npm run artifacts:validate
```

`test:e2e` menggunakan Google Chrome, API port 4101 dan web port 5199, serta direktori data sementara; tidak menyentuh `.local`. Jika Chrome belum ada, instal browser uji di mesin/CI yang diizinkan: `npx playwright install --with-deps chrome`. `test:smoke` membutuhkan hasil build dan port 4102 yang kosong; memeriksa restart proses API produksi, seluruh pola simulator, dan outbox lokal. Perintah ini menggunakan data sementara yang dibersihkan setelah selesai.

`npm run build` menghasilkan `dist/web`, `dist/api`, dan `dist/lambda`; perintah ini **tidak melakukan deployment**. Untuk mencoba API hasil build gunakan `npm start`, lalu jalankan `npm run dev:web` pada terminal lain. API hasil build tidak melayani SPA; target frontend cloud adalah Nginx pada EC2.

`artifacts:validate` memerlukan hasil build API dan membuat `dist/web-aws` dengan konfigurasi public `.invalid` untuk memeriksa tidak ada kode login/simulator lokal. Juga mengimpor tiga handler dan packaged Sharp di host tanpa invocation. Artefak `.invalid` hanya untuk verifikasi, bukan deployment. Template CI pada `infrastructure/ci/github-actions.yml` memuat pemeriksaan lokal tanpa credential/deployment AWS. GitHub Actions belum diaktifkan: token GitHub saat push tidak memiliki izin `workflow`. Untuk mengaktifkan nanti, salin template ke `.github/workflows/ci.yml` melalui akses yang memiliki izin tersebut; seluruh perintah tetap bisa dijalankan manual.

AWS bundle dengan Sharp harus dibangun pada Linux x86_64 yang kompatibel dengan Lambda Amazon Linux 2023. Jalankan `npm ci` di lingkungan build tersebut; jangan menyalin native dependency hasil macOS/Windows ke Lambda.

## Struktur dan dokumentasi

- `apps/web`: React, Router, Query, UI responsif, pemindai kamera dan grafik yang dimuat saat diperlukan.
- `apps/api`: domain bersama, Express, SQLite, Cognito/DynamoDB/S3/SNS, handler Lambda API/IoT/outbox.
- `packages/shared`: model, Zod, izin pengajar, slot dan format waktu.
- `infrastructure`: SAM/CloudFormation, EC2/Nginx, kebijakan/rule IoT, validasi lokal.
- [Arsitektur dan pola akses](docs/ARCHITECTURE.md), [OpenAPI](docs/openapi.yaml), [keputusan](docs/DECISIONS.md).
- [Setup AWS](docs/AWS_SETUP.md), [bukti AWS](docs/AWS_EVIDENCE.md), [keamanan](docs/SECURITY.md), [biaya/cleanup](docs/COST_AND_CLEANUP.md).
- [Hasil pengujian](docs/TEST_REPORT.md), [skenario presentasi](docs/DEMO_SCRIPT.md), [progres dan backlog](docs/PROGRESS.md), [tangkapan layar](docs/evidence/).
- [Source dan panduan video motion graphic](video/README.md): capture UI sintetis terisolasi, animasi 64 detik, musik orisinal, subtitle, dan halaman penayangan statis. Hosting video terpisah dari deployment aplikasi/backend AWS.

Preview web publik: **https://campuscloud-web-20261130.vercel.app**. Login peran langsung, reservasi/approval, absensi, laporan/foto, dan kegiatan memakai backend Vercel dengan database Neon bersama. Email dan sensor tetap simulasi; AWS belum terhubung. [Bukti dan konfigurasi deployment web](docs/FRONTEND_DEPLOYMENT.md).

Film/demo publik: **https://campuscloud-film-20261130.vercel.app**. Video 64 detik Full HD sudah dapat diputar/diunduh; [bukti deployment](video/DEPLOYMENT.md) mencatat pemeriksaan domain publik. Domain film dan frontend web terpisah; backend AWS belum di-deploy.

Belum dilakukan: deployment backend publik, pengujian transaksi di DynamoDB asli, login Cognito asli, MQTT TLS asli, pengiriman/konfirmasi SNS, pengukuran kinerja produksi, kamera pada perangkat fisik, dan wawancara pengguna. Kalender mingguan, paging UI lintas seluruh dataset, serta CRUD course/enrollment melalui UI masih backlog; proses seed/admin terdokumentasi digunakan untuk demo. Publikasi halaman film/frontend preview tidak mengubah status integrasi AWS tersebut.
