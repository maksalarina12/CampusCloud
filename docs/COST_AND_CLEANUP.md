# Biaya, persetujuan resource, dan cleanup

**Status 30 November 2026: belum ada deployment yang disetujui atau dijalankan.** Belum ada target akun/profil, permitted region, kredit/expiry lab, batas pengeluaran, TLS/domain, atau recipient consent. Tidak ada billing data akun yang dibaca. Dokumen ini menyiapkan perhitungan dan urutan operator; bukan otorisasi provisioning atau penghapusan.

## Model beban demo dan estimasi awal

Skenario perencanaan, **bukan pemakaian yang diukur**: lima akun sintetis, satu perangkat aktif, 10.000 HTTP requests, 1.200 telemetry messages ≤5 KiB (20 jam × 60/jam), 20 attachment @1 MiB, 200 authorized downloads, 100 outbox publications ke satu subscriber, 0,1 GB log ingest, satu EC2 x86_64 selama 20 jam dan satu encrypted gp3 volume 8 GiB tersimpan sebulan. Target kinerja belum diukur; anggaran Lambda mengasumsikan 0,5 detik/request di 512 MiB untuk 11.300 invocations (API+ingest+outbox, tanpa scheduler sepanjang bulan).

Harga resmi publik yang berhasil dibaca pada **30 November 2026**:

| Komponen | Tarif contoh resmi dan asumsi | Hitungan contoh USD |
|---|---|---:|
| Lambda requests | $0,20/juta, contoh US East (N. Virginia), tanpa potongan free tier | 11.300 × 0,20 / 1.000.000 = **0,00226** |
| Lambda compute x86 | $0,0000166667/GB-s, contoh region yang sama | 11.300 × 0,5 s × 0,5 GiB = 2.825 GB-s → **0,04708** |
| Satu public IPv4 in-use | $0,005/address-hour pada halaman VPC | 20 × 0,005 = **0,10** |

**Subtotal tiga baris contoh ≈ $0,14934, bukan total biaya aplikasi.** US East hanya contoh aritmetika dari halaman publik, bukan region deployment yang dipilih. Tidak mengasumsikan eligibility Free Tier/kredit, harga diskon, pajak atau kurs. Kebutuhan region/permitted instance yang belum diputuskan membuat total deployment **belum dapat disetujui**. CPU/durasi actual, retry dan build artifacts dapat menambah pemakaian.

Lengkapi AWS Pricing Calculator untuk region yang disetujui sebelum meminta satu approval resource; simpan tanggal, input, export estimasi dan contingency yang diterima pemilik akun:

| Komponen lain | Input/hitungan yang wajib dimasukkan |
|---|---|
| EC2 | 20 × harga Linux x86 instance approved/jam; bandingkan dengan 730 jam bila lupa stop; CPU credit surplus jika memakai instance burstable Unlimited |
| EBS | 8 GiB × tarif gp3/GB-bulan; storage tetap ada ketika instance stopped; snapshot opsional terpisah |
| API Gateway HTTP API | 10.000 calls dan transfer sesuai tier/region, tanpa mengasumsikan free allowance |
| DynamoDB | Item terukur, transactional write/read units (biaya transaksi berbeda dari single write), tiga GSI writes/storage, strong reads dan queries/polling; retention history 30 hari; backup/PITR hanya approved |
| S3 | 20 MiB + ready/pending duplicates dan package SAM, PUT/POST/GET/HEAD, lifecycle dan download transfer; retained bucket tetap berbiaya |
| IoT | 1.200 messages dibulatkan unit layanan, connection minutes, satu rule dan action/message; overhead retries/QoS |
| SNS | 100 Publish + 100 email deliveries sesuai unit/region; retries dan payload rounding |
| Cognito | Lima monthly active users, tier yang dipilih dan fitur yang diaktifkan; tidak menjanjikan gratis; hindari SMS |
| CloudWatch | 0,1 GB ingest, tujuh hari retention, dashboard/alarm opsional, logs scan/query dan custom metrics jika diaktifkan |
| Secrets Manager | Satu signing secret existing/project, storage bulanan dan GetSecretValue per cold start; rotasi bila diaktifkan |
| EventBridge | Jika schedule diaktifkan: sekitar 43.200 worker invocations/bulan, rule/event pricing dan Lambda compute/queries tambah; bukan 100 invocations pada skenario manual |
| Supporting | DNS/sertifikat/channel administrasi existing, artefak SAM/transfer, pajak; resource baru harus masuk persetujuan tersendiri |

