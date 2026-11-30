# Persiapan dan deployment AWS

**Belum dijalankan ke AWS.** Template, adapter, SDK contract tests dan validasi lokal tersedia. Tidak ada akun/region/budget/domain/recipient yang disetujui untuk provisioning. Jangan menyamakan kelulusan cfn-lint dengan layanan sudah terpasang. Selesaikan rencana biaya pada `COST_AND_CLEANUP.md` sebelum persetujuan resource.

## 1. Preflight dan daftar keputusan

Operator dan pemilik akun harus mengonfirmasi: alias akun/profil yang diizinkan, region tunggal, masa berlaku sesi/lab dan kredit, layanan yang diperbolehkan, role yang sudah ada, kuota Lambda, batas biaya, jam EC2, subnet/VPC publik yang disetujui, hostname/sertifikat TLS valid, penerima SNS yang menyetujui, dan kebijakan penghapusan/retain.

Gunakan profil AWS CLI/SSO atau temporary session terotorisasi. Jangan memberikan access key, password, private certificate atau nilai signing secret di chat. Jangan mencetak isi `.env`, file credential atau `get-secret-value` ke log. Tidak ada cloud preflight yang dijalankan oleh build lokal ini.

Contoh pemeriksaan **read-only**, setelah konteks akun/profil sudah diizinkan; jalankan di terminal privat, redaksi ID akun pada bukti bersama:

```bash
aws --version
sam --version
aws configure list-profiles
aws sts get-caller-identity --profile "$AWS_PROFILE" --query '{Account:Account,Arn:Arn}'
aws service-quotas get-service-quota --profile "$AWS_PROFILE" --region "$AWS_REGION" \
  --service-code lambda --quota-code L-B99A9384
aws ec2 describe-subnets --profile "$AWS_PROFILE" --region "$AWS_REGION" \
  --subnet-ids "$APPROVED_SUBNET_ID" --query 'Subnets[].{State:State,MapPublicIp:MapPublicIpOnLaunch}'
```

Kegagalan AccessDenied dicatat sebagai RESTRICTED, bukan alasan meningkatkan hak sendiri. CloudFormation/SAM memerlukan izin membuat resource dan `iam:PassRole` pada role yang memang disetujui; jangan mengubah kebijakan lab. Reserved concurrency pada template adalah API=5, ingest=2, outbox=1; pastikan kuota/account mengizinkan, atau review penyesuaian bersama pemilik akun sebelum deploy.

## 2. Resource yang direncanakan

| Kelompok | Rencana |
|---|---|
| Data | 1 DynamoDB table dengan 3 GSI dan retain; 1 private S3 attachment bucket, policy TLS dan pending lifecycle |
| Identity | 1 Cognito pool, client SPA, resource server, hosted domain, 3 groups; lima user sintetis dibuat eksplisit |
| HTTP/compute | 1 HTTP API + JWT authorizer/stage; 3 Lambda (API, ingest, outbox), permissions terkait |
| Logs | 4 log groups, retention 7 hari; satu IoT error group tambahan jika diaktifkan |
| IAM | Default **tidak membuat role**. Tiga role Lambda existing diwajibkan; opsi membuat 3 role scoped hanya setelah persetujuan |
| IoT opsional | 1 Thing `esp32-1`, policy, topic rule, invoke permission, error logger/role existing atau approved; certificate/attachment diprovisikan terpisah |
| SNS opsional | 1 topic, **tanpa subscriber otomatis**; subscription memerlukan persetujuan penerima dan konfirmasi manual |
| Monitoring opsional | 1 dashboard dan 1 Lambda error alarm; tidak ada email action implisit |
| Scheduler opsional | 1 EventBridge rate rule + invoke permission untuk worker tiap menit; supporting service tambahan |
| EC2 terpisah | 1 instance, 1 security group, 8 GiB encrypted EBS dan public IPv4; existing subnet/VPC/profile, TLS/DNS terpisah |
| Supporting | Existing approved Secrets Manager secret dan bucket artefak SAM; jika belum ada, minta persetujuan membuatnya secara terpisah |

Tag stack dan resource yang mendukung: `Project=CampusCloud`, `Environment=demo`, `Owner=team`. Nama/batas resource tercantum pada template; periksa change set karena SAM juga menghasilkan resource stage/deployment/permissions.

