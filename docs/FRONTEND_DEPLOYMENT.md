# CampusCloud: preview bersama di Vercel

**LIVE:** https://campuscloud-web-20261130.vercel.app

## Deployment aktif: demo bersama

Sejak **30 November 2026**, web memakai **Vercel Functions + Neon PostgreSQL**, bukan lagi frontend tanpa backend. Deployment terverifikasi: `dpl_2saoTqqmUGwTXcnFmm1Yo1uYJ6QA`. Database `campuscloud-shared-demo` diprovisikan melalui integrasi Vercel pada billing plan **Free (`free_v3`)**; tidak ada upgrade berbayar atau akun/kartu baru dibuat. Hosting film tetap terpisah di https://campuscloud-film-20261130.vercel.app.

Source disimpan pada repository GitHub privat https://github.com/maksalarina12/CampusCloud. Teman dapat memakai web publik tanpa akses repository atau akun Vercel.

GitHub Actions belum aktif karena kredensial GitHub yang tersedia tidak memiliki scope `workflow`; definisi CI tetap disertakan sebagai `infrastructure/ci/github-actions.yml`. Ini tidak menghalangi deployment Vercel melalui CLI atau penggunaan preview publik. Tidak ada login atau token baru dibuat.

- Buka `/login` dan pilih **Mahasiswa Ayu**, **Mahasiswa Rizki**, **Dosen Nadia**, atau **Administrator Sarah**; tidak ada pendaftaran/password. Dua mahasiswa menggunakan identitas berbeda; pengguna yang memilih nama sama berbagi data identitas tersebut.
- Data disimpan bersama di server, sehingga perangkat/browser berbeda melihat perubahan yang sama. Query aktif diperbarui sekitar **5 detik**; ini polling, bukan koneksi realtime. Refresh atau keluar tidak menghapus data.
- Pengajuan/approval booking, absensi dosen–mahasiswa, laporan/foto, kegiatan/peserta/CSV, notifikasi dan simulator sensor memakai aturan domain yang sama dengan aplikasi lokal.
- **Semua pengunjung boleh memilih Admin**. Preview hanya untuk nama, deskripsi dan foto sintetis. Foto dibatasi 2 MiB per file dan 20 MiB total; data dibatasi 20.000 record. Ini lingkungan demo terbuka, bukan keamanan pengguna produksi.
- API `/v1/health` merespons `200` dengan `mode: shared-demo`, `storage: postgres`, `awsConnected: false`. Semua sembilan layanan AWS masih **0/9 terverifikasi**. Outbox tidak mengirim email; telemetri berasal dari simulator.

### Build dan konfigurasi aktif

```bash
npm ci
npm run typecheck
npm run lint
npm run build:preview
npm exec --yes --package=vercel@68.0.0 -- vercel deploy --prod --yes
```

`vercel.json` merutekan `/v1/*` ke function `api/index.mjs` dan route aplikasi ke SPA. `scripts/build-preview.ts` membundel backend/workspace TypeScript; Sharp tetap dependency native. Berkas function hasil build diabaikan Git. Mode lokal/SQLite dan AWS/Cognito tetap terpisah dan tidak berubah menjadi login publik.

Environment **server** Vercel: `CAMPUSCLOUD_MODE=shared-demo`, `WEB_ORIGIN=https://campuscloud-web-20261130.vercel.app`, dan `DATABASE_URL` yang disediakan integrasi Neon. Jangan menaruh URL database/token pada variabel `VITE_*`, repository, atau chat. Key signing dibuat di server dan dipertahankan pada tabel settings database. `.env*`, `.vercel`, `.local`, dan SQLite dikecualikan dari commit; environment operasional berada pada pengelola environment Vercel.

Build menetapkan `VITE_CAMPUSCLOUD_MODE=shared-demo`, `VITE_FRONTEND_PREVIEW=false`, dan `VITE_API_URL=/v1`. Untuk memindahkan ke AWS nanti, gunakan komposisi root AWS dan build/config Cognito yang sesuai; jangan mengaktifkan identitas demo publik pada AWS.

### Bukti verifikasi aktif

