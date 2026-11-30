# Skenario presentasi 5–7 menit

**Mode bukti saat ini: lokal, semua identitas/data sintetis; AWS 0/9 verified.** Siapkan dua browser context (incognito/profile terpisah) agar token Student dan Admin/Dosen tidak saling tertimpa. `/login` memilih Mahasiswa (`student-ayu`), Dosen (`lecturer-nadia`), Admin (`admin-sarah`). Semua jam UI WIB; pilih tanggal besok/lusa dan interval masa depan.

Sebelum demo: `npm ci`, `cp .env.example .env` jika belum ada, `npm run dev`, buka `http://127.0.0.1:5173`. Periksa port/API, jam laptop dan browser. Jangan reset data yang ingin disimpan. Untuk rehearsal bersih, stop server lalu gunakan reset lokal eksplisit yang dijelaskan README. Simpan gambar fixture PNG/JPG sintetis kecil untuk upload. Tidak perlu internet setelah dependency terpasang; fitur kamera opsional, manual token tetap tersedia.

| Waktu | Aksi nyata dan narasi | Bukti yang diperlihatkan |
|---|---|---|
| 0:00–0:40 | Jelaskan booking tersebar dan follow-up manual; CampusCloud menyatukan request, attendance dan laporan dengan informasi sensor | Landing, badge prototipe/mode lokal; bukan klaim sistem resmi USK |
| 0:40–1:25 | Student → `/app/rooms` → ruang → tanggal besok, 09:00–10:00, count di bawah kapasitas, tujuan sintetis → kirim | Agenda 30 menit; status PENDING belum mengunci; `/app/bookings` |
| 1:25–2:10 | Admin context → `/app/bookings` → approve; Student refresh dan buka `/app/notifications` | APPROVED, agenda slot terisi, notifikasi persisted |
| 2:10–2:40 | Siapkan request kedua overlap lalu coba approve; tampilkan pesan konflik. Jika waktunya cukup, owner cancel sebelum mulai lalu slot kosong | 409 terkontrol. Tes paralel yang membuktikan dua request bersamaan ada pada test report, bukan ditiru sebagai klik serial |
| 2:40–3:35 | Dosen → `/app/attendance`, pilih mata kuliah sendiri, buka sesi. Student salin token lewat kanal demo privat, check-in; coba sekali lagi | QR/countdown, hadir server, duplicate ditolak, roster; hindari menampilkan token aktif pada screenshot rekaman |
| 3:35–4:20 | Student → `/app/facilities`, buat laporan AC/proyektor sintetis + gambar; Admin buka detail → IN_PROGRESS → RESOLVED dengan alasan | Private attachment dan timeline; jangan gunakan foto yang memuat identitas nyata |
| 4:20–5:15 | Admin → `/app/iot`, kirim dua sample Panas >30°C, lihat latest/alert; Uji invalid menunjukkan error. Normal untuk mengakhiri incident | Grafik sample tersimpan, recorded/receivedAt, simulator eksplisit; PIR bukan jumlah orang. Offline dapat ditunjukkan dari fixture yang sudah lama |
| 5:15–6:00 | Admin `/app/system` dan `/app/audit`; bila perlu proses outbox lokal | Sembilan target AWS SIMULATED, outbox SIMULATED tanpa email; audit berizin |
| 6:00–6:40 | Opsional `/app/events`: Student daftar, Admin peserta/CSV; jelaskan kuota dan pembatalan atomik | Detail kegiatan, capacity/count; CSV hanya baris yang dimuat |
| 6:40–7:00 | Ringkas hasil uji dari `TEST_REPORT.md`, arsitektur, keterbatasan dan cloud gate | Tunjukkan `AWS_EVIDENCE.md`, bukan console/bukti cloud yang belum ada |

Jika UI gagal karena proses/API mati, tampilkan error yang sebenarnya, jalankan ulang proses dan tunjukkan bahwa data tetap ada; jangan mengarang hasil. Screenshot `docs/evidence/` adalah fallback implementasi lokal, dengan tanggal pada test report. Kamera nyata, p95 API, usability target dan wawancara pengguna belum diukur.

Setelah presentasi: logout semua context, hentikan simulator/server. Tidak ada cleanup AWS untuk eksekusi lokal ini. Jika cloud kelak dipakai, stop/cleanup hanya melalui persetujuan terpisah dan prosedur `COST_AND_CLEANUP.md`.