`CreateIamRoles=false` membutuhkan `ApiRoleName`, `IngestRoleName`, `OutboxRoleName` (nama termasuk path bila ada). ARN disusun dari account/partition saat deploy. Hak minimum dicontohkan pada `ApiRole`, `IngestRole`, `OutboxRole` di template. Jika hanya satu lab role diizinkan, role yang sama dapat dipasok untuk ketiganya **hanya jika pemilik akun menyetujui**; catat pelebaran izin yang tidak dapat dipisah.

## 3. Build dan validasi lokal

| Konfigurasi | Mode dan cakupan |
|---|---|
| `CAMPUSCLOUD_MODE` | `local` pada proses loopback, `aws` pada handler cloud; nilai lain ditolak backend |
| `PORT`, `LOCAL_DATA_DIR`, `LOCAL_API_URL` | Lokal saja: port API, direktori privat, endpoint simulator loopback |
| `WEB_ORIGIN` | API CORS tepat; lokal loopback, cloud wajib HTTPS origin tanpa path |
| `STAGE`, `AWS_REGION`, `TABLE_NAME` | Namespace/runtime AWS yang disetujui, bukan credential |
| `ATTACHMENT_BUCKET`, `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, `QR_SECRET_ARN` | Essential AWS API/outbox config; ARN hanya referensi, secret value tidak pernah dimasukkan `.env.example` |
| `SNS_TOPIC_ARN`, `IOT_ENABLED` | Optional cloud service config; tidak membuktikan konektivitas |
| `VITE_CAMPUSCLOUD_MODE`, `VITE_API_URL` | Public config build frontend; set `aws` dan HTTPS API output saat cloud |
| `VITE_COGNITO_DOMAIN`, `VITE_COGNITO_CLIENT_ID`, `VITE_AUTH_REDIRECT_URI` | Public hosted sign-in/client/exact callback HTTPS; jangan isi client secret |
| `IOT_ENDPOINT`, `IOT_CERT_PATH`, `IOT_KEY_PATH`, `IOT_CA_PATH`, `ALLOW_AWS_MQTT` | CLI publisher terpisah; cert/key hanya path privat, real publish memerlukan gate `yes` |

Root `.env.example` menunjukkan nama variabel dan default lokal. Frontend membaca root envDir; `VITE_*` tersemat ke artefak sehingga perubahan memerlukan build ulang. Backend AWS tidak memerlukan `COGNITO_DOMAIN`; itu bagian konfigurasi public hosted sign-in browser.

```bash
npm ci
npm run lint
npm run build
npm run test
npm run test:integration
npm run infra:validate
npm run api:validate
```

`infra:validate` memeriksa sintaks dan invariant keamanan lokal, bukan seluruh schema AWS. Validasi schema yang sudah dijalankan pada workspace ini memakai cfn-lint 1.51.4:

```bash
python3 -m venv /tmp/opencode/campuscloud-validate
/tmp/opencode/campuscloud-validate/bin/pip install 'cfn-lint==1.51.4'
/tmp/opencode/campuscloud-validate/bin/cfn-lint \
  -t infrastructure/template.yaml infrastructure/ec2/template.yaml -r ap-southeast-1
# Bila SAM CLI tersedia pada mesin operator:
sam validate --lint --template-file infrastructure/template.yaml --region "$AWS_REGION"
```

`ap-southeast-1` di atas hanyalah target schema lint lokal, belum persetujuan region deployment. SAM CLI tidak tersedia saat validasi awal; `sam validate`, deployment dan smoke AWS belum dijalankan. Runtime template `nodejs24.x`, architecture x86_64; konfirmasi masih didukung di region/account ketika mengeksekusi deployment. Build native Sharp pada Linux x86_64 yang kompatibel dengan Amazon Linux 2023.

## 4. Paket dan change set — hanya setelah persetujuan

Semua perintah pada bagian ini adalah **rencana cloud mutation**, tidak dijalankan. Isi environment dari konfigurasi privat yang sudah direview. Nilai secret tidak diberikan lewat parameter: `SIGNING_SECRET_ARN` hanya referensi ke secret approved minimal 32 karakter acak, dibuat operator lewat mekanisme aman. Template tidak membuat atau mencetak nilainya.

```bash
sam package --template-file infrastructure/template.yaml \
  --s3-bucket "$APPROVED_ARTIFACT_BUCKET" --s3-prefix campuscloud/demo \
  --output-template-file /tmp/opencode/campuscloud-packaged.yaml \
  --profile "$AWS_PROFILE" --region "$AWS_REGION"

