# Publisher telemetry sintetis

Node/TypeScript publisher memakai shared schema dan MQTT.js. Default **lokal**, maksimal **10 pesan**, interval **60 detik**; tidak berjalan terus tanpa batas. Semua output berlabel SYNTHETIC. Jalankan dari root repository setelah `npm ci`.

## Lokal tanpa AWS

Mulai `npm run dev` atau API hasil build. Default endpoint `http://127.0.0.1:4000/v1`; `LOCAL_API_URL` hanya menerima loopback HTTP. Publisher memperoleh token admin sintetis lewat endpoint lokal; token tidak dicetak. Mengganti URL ke host publik ditolak.

```bash
npm run iot:simulate -- --count 2 --interval 1 --pattern normal
npm run iot:simulate -- --count 2 --interval 1 --pattern hot
npm run iot:simulate -- --count 1 --pattern no-motion
npm run iot:simulate -- --count 1 --pattern invalid
npm run iot:simulate -- --count 1 --pattern disconnect
```

| Pola | Hasil |
|---|---|
| normal | Suhu 26–26,8°C, RH 62–65%, motion true; tersimpan API |
| hot | Suhu 32/33°C; dua sampel baru berurutan memicu satu alert jika belum incident/cooldown |
| no-motion | Valid sample dengan motion false; bukan klaim ruangan kosong |
| invalid | Suhu 99°C; lokal mengharapkan HTTP 400, tidak tersimpan |
| disconnect | Tidak mengirim pesan; latest lama tetap ada, menjadi stale ≥180s/offline ≥600s |

`--count` 1–100, `--interval` 1–3600 detik, `--device` default `esp32-1`, `--room` default `lab-iot`. Topik dibentuk `campuscloud/usk/<room>/telemetry`. Device/room harus sesuai mapping persisted, bukan dipindahkan lewat payload. `.env` root otomatis dimuat oleh npm script; untuk API isolated, override `LOCAL_API_URL` secara eksplisit di terminal.

Payload strict: `schemaVersion:1`, UUID `messageId`, deviceId/roomId, UTC `recordedAt`, `temperatureC`, `humidityPct`, boolean `motionDetected`, optional `batteryPct`. Server menambah receivedAt dan memvalidasi range, mapping dan skew. Message ID selalu baru per sample, termasuk hot. Duplicate/order/freshness diuji terpisah memakai fake clock pada unit tests.

`Ctrl+C`/SIGTERM menghentikan loop dan menutup koneksi MQTT; tidak ada auto-reconnect tanpa batas. Delay hingga 15 detik dapat terjadi ketika initial TLS connect sedang berlangsung. Output QoS publish menunjukkan broker acknowledgement, **bukan** bukti Lambda/DynamoDB berhasil; verifikasi history/log secara terpisah.

## MQTT TLS nyata — gate deployment

Belum dijalankan. Membutuhkan explicit deployment/usage approval, endpoint ATS, Thing `esp32-1`, certificate unik aktif dan attached policy, rule/handler/IAM, serta data sintetis/mapping cloud. Lihat `docs/AWS_SETUP.md`. Jangan membuat resource atau memakai akun lab hanya karena command tersedia.

Atur env privat berikut tanpa mencetak isi: `IOT_ENDPOINT` (hostname ATS tanpa scheme), `IOT_CERT_PATH`, `IOT_KEY_PATH`, `IOT_CA_PATH` (absolute paths di luar repo); public Amazon Root CA berasal sumber resmi AWS. Private key/cert tidak boleh masuk chat, screenshot, artifact atau git. Gunakan file permissions ketat. `.env.example` hanya nama, bukan isinya.

```bash
# Hanya setelah akun, resource dan traffic MQTT disetujui:
ALLOW_AWS_MQTT=yes npm run iot:simulate -- \
  --mode mqtt --device esp32-1 --room lab-iot --count 2 --interval 60 --pattern normal
```

TLS `mqtts`, port 8883, CA verification aktif, client ID sesuai Thing, QoS 1, connect timeout 15 detik, reconnect off. Endpoint harus cocok ATS AWS. Pola invalid dilarang pada MQTT. Penggunaan `disconnect` berhenti tanpa sample setelah konfigurasi/koneksi awal; gunakan Ctrl+C dan pantau freshness bila ingin menghentikan publisher yang sudah berjalan. Cabut certificate lewat operator berizin setelah demo atau saat kompromi.

## ESP32 opsional

Firmware fisik belum dibuat/diuji karena tidak diminta sebagai deliverable wajib. Jika nanti memakai ESP32+DHT22+PIR, pertahankan schema/topic/certificate unik per perangkat, sinkronisasi UTC, interval 60 detik, retry bounded dan jangan hardcode private key di repository. Kalibrasi/range sensor dan PIR tidak dianggap bukti keselamatan atau okupansi tepat.

## Bukti CLI

`npm run test:smoke` menjalankan API produksi lokal dengan database sementara pada port 4102, memeriksa persistence restart, kelima pola di atas dan outbox SIMULATED. Ini smoke lokal; **bukan** MQTT/cloud/physical-device integration test. Tidak mengirim email.
