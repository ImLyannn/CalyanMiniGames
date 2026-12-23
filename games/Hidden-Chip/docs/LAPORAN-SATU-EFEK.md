# Hidden Coin: Laporan Penghapusan Fitur 2 Efek Kartu

## Keputusan
Delapan kartu yang punya dua efek kini hanya punya satu efek: efek kedua dipertahankan, efek pertama dihapus.

| Kartu | Efek yang dipertahankan | Efek yang dihapus |
|---|---|---|
| Reinforce (T1) | +1 pertahanan pada kelima lokasi | +2 pada satu lokasi |
| Precision (T1) | +2 serangan ke masing-masing dari dua lokasi lawan berbeda | +2 ke satu lokasi lawan |
| Sabotage (T1) | -2 pertahanan satu lokasi lawan dan -2 serangan penyerang lain di lokasi itu | -2 pertahanan saja |
| Mass Reinforcement (T2) | +2 pertahanan pada kelima lokasi | +1 pada kelima lokasi |
| Double Strike (T2) | +3 serangan dan -2 pertahanan di lokasi yang sama | +4 serangan |
| Fortification (T2) | +6 pada masing-masing dari dua lokasi berbeda | +6 pada satu lokasi |
| Counter Attack (T2) | +4 pertahanan, +3 per penyerang tambahan | +3 dan +2 per penyerang tambahan |
| Tax Collector (T2) | 2 koin dari seluruh lawan aktif (tanpa target) | 2 koin dari dua lawan pilihan |

Kartu satu efek lain tidak berubah.

## Perubahan kode
- `js/cardSystem.js`: definisi kartu memakai satu efek; parameter `mode` dan pesan "Pilih efek kartu yang valid" dihapus. `modes` tetap array berisi satu elemen supaya bentuk data (dan Battle System / Battle Report) tidak berubah.
- `js/ui.js`: tombol pilihan efek dan label "Efek 1/2" dihapus; panduan kartu diperbarui.
- `js/main.js`: aksi `pickMode` dan state `mode` dihapus; target awal selalu valid.
- `css/components.css`: aturan `.modes` dihapus.
- `tests/*`: tes per-efek ditulis ulang untuk efek tunggal; Battle Report (Counter Attack) disesuaikan ke 4+3n; UI smoke kini gagal bila ada pilihan efek.

## Dampak keseimbangan
Reinforce kini jauh lebih lemah di satu lokasi (+1 tersebar). Tax Collector lebih kuat di game 3-4 pemain (mengambil dari semua lawan). Simulasi ulang ada di `docs/sim/` (jalankan `node tests/simulate.js`).

## Tes
59 kelompok tes lolos, UI smoke lolos (17 jenis kartu lewat UI), simulasi berjalan.