sam deploy --template-file /tmp/opencode/campuscloud-packaged.yaml \
  --stack-name campuscloud-demo --no-execute-changeset \
  --profile "$AWS_PROFILE" --region "$AWS_REGION" \
  --tags Project=CampusCloud Environment=demo Owner=team \
  --parameter-overrides Stage=demo WebOrigin="$APPROVED_WEB_ORIGIN" \
  CognitoDomainPrefix="$APPROVED_COGNITO_PREFIX" SigningSecretArn="$SIGNING_SECRET_ARN" \
  CreateIamRoles=false ApiRoleName="$API_ROLE_NAME" IngestRoleName="$INGEST_ROLE_NAME" \
  OutboxRoleName="$OUTBOX_ROLE_NAME" EnableIoT=false EnableSns=false \
  EnableMonitoring=false EnableOutboxSchedule=false
```

`sam package` mengunggah artefak; `--no-execute-changeset` tetap membuat change set/metadata AWS. Keduanya berada setelah gate approval. Tinjau resource dan IAM sebelum execute change set yang disetujui. Bila role baru diizinkan, `CreateIamRoles=true` dan kemampuan `CAPABILITY_IAM` diperlukan; jangan menambah capability sebagai jalan pintas saat restricted.

Aktifkan opsi IoT/SNS/monitoring/scheduler hanya yang masuk resource/cost approval. Saat `EnableIoT=true` dan role existing, pasok `IoTErrorLogRoleArn`. Jangan aktifkan scheduler sebelum recipient dan worker behavior direview. Jika SNS belum ada, jangan menjalankan worker seolah email aktif: komposisi menolak publish dan mencatat retry/FAILED.

Outputs yang diharapkan: `ApiBaseUrl`, `UserPoolId`, `UserPoolClientId`, `CognitoDomain`, `TableName`, `AttachmentBucket`; topic ARN hanya saat SNS diaktifkan. Ini merupakan output konfigurasi, bukan hasil verifikasi.

## 5. Identity dan seed cloud eksplisit

Pool membatasi pembuatan akun ke admin; public client tidak punya secret. OAuth code + PKCE S256, scope `openid email profile campuscloud/api`, callback tepat `${WebOrigin}/auth/callback`, logout tepat `${WebOrigin}`. Jangan menggunakan URL HTTP publik.

Lewat Cognito console yang diizinkan, buat lima **akun uji milik tim** dengan pengiriman undangan disupresi sampai disetujui. Gunakan alias email tim yang memang dimiliki/diizinkan, bukan alamat mahasiswa nyata. Tetapkan group Student untuk dua mahasiswa, Lecturer untuk dua dosen, Admin untuk satu admin. Group dan profile DynamoDB harus cocok. Atur password melalui alur privat console/reset yang diizinkan; jangan menyimpan password pada source atau history CLI.

Catat sub UUID masing-masing dalam file privat di luar repository, misalnya `/private/path/identity-map.json`, dengan key `student-ayu`, `student-rizki`, `lecturer-nadia`, `lecturer-bima`, `admin-sarah`. Value harus lima UUID unik; ini mapping identitas, bukan token/password. `.gitignore` juga menolak pola `*identity-map*.json`.

Setelah izin untuk menulis data sintetis diberikan:

```bash
CAMPUSCLOUD_MODE=aws STAGE=demo TABLE_NAME=campuscloud-demo-data ALLOW_AWS_SEED=yes \
  npm run seed:aws -- --confirm-synthetic-seed --identity-map /private/path/identity-map.json
