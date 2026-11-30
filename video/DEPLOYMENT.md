# Deployment halaman film

Status **LIVE**, terverifikasi pada **30 November 2026, 15:03 UTC**.

- Halaman publik: https://campuscloud-film-20261130.vercel.app
- MP4 langsung: https://campuscloud-film-20261130.vercel.app/CampusCloud-Motion-Demo-1080p.mp4
- Project: `campuscloud-film-20261130`, production deployment `dpl_5CP7CSqd26H6g8sML4dqVzuWktog`.
- Yang di-host: static player, film, poster, caption VTT, SVG/CSS/JS. Tidak mengunggah root repository, API, SQLite, local signing secret, `.env`, atau Playwright traces. `.env.local` sementara hasil Vercel link sudah dihapus; `.vercelignore` juga mengecualikan `.env*`.

**Batas scope:** ini deployment halaman film/demo, bukan aplikasi CampusCloud lengkap. Backend dan sembilan layanan AWS aktual masih belum dideploy/terverifikasi (**0/9**). Tidak ada resource AWS dibuat, recipient SNS ditambahkan, custom domain dibeli, atau IAM diubah.

## Bukti media dan browser

- MP4: 64,000 detik, 1920×1080, 30 fps, 1.920 frame, H.264 `yuv420p`, AAC stereo; 3.891.302 byte.
- SHA-256: `b5c1ec8f818fe478d0bf923246ff4d1bd89bb11dad5122ba6f678d74ed330a9c`.
- Full FFmpeg audio/video decode PASS. Audio sumber adalah synth score orisinal, tanpa clipped sample pada WAV; tidak ada voice-over.
- HTTP publik tanpa autentikasi: 200; MIME MP4 benar; HTTP Range `bytes=0-4095` menghasilkan 206 dan 4.096 byte.
- Browser Chrome/Linux melalui URL publik: metadata, video playback advancing, seek dari tombol bab, 12 cue teks Indonesia, no-autoplay, dan keyboard skip link PASS.
- Desktop 1440px dan mobile 390px: tidak ada horizontal overflow; selected axe `wcag2a/wcag2aa/wcag21aa` menghasilkan nol violations. Screenshot publik diperiksa; bukan audit semua browser/perangkat atau aksesibilitas menyeluruh.
- Hasil JSON dan screenshot: `video/output/media-verification.json`, `site-verification.json`, `live-verification.json`, `live-desktop.jpg`, `live-mobile.jpg`. Folder generated ini tersedia di workspace lokal dan diabaikan Git.

Ekspor pertama terhenti pada batas waktu proses dan tidak dipublikasikan. Ekspor final selesai dalam 136,6 detik dan diverifikasi 64 detik penuh sebelum disalin ke site. Capture script sempat memerlukan penyesuaian locator terhadap accessible name/status UI; tidak ada perubahan kode aplikasi untuk kebutuhan capture ini.

## Memperbarui film

Rebuild sesuai `video/README.md`, salin tiga aset final ke `video/site`, lalu:

```bash
node video/verify.mjs
cd video/site
npm exec --yes --package=vercel@68.0.0 -- vercel deploy --prod --yes
cd ../..
node video/verify.mjs --url=https://campuscloud-film-20261130.vercel.app
```

Perintah deploy memerlukan login Vercel terotorisasi. Men-deploy ulang halaman ini tidak mengaktifkan koneksi AWS.
