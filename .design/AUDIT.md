# Audit tampilan CampusCloud

Audit final lokal, **30 November 2026**, berdasarkan kontrak `DESIGN.md`, synthesis `REFERENCES.md`, browser journeys dan screenshot implementasi di `docs/evidence/`. Tidak ada redesign pada fase penutupan. Ini review sampel tampilan, bukan sertifikasi aksesibilitas atau usability study.

## Identitas dan kontrak

- Thesis tetap meja operasi kampus: room codes, lokasi/lantai, agenda 30 menit, status approval dan timestamp sensor membentuk hirarki utama.
- Navy rail, canvas terang, blue action, border ringan dan radius komponen mengikuti kontrak yang ditetapkan. Warna kategori pada ilustrasi ruangan merupakan aksen semantik yang ditinjau, bukan status booking/sensor.
- UI memakai font stack lokal `Inter, ui-sans-serif, system-ui, sans-serif`; Inter tidak diunduh. Rendering bergantung font OS; tidak diklaim identical antarsistem. Tidak ada network font/stock asset dependency.
- Ilustrasi denah dibuat internal dan ditandai ilustrasi/contoh; tidak ada foto, testimoni, endorsement atau occupancy metric yang diinventarisasi sebagai bukti nyata.
- Status memakai teks dan warna, booking availability terpisah dari gerakan PIR, nine AWS responsibilities tidak ditampilkan sebagai verified cloud.

## Review komponen representatif

| Komponen | Hasil pengamatan |
|---|---|
| Agenda room detail | Slot 30 menit, booked/available/selection dapat dibedakan, waktu WIB dan legend terbaca; 360px menjadi grid ringkas |
| Form booking | Label persistent, tanggal/jam/count/purpose, petunjuk durasi dan primary action muat 360px tanpa page overflow |
| Approval table | Informasi pemohon/room/time/status dan action berhirarki; hasil server terlihat pada screenshot admin |
| Attendance | Selector course, QR expiry, session/roster/correction tersusun jelas; screenshot menutup QR/token aktif |
| Private ticket | Detail dan timeline terpisah, lampiran berlabel privat/5 MiB, status action kontekstual |
| IoT chart | Sumbu suhu/RH, legend, timestamps dan history nyata lokal; animasi chart dinonaktifkan agar capture tidak berada di frame peralihan |
| Events detail | Publikasi, waktu/lokasi/kuota dan current registration dari server; CTA cancellation sesuai status |
| Mobile navigation | Drawer berfokus ke close, Escape menutup, focus kembali ke trigger; assertion Playwright PASS |

## Evidence yang ditinjau

- Desktop 1440px: `landing-desktop.png`, `student-dashboard-desktop.png`, `admin-bookings-desktop.png`, `lecturer-attendance-desktop.png`, `facility-ticket-desktop.png`, `iot-monitoring-desktop.png`, `event-detail-desktop.png`.
- Mobile 360px: `rooms-mobile-360.png`, `room-detail-mobile-360.png`; single-column layout dan controls diperiksa, directory/detail overflow assertions PASS.
- Tablet 768px: `rooms-tablet-768.png`; rail lebih sempit, filter membungkus, directory dua kolom, page-overflow assertion PASS.
- `lecturer-attendance-desktop.png` memiliki bidang **magenta mask Playwright**, termasuk field token tersembunyi. Itu redaksi screenshot, bukan warna/desain komponen aplikasi.

Desktop dashboard mengutamakan agenda dan latest room state; landing menggunakan denah/jadwal asimetris alih-alih metric marketing. Tabel digunakan untuk data kerja, cards untuk summary/ruang, chart hanya untuk persisted telemetry. Tidak ditambahkan blur, gradient text, floating blobs, fake trend/delta, testimonial atau pricing grid.

## Keyboard dan automated accessibility

Enam Chrome journeys terakhir PASS. Axe WCAG2 A/AA + WCAG2.1 AA nol violation pada landing, dashboard mahasiswa, directory mobile dan detail ruang mobile yang diuji. Skip-link focus ke `main`, initial drawer focus, Escape/focus restore diuji; reduced-motion support ada dalam CSS. Pada run awal, keyboard test mendahului authenticated shell; menunggu `main` visible memperbaiki readiness tanpa mengubah assertion atau menambahkan fixed sleep.

## Batas dan follow-up

- Belum screen-reader/zoom audit, comprehensive focus-trap/dialog matrix, kontras setiap komponen/state, atau Safari/Firefox/physical-device testing. Nol axe violation bukan klaim WCAG-conformant menyeluruh.
- Native date/file controls mengikuti bahasa browser/OS; screenshot Chrome memuat sebagian teks kontrol bahasa Inggris dan format native date. Label aplikasi tetap Indonesia/WIB; locale consistency dapat dipoles setelah cross-browser review.
- Teks metadata/caption cukup kecil pada beberapa panel padat; perlu evaluasi zoom dan pengguna nyata sebelum pilot institusi. Tidak diubah tanpa evidence karena kontrak visual/prototipe sudah konsisten.
- Tidak semua route diuji pada seluruh breakpoint. Tablet portrait mempertahankan rail dan dua kolom; sudah muat pada 768px, tetapi preference/usability belum diukur.
- CSV/full-data paging dan weekly calendar adalah backlog fungsional, bukan disamarkan dengan komponen visual nonaktif. User interview, task timing dan mobile touch ergonomics nyata belum dilakukan.

Tidak ditemukan defect tampilan yang menghalangi workflow lokal pada sampel terinspeksi. Lihat `docs/TEST_REPORT.md` untuk hasil dan cakupan test yang tepat.
