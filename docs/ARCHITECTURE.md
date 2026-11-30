# Arsitektur dan kontrak penyimpanan

Lingkungan bukti implementasi: lokal, 30 November 2026. AWS merupakan target deployment yang belum diprovisikan.

## Dua composition root

```mermaid
flowchart LR
    UI[React / Vite / Router / Query] -->|Bearer + JSON| HTTP[Express /v1]
    HTTP --> D[Domain: booking, attendance, tickets, telemetry, events]
    D --> S[Store: get / list / conditional transact]
    S --> SQL[(SQLite lokal)]
    S -. mode AWS .-> DB[(DynamoDB)]
    HTTP --> B[BlobStore]
    B --> F[File privat lokal]
    B -. mode AWS .-> S3[Private S3]
    D --> O[Notifikasi + outbox atomik]
    O --> W[Worker eksplisit / Lambda outbox]
    W --> SIM[SIMULATED lokal]
    W -. mode AWS .-> SNS[SNS ringkasan demo]
```

`local-context.ts` memeriksa mode, membuka SQLite, memuat kunci lokal, melakukan seed idempoten, dan memasang identitas sintetis. API hanya bind ke loopback. `aws/context.ts` memvalidasi konfigurasi, mengambil signing secret dari Secrets Manager, lalu memasang DynamoDB, S3 dan SNS. `aws/lambda.ts` memasang verifikasi Cognito. AWS tidak mengimpor startup/seed lokal dan tidak memiliki rute sign-in lokal, upload file lokal, maupun HTTP simulator lokal.

```mermaid
flowchart LR
    U[Browser] -->|HTTPS SPA| EC2[EC2 / Nginx]
    U -->|Code + PKCE S256| C[Cognito]
    U -->|Access JWT| GW[HTTP API / JWT authorizer]
    GW --> API[Lambda API]
    API --> DB[(DynamoDB)]
    API --> S3[(Private S3)]
    U -->|Scoped POST / short GET| S3
    DEV[Simulator / ESP32] -->|MQTT TLS certificate| IOT[IoT Core]
    IOT -->|Trusted topic + clientid wrapper| ING[Lambda ingest]
    ING --> DB
    DB -->|Indexed bounded due queries| OUT[Lambda outbox]
    OUT --> SNS[SNS optional]
    GW -. logs .-> CW[CloudWatch]
    API -. logs/metrics .-> CW
    ING -. logs/metrics .-> CW
    EC2 -. basic instance metrics .-> CW
```

Secrets Manager, IAM dan CloudFormation merupakan dependensi pendukung; EventBridge adalah tambahan opsional untuk menjadwalkan outbox dan memerlukan persetujuan tersendiri. Tidak ada NAT gateway, load balancer, atau database kedua pada EC2.

## Skema lokal

SQLite `PRAGMA user_version=1`, WAL dan `busy_timeout=5000`. Tabel `records(kind,id,version,createdAt,scope1,sort1,scope2,sort2,data)` memiliki primary key `(kind,id)`, indeks kind/time dan dua indeks scope/time. `data` menyimpan JSON bertipe dari shared model. Semua SQL nilai menggunakan parameter; pilihan kolom sort ditentukan kode, bukan input SQL pengguna.

Batch mutasi berjalan di satu `BEGIN IMMEDIATE` dengan pemeriksaan versi/ketiadaan sebelum setiap operasi, dan rollback penuh bila ada konflik. Lock diidentifikasi secara deterministik oleh `kind=locks` dan `id=roomId:slotUtc`, sehingga primary key juga merupakan unique constraint slot. Delete lock memeriksa `bookingId` serta versi. File disimpan terpisah dengan nama aman di `.local/attachments` dan tidak disajikan sebagai direktori publik.

## DynamoDB single table

Nama `campuscloud-${Stage}-data`; billing on-demand, enkripsi default, TTL `ttl`, retain saat stack dihapus/diganti. Payload entity disimpan bersama atribut indeks:

| Atribut | Bentuk |
|---|---|
| `pk`, `sk` | `${kind}#${id}`, `META` |
| `version` | Nomor optimistic version |
| `bookingId` | Diduplikasi pada record lock untuk conditional delete |
| `kindPk`, `kindSk` | `kind`, `${createdAt}#${id}` |
| `scope1Pk`, `scope1Sk` | `${kind}#${scope1}`, `${sort1 atau createdAt}#${id}` |
| `scope2Pk`, `scope2Sk` | `${kind}#${scope2}`, `${sort2 atau createdAt}#${id}` |
| `payload` | Entity lengkap dari shared model |
| `ttl` | Epoch seconds untuk history/dedupe yang memang boleh kedaluwarsa |

`KindIndex`, `Scope1Index`, `Scope2Index` menggunakan pasangan terkait dengan projection `ALL`. `GetItem` selalu strong consistent. Daftar menggunakan `Query`, bukan `Scan`, maksimal 100, sort descending, cursor `LastEvaluatedKey`. GSI bersifat eventually consistent: daftar/dashboard dapat tertinggal setelah mutasi. Keputusan izin, enrollment, status, duplicate, dan approval menggunakan point read serta conditional transaction, bukan hasil GSI sebagai pengunci.