`scripts/verify-shared-store.ts` lulus terhadap database bersama: koneksi independen membaca data persisten, konflik membatalkan seluruh transaksi, concurrent insert memiliki satu pemenang, stale version ditolak, scope/pagination sesuai kontrak Store, dan Blob lintas koneksi serta batas 2 MiB bekerja. Record verifikasi sementara dibersihkan oleh script.

`node --import tsx scripts/verify-shared-preview.ts` lulus terhadap **URL publik tanpa login Vercel**, dengan empat browser context terpisah, pada `2026-11-30T16:57:49Z`. Script menambah data contoh sintetis; jangan diarahkan ke produksi pribadi.

- Login keempat akun tanpa kredensial, proteksi route, dan logout.
- Booking mahasiswa → approval admin → otomatis terlihat di browser mahasiswa; hasil tetap ada setelah refresh.
- Token dosen dipakai browser mahasiswa, roster terbarui otomatis, check-in duplikat ditolak.
- Laporan mahasiswa, unggah/download foto dari browser admin, perubahan status dan timeline antarbrowser.
- Kedua mahasiswa mendaftar event yang dibuat admin dan terlihat pada peserta/CSV.
- Simulator sensor dan penandaan eksplisit sembilan layanan AWS sebagai simulasi.
- Desktop dan mobile 360px tanpa horizontal overflow, nol error JavaScript, dan nol pelanggaran pada selected axe WCAG checks yang dijalankan; bukan audit aksesibilitas menyeluruh.

Bukti: `docs/evidence/shared-preview/verification.json` dan screenshot di direktori yang sama. Baseline 20 unit/adapter tests, 28 integration tests, lint/typecheck, serta build shared preview juga lulus setelah penambahan Store bersama.

## Riwayat: frontend preview sebelum backend bersama

Bagian berikut mencatat deployment lama dan proses akses AWS; bukan status web aktif di atas.

Frontend asli React CampusCloud telah dideploy pada **30 November 2026**, project `campuscloud-web-20261130`, deployment `dpl_6Cxvhvw7wNj8FSsAcoDmSfqq49Ez`. Ini berbeda dari halaman film di https://campuscloud-film-20261130.vercel.app.

Mode deployment saat itu **frontend preview**: landing tersedia, dan `/login` menjelaskan bahwa backend belum terhubung. Tidak menampilkan login Cognito palsu, akun demo publik, atau formulir password. `/app/*` dan `/auth/callback` mengarah ke halaman status login. `/v1/health` tidak ada (HTTP 404). Mode tersebut telah digantikan demo bersama di atas.

## Build dan publikasi

```bash
npm run typecheck
npm run lint
VITE_CAMPUSCLOUD_MODE=aws VITE_FRONTEND_PREVIEW=true npm exec -- vite build --config apps/web/vite.config.ts --outDir ../../dist/web-preview
```

Hanya hasil `dist/web-preview` yang disalin ke staging terpisah bersama konfigurasi `infrastructure/vercel/frontend-preview.json`. Deployment memakai Vercel CLI 68.0.0 dengan sesi terotorisasi. Root repository, `.env`, SQLite, local signing secret, credential AWS, dan node_modules tidak diunggah. File `.env.local` sementara hasil link Vercel dihapus sebelum deploy.

`VITE_FRONTEND_PREVIEW=true` memblokir helper API sebelum request jaringan; build ini juga mengecualikan modul akun demo lokal. Untuk produksi dengan AWS yang sudah diverifikasi, build ulang dengan `VITE_FRONTEND_PREVIEW=false` dan konfigurasi API/Cognito asli, serta ubah CSP, CORS, callback dan sign-out URLs sesuai origin yang disetujui. Jangan memakai CSP preview untuk aplikasi AWS penuh karena `connect-src 'self'` sengaja membatasi koneksi eksternal.

## Verifikasi

PASS pada **2026-11-30T15:31:46Z**:

