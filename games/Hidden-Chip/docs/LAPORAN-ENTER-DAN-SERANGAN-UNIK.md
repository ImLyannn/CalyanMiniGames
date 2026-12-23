# Laporan: Enter untuk kunci + satu lokasi hanya diserang sekali

## 1. Enter mengunci alokasi (khusus desktop)
- Aktif hanya di layar Fase alokasi pada perangkat dengan mouse/trackpad (`(hover: hover) and (pointer: fine)`). Layar sentuh tidak terpengaruh.
- Tombol "Tahan untuk kunci" tetap ada. Di desktop muncul petunjuk "Atau tekan Enter".
- Jika alokasi belum valid, Enter menampilkan daftar kesalahan dan tidak mengunci.
- Enter saat fokus di tombol atau pilihan (select) tetap fungsi aslinya. Enter di kolom angka menyimpan angka dulu, baru mengunci.
- Jeda animasi segel 450 ms; Enter berulang diabaikan.

## 2. Satu lokasi lawan hanya boleh diserang sekali
- Validasi (`allocationSystem.js`): dua serangan ke lawan + lokasi yang sama ditolak.
- Tombol "+ Tambah serangan" mengisi petak kosong pertama: lawan pertama Lokasi A, B, C, D, E, lalu lawan berikutnya.
- Pilihan Lokasi yang sudah dipakai serangan lain dinonaktifkan; lawan yang semua lokasinya sudah diserang juga dinonaktifkan.
- Ganti lawan: serangan pindah ke lokasi kosong pertama lawan itu (atau tetap di lokasi yang sama jika bebas).
- Jumlah chip tetap bebas ditambah/dikurangi.
- Tombol tambah nonaktif saat semua petak lawan sudah diserang.
- Bot: serangan ke petak yang sama digabung (total chip tetap), sehingga bot mengikuti aturan yang sama.

## Tes
`node tests/test.js` (101 kelompok, termasuk 6 tes baru), `node tests/enter-lock-smoke.js`, plus ui-smoke, npc-ui-smoke, history-ui-smoke, history-test, npc-test: semua lolos.
Catatan: generator serangan acak di tes lama diubah agar menggabungkan chip pada petak yang sama.