| Entity / key deterministik jika ada | Scope1 / sort1 | Scope2 / sort2 | Akses |
|---|---|---|---|
| users / Cognito sub atau ID lokal | role / createdAt | — | Profil point read; maksimal 10 admin untuk fanout alert |
| rooms / seed slug atau UUID | — | — | Direktori KindIndex; filter building/capacity setelah halaman bounded |
| bookings / UUID | roomId / startAt | requesterId / startAt | Own list, admin KindIndex; availability point reads lock |
| locks / roomId:slotStartAt | roomId / slotStartAt | — | Strong get dan conditional put/delete; tanpa TTL |
| idempotency / actorId:key | — | — | Point read fingerprint dan bookingId; tanpa TTL otomatis |
| courses / ID | lecturerId / createdAt | — | Dosen berdasarkan scope; admin daftar |
| enrollments / courseId:studentId | courseId / createdAt | studentId / createdAt | Roster, enrollment student, point check saat absensi |
| sessions / UUID | courseId / createdAt | lecturerId / createdAt | Sesi course/pengajar; nonce hanya server |
| attendance / sessionId:studentId | sessionId / checkedAt | studentId / checkedAt | Roster strong get per anggota, riwayat student |
| tickets / UUID | reporterId / createdAt | status / createdAt | Own/admin queue |
| ticketHistory / UUID | ticketId / createdAt | — | Timeline tiket |
| attachments / UUID | ticketId / createdAt | — | Metadata izin/finalisasi; download point read |
| devices / esp32-N | roomId / createdAt | — | Mapping perangkat/topik, latest per device |
| telemetry / device:recordedAt:messageId | deviceId / recordedAt | — | History window maksimal 24h, paginasi |
| telemetryMessages / device:messageId | — | — | Dedupe point read |
| latest / deviceId | — | — | Strong latest; monoton berdasarkan recordedAt |
| events / UUID | state / startAt | — | Published list; admin KindIndex |
| registrations / eventId:userId | userId / startAt | eventId / createdAt | Registrasi sendiri dan peserta admin |
| notifications / UUID | userId / createdAt | — | Own list/read |
| outbox / UUID | status / due-or-lease time | — | PENDING/PROCESSING due queries |
| audit / UUID | — | — | Admin bounded chronological list; targetId ada pada payload |

Detail field ada di `packages/shared/src/index.ts`; `seed.ts` adalah authority struktur fixture. Single campus `usk` hanya konteks demo; tidak ada isolasi multi-tenant yang diklaim.

## Invariant transaksi

Relasi logis berikut disimpan sebagai entity pada tabel bersama, bukan foreign-key SQL terpisah. Enrollment dan ownership diverifikasi pada domain:

```mermaid
erDiagram
    USER ||--o{ BOOKING : requests
    ROOM ||--o{ BOOKING : contains
    BOOKING ||--o{ SLOT_LOCK : owns
    USER ||--o{ ENROLLMENT : has
    COURSE ||--o{ ENROLLMENT : contains
    COURSE ||--o{ SESSION : opens
    SESSION ||--o{ ATTENDANCE : records
    USER ||--o{ ATTENDANCE : checks_in
    USER ||--o{ TICKET : reports
    ROOM ||--o{ TICKET : concerns
    TICKET ||--o{ ATTACHMENT : authorizes
    TICKET ||--o{ TICKET_HISTORY : records
    ROOM ||--o{ DEVICE : maps
    DEVICE ||--o{ TELEMETRY : emits
    DEVICE ||--o| LATEST : projects
    EVENT ||--o{ REGISTRATION : limits
    USER ||--o{ REGISTRATION : joins
    USER ||--o{ NOTIFICATION : receives
    NOTIFICATION ||--o| OUTBOX : schedules
```

Ekspresi adapter aktual (`aws/dynamo.ts`): insert baru `attribute_not_exists(pk)`; update `#v = :v` (`#v=version`); delete lock `#v = :v AND #b = :b` (`#b=bookingId`). Domain memeriksa legal status dari point read, kemudian expected version mengikat pemeriksaan tersebut terhadap transaksi. `TransactWriteItems` memakai ClientRequestToken per panggilan, SDK retry maksimal tiga; idempotensi bisnis booking berasal dari record actor/key, bukan hanya token SDK.