- HTTP publik tanpa login: `/`, `/login`, dan SPA `/app/rooms` tersedia; `/v1/health` 404.
- Browser Chrome/Linux desktop 1440px dan mobile 390px: landing/login tanpa horizontal overflow atau browser error; nol violations pada selected axe WCAG2A/AA/2.1AA checks.
- Tidak ada request API backend pada alur preview; tidak ada tombol local-account/Cognito atau password field pada halaman status.
- Refresh route `/app/rooms` dan callback auth kembali ke status `/login`.
- Lint, typecheck, build preview PASS. Smoke terisolasi memastikan login/dashboard/logout mahasiswa dan admin mode lokal tetap berjalan ketika preview dinonaktifkan.

Bukti: `docs/evidence/web-preview/verification.json` dan empat screenshot pada direktori yang sama. Ini bukan pengujian backend cloud, semua browser, atau audit aksesibilitas menyeluruh.

## Permintaan AWS gratis

Pengguna telah meminta penyambungan seluruh layanan AWS **hanya yang gratis**, ditafsirkan sebagai tidak boleh mengaktifkan biaya atau upgrade ke paid plan. Belum ada akun/profile/sesi AWS yang tersambung: tidak ada CLI/SAM, environment credential, shared credential/config file, region, atau connector AWS tersedia. Tidak ada account preflight, provisioning, subscription SNS atau perubahan IAM dilakukan. Status masih **0/9 layanan AWS terverifikasi**.

Jenis akun dan akses terotorisasi harus tersedia terlebih dahulu. AWS Free account plan mempunyai layanan/fitur terbatas dan berhenti pada enam bulan atau saat credit habis; paid plan dapat menagih penggunaan di luar kredit/kuota. Kelayakan seluruh resource template belum dapat ditentukan tanpa akun, dan tidak boleh dinyatakan gratis permanen. Sumber resmi yang dibaca 30 November 2026: [Choosing a plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) dan [AWS Free Tier](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html).

Pengguna mengonfirmasi **belum mempunyai akun AWS**. Pembuatan akun dan verifikasi pribadi perlu dilakukan pengguna melalui situs AWS dengan memilih **Free account plan**. Tidak ada akun, resource, credential atau pembayaran yang dibuat oleh agent. Setelah akun aktif, akses terotorisasi dan kelayakan resource harus diperiksa; belum ada dasar untuk menjanjikan semua sembilan layanan dapat dipasang tanpa biaya. Jangan membuat AWS Organizations atau meningkatkan plan sebagai jalan pintas karena dapat mengubah status penagihan.

Klarifikasi lanjutan, 30 November 2026: presentasi hari Rabu mensyaratkan **fitur AWS sungguhan**, sehingga simulasi browser tidak memenuhi tujuan pengguna. Percobaan perubahan ke simulasi browser ditarik kembali sebelum deployment; typecheck dan lint kembali PASS. Pengguna sudah mencoba pendaftaran Google/GitHub dan tetap diminta verifikasi US$1. Tidak ada kartu ditambahkan atau pembayaran dilakukan oleh agent; status AWS tetap **0/9 terverifikasi**. Frontend publik tetap dalam mode preview sebelumnya.

Dokumentasi [pendaftaran AWS baru](https://docs.aws.amazon.com/accounts/latest/reference/sign-in-new.html) menyatakan informasi pembayaran dapat diminta dan US$1 dapat ditahan 3–5 hari. Pengguna yang tidak memenuhi syarat Free Tier dapat ditempatkan pada Paid Plan, sehingga permintaan kartu bukan bukti kelayakan gratis. Jalur alternatif untuk tugas adalah meminta akses **AWS Academy Learner Lab** dari pengajar yang memiliki akses Academy, atau akses kolaborator yang sah pada proyek AWS kelompok yang sudah ada. [Panduan resmi Learner Lab](https://d1.awsstatic.com/AWS%20Academy%20Learner%20Lab%20Educator%20Guide.pdf) menjelaskan lingkungan proyek berkredit, undangan oleh pengajar, dan batas layanan; ketersediaan seluruh sembilan layanan serta izin template tetap harus diperiksa setelah akses diperoleh. Tidak ada jaminan kampus sudah memiliki lab atau dapat mengaktifkannya sebelum presentasi.
