# Audit film dan halaman penayangan

Tanggal: 30 November 2026. Scope: motion product film dan static player, terpisah dari kode aplikasi CampusCloud.

- Identitas mengikuti palette navy/blue/light CampusCloud. Blueprint ruang, kode kelas, slot waktu, status booking dan screenshot alur asli menjadi pengikat visual.
- Tiga belas screenshot baru berhasil diambil melalui workflow lokal; database terisolasi dan dihapus setelah capture. Tidak memodifikasi `.local` pengguna. Token mahasiswa dikosongkan sebelum capture dan QR dosen dimask; film menggunakan QR ilustrasi nonaktif dengan label.
- Sembilan board utama dan dua belas sampel transition/ending diperiksa secara visual. Heading/label tidak keluar dari frame 1920×1080. Crop adegan kehadiran diperbaiki untuk memperlihatkan success feedback dan row kehadiran; heading monitoring diperkecil untuk memberi jarak dari screen.
- Static player diperiksa secara visual pada 1440px dan 390px; tidak ada horizontal overflow. Hierarki desktop/mobile sengaja berbeda; daftar bab memanfaatkan row berurutan, tanpa grid kartu dekoratif.
- Selected axe checks `wcag2a`, `wcag2aa`, `wcag21aa` pada kedua viewport awal menghasilkan nol violations. Ini bukan audit WCAG menyeluruh. Verifikasi media final dan hasil domain publik dicatat terpisah di `video/output` setelah render/deployment.
- Audio sumber orisinal: stereo 48 kHz, 64 detik, sample peak 0,78, tanpa clipped sample pada WAV. Tidak ada voice-over, stock music, clone suara, stock footage, klaim test cloud atau test kamera fisik.
- Native player memakai explicit user playback, caption track, transkrip dan tombol unduh; halaman mengikuti reduced-motion. Film tetap memiliki animasi, dan versi deskripsi teks tersedia melalui transkrip.
- Referensi brand/motion dan design contract film dicatat di `video/README.md`; tidak mengganti design system aplikasi. Keterbatasan: review pada Chrome/Linux, bukan tes perangkat iOS/Android, screen reader, semua browser atau produksi AWS.
- Penutupan: ekspor final 64 detik/1.920 frame lolos full decode; player lokal dan domain Vercel publik lolos media playback/seek/caption/keyboard serta selected axe desktop/mobile. Hasil publik dan batas scope tercatat di `video/DEPLOYMENT.md`. Tidak ada perubahan UI aplikasi/backend AWS.