Sumber yang dibaca: [AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/) (contoh on-demand x86 dan request) dan [Amazon VPC pricing](https://aws.amazon.com/vpc/pricing/) (Public IPv4 Address). Untuk melengkapi harga region gunakan [AWS Pricing Calculator](https://calculator.aws/) dan halaman resmi [EC2](https://aws.amazon.com/ec2/pricing/on-demand/), [EBS](https://aws.amazon.com/ebs/pricing/), [API Gateway](https://aws.amazon.com/api-gateway/pricing/), [DynamoDB](https://aws.amazon.com/dynamodb/pricing/on-demand/), [S3](https://aws.amazon.com/s3/pricing/), [IoT](https://aws.amazon.com/iot-core/pricing/), [SNS](https://aws.amazon.com/sns/pricing/), [Cognito](https://aws.amazon.com/cognito/pricing/), [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/), [Secrets Manager](https://aws.amazon.com/secrets-manager/pricing/), [EventBridge](https://aws.amazon.com/eventbridge/pricing/). Baris tanpa tarif di atas sengaja belum diklaim sebagai harga yang diverifikasi.

## Isi sebelum cloud mutation

Semua field berikut masih **BELUM DISETUJUI**: alias akun/profil, session expiry/kredit lab, satu region, service restrictions/roles, permitted EC2 type/AMI/subnet dan ingress, jam hidup, monetary cap, domain/TLS, subscriber consent, resource optional, pemilik operasi dan waktu cleanup. Daftar resource/nama/flags tersedia di `AWS_SETUP.md` dan kedua template. Tag yang ditargetkan: `Project=CampusCloud`, `Environment=demo`, `Owner=team`.

Minta approval pada daftar resource dan estimasi lengkap sekali sebelum provisioning; membuat change set atau upload paket juga cloud mutation. IAM tetap menggunakan role existing kecuali diizinkan eksplisit. Budget alert, jika diizinkan dibuat, dapat terlambat dan bukan hard cap. Tidak ada budget/alarm yang dijadikan jaminan tidak berbiaya. Cek credits, billing dan resources pada console berizin sebelum/sesudah demo.

## Membatasi pemakaian

Satu region; simulator default 10 messages/60 detik lalu berhenti; local mode tidak memakai AWS. Jalankan MQTT dengan jumlah kecil yang direview, hentikan publisher setelah bukti cukup. UI polling 20 detik pada tab terlihat; tutup tab setelah demo. Jangan aktifkan scheduler hanya untuk menunggu demo. Gunakan reserved concurrency dan gateway throttle yang disetujui, log tujuh hari, private S3 pending lifecycle. Tidak ada NAT gateway, load balancer, EIP atau purchase commitment pada template ini. Tidak ada jaminan instance apa pun gratis.

## Cleanup setelah izin terpisah

Tidak ada perintah cleanup cloud yang dijalankan. Sebelum deletion, operator mereview daftar logical/physical resource stack, tag, dependency, retensi, backup dan consent. Resource existing seperti VPC/subnet, lab IAM role, artifact bucket atau secret bersama tidak boleh dihapus sebagai bagian CampusCloud tanpa izin khusus.

1. Hentikan publisher dan aktivitas browser; disable rule schedule/integration yang akan dihentikan melalui change set berizin agar worker tidak terus berjalan.
2. Simpan hanya bukti sintetis yang aman dan backup yang disetujui; verifikasi restore bila data ingin dipertahankan. Retain bukan backup.
3. Untuk jeda, stop EC2 approved; EBS/snapshot dan alamat tertentu dapat tetap berbiaya. Template tidak membuat EIP; public IPv4 auto-assigned dapat berubah setelah start, sehingga DNS/TLS harus diperiksa lagi. Stop bukan penghapusan seluruh biaya proyek.
4. Revoke/nonaktifkan certificate IoT, lalu detach dari Thing/policy sebelum menghapus resource terkait sesuai izin. Jangan hapus certificate milik proyek lain. Hapus local private key hanya setelah keputusan pemilik yang tepat.
5. Hapus subscription SNS yang memang milik demo dan disetujui penerima/operator, lalu optional topic/resource lain sesuai stack yang akan dihapus.
6. Review CloudFormation change set/deletion scope hanya stack bertag CampusCloud pada region/account yang benar. Default template DynamoDB dan S3 memakai Retain; deletion stack **tidak menghapus data tersebut**. Jangan mengosongkan bucket/table secara rekursif tanpa review dan persetujuan khusus data.
7. Setelah stack deletion terotorisasi, inventaris ulang retained table/bucket, versions/artifact, CloudWatch groups, disk/snapshot/IP, Cognito users/pool/domain, IoT policy/cert, secret dan IAM role project. Hapus hanya sisa resource yang memang masuk persetujuan; dokumentasikan retention yang sengaja dilanjutkan.
8. Periksa billing/cost explorer/credits pada jeda yang wajar dan lagi setelah billing data masuk; catat waktu dan residual resources. Tidak ditemukannya stack tidak berarti billing langsung nol.

Cleanup lokal opsional: hentikan `npm run dev`, backup seluruh `.local` secara privat, lalu hanya bila memang hendak membuang data sintetis default jalankan `npm run reset:local -- --confirm-local-reset`. Command menolak mode AWS dan custom LOCAL_DATA_DIR. Jangan menjalankan reset ketika server masih menggunakan database.
