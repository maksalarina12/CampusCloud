# Keamanan, privasi, dan batas prototipe

Penilaian implementasi lokal, 30 November 2026. Ini bukan sertifikasi keamanan, penetration test independen, maupun persetujuan memakai data mahasiswa nyata. Gunakan fixture sintetis.

## Boundary identitas dan otorisasi

- Lokal: bind loopback, account selector eksplisit, identitas HS256 audience `local-identity`, issuer `campuscloud`, expiry dua jam. Secret acak 48 byte dipersistenkan dengan mode file 0600 di direktori 0700; tidak disimpan di source. Semua mutation dan pembacaan privat tetap memeriksa identitas/kepemilikan server.
- Account selector berarti siapa pun yang memiliki akses ke proses lokal dapat bertindak sebagai akun demo. Mode lokal tidak boleh diekspos lewat tunnel, bind publik atau reverse proxy publik.
- AWS: configuration schema gagal tertutup; tidak ada fallback SQLite atau login demo. HTTP API JWT authorizer memeriksa issuer/client dan scope `campuscloud/api`; backend juga memverifikasi RS256/JWKS, expiry, issuer, `token_use=access`, `client_id`, scope, tepat satu group Student/Lecturer/Admin, dan profil DynamoDB pada campus `usk` yang cocok.
- AWS frontend dibangun terpisah. `npm run artifacts:validate` menggunakan konfigurasi domain `.invalid` dan memeriksa ketiadaan selector, ID demo, `/local/auth`, `/local/telemetry`, dan `/local/outbox/process`. Hasil ini tidak membuktikan autentikasi Cognito nyata; test route boundary juga hanya fixture SQLite dengan identity stub.
- Student tidak boleh approve; dosen hanya mengelola mata kuliah sendiri; student hanya check-in atas dirinya sendiri jika enrolled; pemilik/admin saja mengakses booking, ticket dan attachment terkait. Notifikasi hanya dapat dibaca pemilik, termasuk saat actor admin. Role/user ID pada body bukan authority.

Access token browser disimpan dalam `sessionStorage`, dibersihkan saat logout/401; cache Query dibersihkan saat identity berubah. Session storage masih dapat dibaca script pada origin yang sama: XSS tetap berisiko. Tidak ada refresh-token persistence atau auto-refresh; pengguna login lagi setelah expiry. Logout saat ini mengakhiri sesi aplikasi, **bukan global sign-out/revocation sesi hosted Cognito**. Penggunaan perangkat bersama memerlukan logout hosted provider oleh operator; pengujian/cloud hardening ini masih pending.

## Ancaman, kontrol, bukti

| Ancaman | Kontrol implementasi | Bukti lokal |
|---|---|---|
| IDOR / role injection | Per-resource owner/scope, role dari identitas verified | `booking.integration`, `attendance.integration`, `tickets.integration`, notifications |
| Double booking / balapan | Conditional transaction, lock unik room/slot, expected version, conditional delete bookingId | Dua approval HTTP paralel dengan SQLite; kontrak request DynamoDB mocked |
| Replay permintaan | Actor-scoped idempotency fingerprint; legal transitions | Request sama satu booking, key sama/body berbeda 409 |
| Pemalsuan/ulang QR | Audience terpisah, signature, 60 detik, current nonce, window sesi, enrollment dan record unik | Forged/expired/rotated/closed/duplicate/wrong course tests |
| Unggahan berbahaya | JPG/PNG ≤5 MiB, actual decode Sharp ≤20 juta pixel, size/type match, generated key, no SVG/HTML | Metadata, invalid bytes, oversized, foreign ticket/key tests |
| Overwrite setelah validasi | AWS ETag-bound read, SHA256 immutable ready key, conditional put; pending object bukan key siap pakai | SDK contract test S3, bukan bucket asli |
| Public file leak | No static file route; private S3 + deny non-TLS, authorized GET link 60s, attachment disposition | Local authorized/foreign download; IaC invariant + S3 contract |
| Sensor palsu/stale | Thing certificate/policy target, mapping device-room-topic, strict payload/time range, dedupe, monotonic latest | Domain tests; MQTT TLS belum diuji |
| Cursor tampering | HMAC terikat actor/path/query; limit 1–100 | Tamper dan reuse lintas user ditolak |
| Kegagalan setelah commit | Notification/outbox atomik, claim lease, backoff dan FAILED; at-least-once | Gagal send tidak membatalkan booking; retry persisted |
| Kuota/biaya berlebih | JSON 64 KiB, local file 5 MiB, throttle 600/IP/min/proses; gateway 10 rps burst 20, reserved concurrency; simulator bounded | Konfigurasi dan tes lokal; bukan uji beban/cloud WAF |
| XSS / unsafe content | React escaping, no raw HTML rendering, Helmet, Nginx CSP dan safe content disposition | Code/template review dan browser journeys; bukan XSS audit menyeluruh |