```

Gunakan profile/region melalui credential provider chain; tidak ada key hardcoded. Script hanya mengizinkan stage demo/test dan tabel dengan nama cocok. `seed:aws` memetakan seluruh relasi ID seed ke Cognito sub; tidak membuat user Cognito, group, atau subscription. Seed idempoten menambahkan yang hilang, bukan migration/update existing. **Tidak dijalankan otomatis saat Lambda startup.**

Room/course/enrollment/device baru untuk demo diprovisikan lewat perubahan `seed.ts` yang direview dan pengujian lokal, lalu proses cloud eksplisit ini. Existing record yang perlu berubah membutuhkan migration/operator review, karena seed sengaja tidak menimpa. API admin juga mendukung room create/edit dan device enable/disable. Jangan mengedit versi/payload langsung di console ketika ada transaksi berjalan.

## 6. IoT Core dan SNS

IoT template menggunakan satu Thing/client ID `esp32-1` dan topik `campuscloud/usk/lab-iot/telemetry`. Seed memetakan perangkat ke `lab-iot`. IoT Thing name account-wide; deployment beberapa stage IoT pada account yang sama membutuhkan rencana penamaan/mapping baru, bukan deploy template ini bersamaan tanpa perubahan.

Setelah IoT diizinkan, operator membuat certificate unik lewat console, menyimpan certificate/private key di direktori privat di luar repo dengan mode ketat, mengaktifkannya, menghubungkan ke Thing dan policy scoped dari stack. Jangan menampilkan private key ke output tool. Policy hanya mengizinkan connect client `esp32-1` dengan Thing attachment serta publish ke topik tunggal. Rule membungkus field payload dan memperoleh `clientid()`/`topic()` dari koneksi sehingga publisher tidak dapat memilih metadata sumber sendiri. Scoped Lambda resource policy dan error log action disediakan.

Ambil ATS endpoint dengan `aws iot describe-endpoint --endpoint-type iot:Data-ATS` pada profile/region approved. Pasok path cert/key/CA melalui env sesuai `simulator/README.md`. TLS publish asli membutuhkan `ALLOW_AWS_MQTT=yes` dan persetujuan penggunaan; belum diuji di cloud. Revoke/nonaktifkan certificate saat tidak dipakai.

Untuk SNS: aktifkan topic hanya setelah disetujui, tambah satu subscriber email uji yang menyetujui lewat console, minta pemilik mailbox mengonfirmasi. Worker hanya mengirim pesan generik tanpa nama, ID, alasan booking atau absensi. Jalankan outbox Lambda secara manual dari console untuk batch maksimal 20, atau aktifkan scheduler approved. Catat publish diterima dan bukti mailbox **secara terpisah**. Jangan mengaku terkirim ke inbox hanya dari status SENT.

## 7. EC2, TLS, dan frontend AWS

Stack EC2 terpisah membutuhkan existing VPC/subnet, AMI Amazon Linux 2023 x86_64 yang disetujui, class minimal permitted, ingress CIDR approved, optional existing SSM instance profile. Tidak membuat role/SSH port/NAT/LB/EIP. Public IPv4 dan EBS tetap komponen biaya. Pastikan subnet route dan egress HTTPS mendukung bootstrap/SSM. Tanpa SSM/profile/jalur administrasi approved, instalasi dianggap BLOCKED; jangan membuka SSH umum.

UserData memasang Nginx namun **menonaktifkannya** sampai konfigurasi dan sertifikat TLS approved terpasang. Operator menempatkan fullchain/key privat pada path template dan mengubah `server_name`, API origin, Cognito origin, serta S3 origin spesifik; jangan memakai wildcard `*.amazonaws.com`. Pastikan konfigurasi default Nginx yang tidak dibutuhkan tidak mengekspos listener lain; `nginx -T` direview secara privat dan security group tetap hanya 443. Periksa `nginx -t` pada instance sebelum menjalankan.

Build frontend terpisah menggunakan **public config** yang sesuai outputs, bukan konfigurasi lokal:

```bash
VITE_CAMPUSCLOUD_MODE=aws VITE_API_URL="$API_BASE_URL" \
VITE_COGNITO_DOMAIN="$COGNITO_DOMAIN" VITE_COGNITO_CLIENT_ID="$COGNITO_CLIENT_ID" \
VITE_AUTH_REDIRECT_URI="$APPROVED_WEB_ORIGIN/auth/callback" \
  npx vite build --config apps/web/vite.config.ts --outDir ../../dist/web-aws