- Request booking menulis booking, fingerprint idempotensi actor/key, dan audit atomik. Replay body sama mengembalikan booking yang sama; body berbeda 409.
- Approve: conditional versi/status PENDING dari record yang dibaca, 1–8 conditional slot puts, notifikasi, outbox, dan audit dalam satu batch. Overlap membatalkan seluruh batch. Maksimal booking empat jam = delapan slot; jauh di bawah cap internal 90 actions. Endpoint mengembalikan 409 saat versi/state/lock konflik.
- Cancel approved: conditional booking update serta delete setiap lock dengan versi dan bookingId yang tepat, notifikasi/outbox/audit. End exclusive sehingga interval bersebelahan diizinkan. Tidak ada TTL lock.
- Availability membaca 20 slot 08:00–18:00 WIB secara strong dan mengembalikan interval approved tanpa nama/purpose pemohon lain. Snapshot beberapa read dapat berubah saat approval berjalan; transaksi approval tetap authority akhir.
- Attendance: enrollment/session/token diverifikasi; put unik `sessionId:studentId` dan versi sesi mengikat check-in terhadap rotasi/penutupan. Koreksi memerlukan alasan, scope pengajar, dan audit.
- Telemetry: history + dedupe + conditional latest + alert notification/outbox bila perlu. Maksimal empat retry pada konflik; latest tidak mundur untuk pesan terlambat. Record lama yang sah tetap masuk history.
- Event: registrasi unik dan perubahan count dengan versi event satu transaksi; dua peserta memperebutkan kursi terakhir menghasilkan satu sukses dan satu konflik. Cancellation kedua mengembalikan hasil sebelumnya tanpa decrement kedua.

## Telemetry dan outbox

Payload Zod strict: schemaVersion 1, UUID message, UTC ISO, suhu −10–60°C, RH/baterai 0–100, gerakan boolean. Tolak lebih dari 30 detik ke depan atau lebih dari 24 jam ke belakang. Mapping device/room/topik divalidasi terhadap source MQTT rule atau admin lokal. Latest berdasarkan waktu rekaman, disertai `receivedAt`; pesan out-of-order tidak menyegarkan receipt latest.

Fresh <180s, stale 180–599s, offline ≥600s, tanpa sample unavailable. Dua sampel terkini berturut-turut >30°C memicu incident; cooldown 15 menit dan incident aktif mencegah spam. Satu normal sample memutus rentetan panas. Rentang history UI 24 jam, maksimal 100 sampel terbaru; gap >180s tidak dihubungkan. Polling 20 detik hanya saat tab terlihat, retry terbatas; bukan streaming realtime.

History TTL 30 hari; dedupe TTL 31 hari. TTL AWS eventual, bukan mekanisme keputusan. SQLite menyimpan atribut TTL tetapi **belum menjalankan janitor TTL**; bersihkan fixture melalui reset atau maintenance terotorisasi.

Worker mengklaim due PENDING/abandoned PROCESSING dengan lease 120 detik dan version check, maksimal 20 item; maksimal 5 percobaan dengan backoff eksponensial (cap satu jam), lalu FAILED. SENT berarti publish diterima layanan, bukan email diterima. Crash setelah publish sebelum commit dapat mengirim ulang; at-least-once didokumentasikan. In-app notification tetap authority. Mode lokal SIMULATED tidak memanggil send.

## File privat

Izin metadata lima menit. AWS POST mengikat ukuran tepat, MIME dan generated pending key; bucket tidak publik. Metadata/ETag dibaca, byte diunduh bersyarat, lalu Sharp memverifikasi format, decode dan batas 20 juta pixel. Byte valid disalin ke `ready/<stage>/usk/<ticket>/<attachment>/<sha256>` dengan conditional create; replay URL pending tidak mengganti file siap pakai. Download AWS setelah otorisasi menghasilkan URL GET 60 detik; lokal menghasilkan byte dengan disposition attachment. Pending prefix expired satu hari lewat lifecycle. Ready orphan akibat crash belum memiliki janitor; review manual sebelum cleanup.

## API, batas, dan evolusi

OpenAPI dihasilkan oleh `npm run api:generate`; input berasal dari shared Zod dan metadata rute. `api:validate` memeriksa drift, referensi schema dan rute statis. Gunakan `docs/openapi.yaml` sebagai kontrak metode/status. JSON maksimal 64 KiB; file maksimal 5 MiB. `X-Request-Id` dan bentuk error konsisten. Adapter HTTP API v2 menormalkan prefix stage bila ada; correlation ID dari gateway mengganti header palsu. Log Lambda tidak memuat token/body/query.

Daftar default 100 dan API mendukung cursor signed HMAC yang terikat actor/path/filter. UI saat ini membaca satu halaman bounded; dashboard menyatakan cakupan maksimal 100 dan truncation. Filter beberapa daftar diterapkan setelah query page; halaman kosong tidak selalu akhir data. Ekspor CSV adalah **baris yang sedang dimuat/terfilter**, bukan seluruh dataset.

Migrations berikutnya harus menambah versi skema secara eksplisit, dengan backup sebelum perubahan; jangan mengandalkan seed untuk mengubah data yang sudah ada. Backup lokal: hentikan server, salin seluruh `.local` ke lokasi privat (atau SQLite backup API), uji restore dengan path salinan. AWS recovery: PITR/backup opsional setelah persetujuan biaya; retain bukan backup dan belum ada restore cloud yang diuji. Jangan menggunakan real student records sebelum policy retensi dan izin disetujui.