File authorization tidak menjadikan upload antivirus/disarm. Gambar valid dapat memiliki metadata sensitif; hanya fixture sintetis digunakan dan metadata tidak dihapus/re-encode. Signed download URL adalah bearer capability yang dapat dibagikan selama 60 detik. Kebocoran token QR juga tetap memungkinkan berbagi kehadiran selama masa berlaku; QR tidak membuktikan lokasi fisik. PIR mendeteksi gerakan, bukan identitas atau okupansi pasti.

## Transport, operasi, logging

Lokal HTTP dibatasi loopback. Deployment publik memerlukan hostname dan sertifikat TLS valid yang disetujui; tidak ada fallback login publik melalui HTTP. CORS exact origin, server menolak mutation dengan Origin asing; tidak ada cookie auth yang dikirim otomatis. API cloud tidak memasang route local binary upload/simulator/account selector. Payload size checks bukan pengganti gateway/service quota.

Template EC2 menggunakan ingress 443, IMDSv2, encrypted EBS, tanpa public SSH. Nginx harus tetap mati sampai TLS/config valid. CSP script hanya self; `style-src 'unsafe-inline'` diperlukan untuk style komponen/grafik, bukan izin inline script. Origin API/Cognito/S3 wajib diganti dengan output tepat. Nginx access log memakai `$uri` tanpa query callback code. EC2 CloudWatch log agent belum disiapkan.

API AWS structured log hanya correlation ID, metode, route template, status dan durasi. Adapter HTTP v2 menolak header correlation palsu dari client dan menggunakan gateway requestId. Error 5xx tidak mencetak body/stack/token; fingerprint hanya hash nama error. CloudWatch retention template tujuh hari. Audit menyimpan actor/target/action/requestId dan delta minimal; **belum** tamper-evident atau immutable karena role aplikasi dapat menulis tabel.

SNS demo hanya ringkasan generik operasional, tanpa nama, ID mahasiswa, alasan booking atau absensi. Topic, subscriber, consent dan konfirmasi tidak dibuat saat startup. SENT berarti layanan menerima Publish; mailbox delivery perlu bukti terpisah. SQLite menyimpan TTL tetapi belum menjalankan janitor; history lokal tetap ada sampai maintenance/reset. Tetapkan retensi data nyata sebelum pilot.

## Secret handling dan respons insiden

`.gitignore`: `.env*` kecuali example, `.local`, SQLite, private key/certificate, identity map, node_modules, dist dan test traces. `VITE_*` seluruhnya public. Jangan menaruh secret, AWS access key atau token pada frontend, command arguments, screenshot, issue atau chat. AWS memakai credential provider chain/assigned role; signing secret diambil lewat Secrets Manager ARN, bukan value pada IaC. Tidak ada AWS credential yang dibaca atau akun cloud yang dihubungi selama verifikasi lokal.

Jika kredensial/URL/token bocor: hentikan pembagian bukti, beri tahu pemilik resource, revoke/rotate melalui operator berizin, nonaktifkan certificate perangkat terkait dan review audit/log terotorisasi. Mengganti signing secret membatalkan token lokal/QR dan cursor terkait; session access Cognito memiliki kebijakan revocation sendiri yang belum diuji. Jangan hapus bukti insiden atau data proyek tanpa review retensi/izin terpisah.

Sebelum penggunaan nyata: Cognito hosted logout/revocation, rate limiting terdistribusi, uji DynamoDB/S3/Cognito asli, dependency/security review independen, backup/restore cloud, retensi/janitor, kemampuan paging seluruh dataset, dan perjanjian akses data institusi harus diselesaikan. Lihat `TEST_REPORT.md` untuk cakupan aktual dan hal yang belum diuji.