tar -czf /tmp/opencode/campuscloud-web-aws.tar.gz -C dist/web-aws .
sha256sum /tmp/opencode/campuscloud-web-aws.tar.gz
```

`.env` lokal dapat ada, tetapi env di command mengoverride konfigurasi frontend. Tidak ada `VITE_*` yang boleh mengandung secret/token. Review bundle agar tidak mengandung `/local/auth`, ID akun demo atau local-login chunk. Transfer artefak melalui kanal approved, lalu **pada instance**, jalankan `bash deploy-frontend.sh /path/to/reviewed.tar.gz <sha256-yang-direview>`. Script memeriksa hash, path archive, local-demo strings, TLS files, origin placeholders dan config Nginx; rilis dipasang dengan pergantian symlink. Ini belum dieksekusi pada EC2.

SPA route fallback, TLS ≥1.2, CSP dan security headers disediakan. Access log tidak merekam query callback code. Nginx logs tetap lokal; CloudWatch Agent EC2 **belum dipasang**. Jangan menyatakan log EC2 tersentralisasi. Instance metrics dasar baru dapat dibuktikan setelah deployment.

## 8. Alternatif console untuk akun terbatas

Jika CloudFormation/SAM tidak diizinkan namun resource terkait disetujui, operator dapat memakai console dengan konfigurasi **yang sama**: (1) DynamoDB pk/sk dan ketiga GSI ALL; (2) private S3, AES256, block public, exact-origin POST CORS, lifecycle pending dan deny non-TLS; (3) Cognito pool/group/client/scopes; (4) tiga Lambda dengan zip Linux x86_64, handler dan role existing; (5) HTTP API v2 JWT authorizer/scope dan rute health exception; (6) optional SNS dan subscriber confirmed; (7) IoT rule/policy/certificate serta invoke permission; (8) log groups retention/dashboard; (9) EC2/Nginx TLS. Salin nilai env dari nama yang tercantum di `.env.example` dan template, bukan value rahasia ke screenshot.

Set `CAMPUSCLOUD_MODE=aws`, `STAGE`, `AWS_REGION`, `TABLE_NAME` pada semua handler; API/outbox juga membutuhkan bucket, pool/client, origin HTTPS dan secret ARN. SNS topic/IoT enabled opsional. Gunakan seluruh handler package `dist/lambda`, bukan local.js. API events `PayloadFormatVersion=2.0`, protected route `/v1/{proxy+}` dengan `campuscloud/api`, health `GET /v1/health` public. Pastikan Lambda invoke permissions khusus source gateway/rule. Manual provisioning tidak melewati larangan IAM/biaya.

## 9. Verifikasi setelah deployment yang disetujui

Isi `AWS_EVIDENCE.md` dengan waktu UTC dan bukti non-rahasia untuk setiap langkah:

1. Health HTTPS 200; protected API tanpa token 401; student admin mutation 403.
2. Login Cognito tiga role; own/foreign resource behavior; token invalid/expired ditolak.
3. Booking dibuat lalu dua overlapping approvals konkuren: satu 200 satu 409; lihat lock/item DynamoDB dan hasil setelah refresh.
4. JPG/PNG valid privat, invalid/oversize ditolak; anonymous GET S3 ditolak; authorized URL kadaluwarsa.
5. MQTT TLS message dari perangkat mapped masuk Lambda dan history/latest; wrong topic/client ditolak.
6. Outbox publish berhasil tanpa rollback booking; hanya subscriber consenting; verifikasi inbox bila benar-benar diamati.
7. Cocokkan response `X-Request-Id`, gateway access log dan structured Lambda log; lihat metrics/error alarm bila diaktifkan.
8. EC2 HTTPS route refresh `/app/rooms`, callback PKCE, CSP network dan logout; tidak ada demo selector pada build AWS.

Uji DynamoDB/Cognito/S3/MQTT/SNS nyata masih **BLOCKED**, bukan gagal test lokal. Panel backend secara konservatif tidak menaikkan state menjadi VERIFIED; simpan bukti operator bertanggal dan jangan mengubah badge tanpa mekanisme verifikasi yang direview. Setelah demo, ikuti cleanup berizin di `COST_AND_CLEANUP.md`.
