# Matriks bukti AWS

**0/9 layanan terverifikasi di AWS.** Source adapter dan template tersedia untuk sembilan layanan, tetapi tidak ada resource yang diprovisikan dalam pekerjaan ini. Tidak dilakukan credential inspection atau preflight pada akun AWS karena konteks/izin akun belum diberikan. Pengambilan dokumentasi publik AWS bukan akses akun atau verifikasi integrasi.

Tanggal catatan: **2026-11-30 UTC**. Kolom `verifiedAt` seluruh layanan masih **null**. AWS CLI/SAM CLI belum tersedia pada lingkungan verifikasi ini; cfn-lint lokal digunakan untuk schema template. Pengguna kemudian meminta penyambungan AWS hanya yang gratis; ini tidak mengizinkan paid-plan upgrade atau biaya tambahan. Akses akun/profil, region, kelayakan Free Tier/credit, izin lab, TLS/domain backend, serta penerima SNS yang menyetujui belum tersedia. Frontend preview Vercel sudah online, terpisah dari backend AWS; lihat [FRONTEND_DEPLOYMENT.md](FRONTEND_DEPLOYMENT.md).

| Layanan | Setup source | Lingkungan/bukti yang tersedia | Uji AWS yang belum dijalankan | Status hasil, timestamp |
|---|---|---|---|---|
| Cognito | Pool, public client/code+PKCE, scopes/groups, verifier backend | `aws.test.ts`: signed test JWKS/claims dan profil stub; flow browser cloud belum diuji | Login tiga role pada pool asli, 401 invalid, 403 role salah, hosted logout | BLOCKED · `verifiedAt=null` |
| API Gateway | HTTP API v2, JWT authorizer, exact CORS, throttle/log | `lambda.test.ts`: stage/plain routing dan trusted gateway correlation lokal; template lint | HTTPS endpoint actual, health 200, protected 401/403/200, CORS | BLOCKED · `verifiedAt=null` |
| Lambda | API, IoT, outbox roots; nodejs24.x/x86_64 package | Bundles dibangun; tiga exports dan packaged Sharp dimuat di Linux/x64 host tanpa invoke | Invoke di Amazon Linux Lambda, IAM, timeout/cold start, correlation log | BLOCKED · `verifiedAt=null` |
| DynamoDB | Single table/3 GSI, transactions, retain, TTL | SDK contract requests mocked; concurrency nyata hanya HTTP+SQLite lokal | Item persisten dan dua approval overlapping pada DynamoDB asli | BLOCKED · `verifiedAt=null` |
| S3 | Private encryption/public block, POST CORS/lifecycle; seal/download | POST key/type/size, ETag, immutable ready key dan 60s GET contract mocked; local private image E2E | Scoped upload asli, invalid file, anonymous denied, expired link | BLOCKED · `verifiedAt=null` |
| SNS | Optional dedicated topic, sanitized publisher/outbox | Local SIMULATED; injected failing send/retry tests, tanpa email | Subscriber consent + manual confirmation, Publish diterima dan inbox diamati terpisah | BLOCKED · `verifiedAt=null` |
| IoT Core | Optional Thing/policy/rule, source wrapper, handler dan TLS publisher | Mapping/schema/order/freshness/alert domain tests; lima pola CLI via API lokal | Certificate mapped, MQTT TLS actual, wrong topic denied, persisted sample | BLOCKED · `verifiedAt=null` |
| CloudWatch | API/Lambda groups 7 hari, optional IoT error logs, dashboard/alarm | Template invariant/schema check; structured logs lokal | Actual correlated gateway/Lambda log dan metric/alarm, EC2 metric | BLOCKED · `verifiedAt=null` |
| EC2 | Optional stack, encrypted disk, IMDSv2, 443, Nginx/TLS deploy script | Stack schema lint, `bash -n`, AWS frontend bundle exclusion checks | Instance/secure URL, actual Nginx config/TLS, SPA refresh/Cognito callback | BLOCKED · `verifiedAt=null` |

`BLOCKED` di sini adalah status pekerjaan verifikasi karena prerequisites belum disetujui; bukan klaim account AccessDenied. Panel `/app/system` bersumber API: lokal SIMULATED; cloud config boleh CONFIGURED_UNVERIFIED atau NOT_CONFIGURED, tidak otomatis VERIFIED. Ketersediaan runtime package di host tidak membuktikan IAM/network/account quota atau lingkungan Lambda kompatibel.

## Bukti lokal dan sumber

- `npm run infra:validate`: invariant template, role/resource flags, private S3, locks dan routing.
- cfn-lint 1.51.4 pada `infrastructure/template.yaml` dan `infrastructure/ec2/template.yaml`, schema region ap-southeast-1; tidak menghubungi akun AWS.
- `npm run artifacts:validate`: kompilasi frontend AWS memakai URL `*.synthetic.invalid`; tidak boleh dideploy karena konfigurasi sengaja tidak routable. Lihat `AWS_SETUP.md` untuk build dengan output yang benar.
- `apps/api/tests/aws.test.ts`, `lambda.test.ts`, `execution-mode.integration.test.ts`: test kontrak/boundary lokal; bukan test AWS deployed.
- Foto UI pada `docs/evidence/` seluruhnya lokal dengan data sintetis; bukan screenshot console cloud.

Dokumentasi resmi yang dibaca untuk keputusan runtime/auth: [Lambda Node runtimes](https://docs.aws.amazon.com/lambda/latest/dg/lambda-nodejs.html) dan [HTTP API JWT authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html), 30 November 2026. Periksa lagi dukungan region/runtime saat persetujuan deployment.

## Cara menambah bukti setelah izin

Untuk tiap layanan, simpan: environment `aws`, alias akun terotorisasi tanpa nomor sensitif, region, waktu UTC observasi, perintah/aksi, hasil aktual, requestId yang aman, lokasi bukti yang sudah diredaksi, dan batas cakupan. Tanggal menyusun rencana bukan verifiedAt. Jangan menempel token, code callback, S3 signed query, secret ARN/value, private key, screenshot email pribadi atau roster asli.

Contoh struktur catatan yang belum diisi (bukan hasil):

```text
Service: DynamoDB
Environment: aws / stage demo
Observed at UTC: belum diuji
Action: two concurrent approval requests for one synthetic room/interval
Expected: one 200 + one 409, exactly one set of locks
Actual: NOT RUN
Evidence: belum ada
VerifiedAt: null
```

Rencana langkah cloud rinci di `AWS_SETUP.md`; resource/cost/cleanup review di `COST_AND_CLEANUP.md`. Test log lokal tidak boleh dipakai untuk menaikkan status cloud.
