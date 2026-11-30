# CampusCloud — motion product film

Film dan halaman penayangan sudah live: https://campuscloud-film-20261130.vercel.app. Bukti publik/media dan batas deployment ada di [DEPLOYMENT.md](DEPLOYMENT.md); ini halaman film, sementara backend AWS tetap belum terhubung.

Deliverable: film motion graphic 64 detik, 1920×1080, 30 fps, MP4 H.264/AAC. Bahasa Indonesia untuk feature copy, brand tagline asli di closing. Audio instrumental dan transition accents disintesis khusus; tanpa voice-over dan tanpa musik berhak cipta pihak lain. Subtitle Indonesia disediakan terpisah sebagai SRT/VTT.

## Arah desain

Meja operasi kampus berubah menjadi film produk: tipografi besar dan terukur, blueprint ruang sebagai pengikat visual, pergantian navy/light, screenshot aplikasi asli, camera drift pelan, reveal berurutan, line draw, status transitions, dan beat 120 BPM. Ikuti palette `.design/DESIGN.md`; tidak ada gradient/glow, fake 3D dashboard, avatar AI, stock footage, maupun klaim university endorsement.

Typography film menggunakan font lokal Noto Sans Display Regular/Medium/Bold/ExtraBold dan DejaVu Sans Mono, dengan fallback DejaVu Sans. Margin aman 96 px; judul 74–129 px, feature copy 26–33 px, label 18–23 px. Screenshots mempertahankan typography UI asli. Radius screen 16 px dan phone 32 px, shadow hanya untuk pemisahan screenshot dari canvas. Wipe 520 ms, stagger 120–350 ms, entrance ease-out quart, pembacaan statis beberapa detik setiap scene. Player tidak autoplay dan mengikuti reduced-motion untuk dekorasi halaman.

Referensi publik yang dibaca 30 November 2026 (text crawl, bukan klaim menonton referensi video):

- IBM Carbon motion overview, https://carbondesignsystem.com/guidelines/motion/overview/ — gerak produktif untuk informasi dan gerak ekspresif untuk transisi utama. Dipinjam prinsip hirarki/easing; font, aset dan brand IBM tidak dipakai.
- Linear brand guidelines, https://linear.app/brand — ruang lega di sekitar wordmark dan penggunaan logo yang konsisten. Tidak menyalin logo, palette atau komposisi Linear; gerak/typography situs tidak diklaim terobservasi dari text crawl.
- Authority visual utama tetap CampusCloud: warna yang sudah disepakati, denah orisinal, kode ruang, slot waktu dan label status.

## Storyboard

| Waktu | Adegan | Isi |
|---|---|---|
| 00–06 | Brand ouverture | Ruang untuk ide besar; blueprint ruang dan slot |
| 06–12 | Tiga peran | Dashboard asli; mahasiswa, dosen, admin |
| 12–18 | Cari dan ajukan | Form/jadwal reservasi asli |
| 18–24 | Persetujuan | Approval asli + status motion PENDING → APPROVED |
| 24–33 | Kehadiran | Check-in benar-benar tercatat; QR grafis berlabel ilustrasi/tidak aktif |
| 33–42 | Fasilitas | Lampiran privat, penanganan dan timeline asli |
| 42–52 | Monitoring | Chart/sample lokal asli, suhu/RH dan batas interpretasi PIR |
| 52–58 | Mobile/kegiatan | Dua tampilan asli, bukan device mockup berbayar |
| 58–64 | Brand closing | Hasil test lokal + AWS belum deployed/verified |

Semua UI berasal dari aplikasi lokal dengan akun/data sintetis. Capture menggunakan server sendiri di port 4104/5204 dan database sementara yang dibersihkan, bukan `.local` pengguna. QR/token tidak dipublikasikan. QR grafis dalam film adalah ilustrasi nonaktif; bukan bukti scan kamera/perangkat fisik. Film adalah presentasi motion graphic berbasis screenshot workflow nyata, bukan rekaman layar kontinu atau bukti integrasi cloud.

## Rebuild lokal

Prasyarat: dependency aplikasi sudah terpasang, Google Chrome, Python 3.11+, Pillow/numpy, FFmpeg dengan libx264, font Noto Sans Display atau DejaVu. Jangan mengubah dependency aplikasi untuk rendering.

```bash
node video/capture.mjs
python3 video/render.py --preview
python3 video/render.py --render
```

Output ada di `video/output/`: MP4, poster, storyboard, frame boards, score WAV, dan SRT/VTT. `video/assets/manifest.json` merekam waktu/path capture tanpa token. Folder generated diabaikan Git; source capture/render dan dokumentasi tetap dapat dilacak.

Untuk menyiapkan halaman setelah render, salin MP4, poster JPG dan VTT dari `video/output/` ke `video/site/`, kemudian jalankan `node video/verify.mjs`. Verifier menyalakan static server sementara, menguji HTTP Range, metadata/pemutaran/seek video, skip link, overflow pada mobile, dan selected automated WCAG checks. Verifikasi domain publik menggunakan `node video/verify.mjs --url=https://DOMAIN-YANG-SUDAH-DITERBITKAN`. Hasil dan screenshot QA berada di `video/output/`; pemeriksaan ini bukan audit aksesibilitas menyeluruh atau uji semua browser.

## Publikasi Vercel

`video/site` adalah halaman penayangan video/preview saja. Tidak menyediakan login publik, endpoint akun demo, API SQLite, atau koneksi AWS. Deployment situs ini tidak sama dengan deployment aplikasi lengkap. Seluruh sembilan AWS services masih belum dideploy/verified; lihat `docs/AWS_EVIDENCE.md`. Frontend aplikasi penuh memerlukan API HTTPS/Cognito yang benar dan verifikasi cloud tersendiri.

Hanya aset publik hasil render dipindah ke `video/site`. Jangan deploy root repository, `.env`, `.local`, database, original signing material atau Playwright traces. CLI Vercel yang dipakai harus menggunakan sesi akun terotorisasi; tidak ada pembelian domain/custom resource atau paket berbayar yang diperlukan oleh source ini. URL deployment dilaporkan hanya setelah tool mengonfirmasi deploy dan HTTP playback diverifikasi.
