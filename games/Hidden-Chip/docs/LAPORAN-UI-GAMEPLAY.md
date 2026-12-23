# Laporan: UI jadi gameplay + istilah "Chip"

Logika game (economy, battle, kartu, round) tidak diubah. Yang berubah hanya tampilan, istilah, dan efek.

## Istilah
- "Koin" menjadi **Chip** di seluruh teks game, laporan battle, ledger, pesan error, dan tes. "Koin Sementara" menjadi **Chip Sementara**.
- Judul menjadi **Hidden Chip**. Nama kode internal (`coins`, dll.) tidak diubah. Laporan lama di docs sengaja tidak diubah.

## Alur layar
1. **Menu**: tumpukan chip jatuh satu per satu, tombol suara/getar di pojok.
2. **Handoff**: tombol harus **ditahan 0,7 detik** agar layar tidak terbuka tanpa sengaja.
3. **Alokasi**: lima "file" A-E seperti kolom papan catur. Tiap file punya tumpukan chip gading (bertahan), tombol + di atas dan - di bawah (tahan untuk menambah cepat). Serangan berwarna merah, cadangan berwarna kuningan.
4. **Tekanan**: tepi layar berdenyut. Makin banyak chip yang dipertaruhkan, makin cepat denyutnya dan warnanya bergeser dari biru ke kuning ke merah.
5. **Kunci**: tahan 1,5 detik, jantung berdetak makin cepat, lalu segel menutup. Keputusan tidak bisa dibatalkan.
6. **Reveal**: kartu pertarungan tertutup ("?"), dibuka satu per satu dari angka terkecil ke terbesar. Pertarungan tipis (selisih 0-1) diperlambat. Tombol "Lewati animasi" tersedia. Rincian lengkap tetap ada di "Lihat rincian".
7. **Akhir**: peringkat dengan tumpukan chip dan sorotan pemenang.

## Suara dan getar
Suara dibuat dengan WebAudio (tanpa file aset), getar memakai Vibration API bila perangkat mendukung. Satu tombol di pojok mengaktifkan/mematikan keduanya dan pilihannya diingat.

## Aksesibilitas
Papan ketik (Enter/Spasi) langsung menjalankan tombol tahan. `prefers-reduced-motion` mematikan animasi dan reveal langsung terbuka. Tidak ada scroll horizontal di lebar 320px.

## File
- Baru: `js/fx.js`, `css/game.css`
- Diubah: `js/ui.js`, `js/main.js`, `index.html`, `css/*.css`, teks "koin" di `js/*.js` dan `tests/*.js`

## Tes
- `tests/ui-smoke.js` lolos (40 game penuh lewat UI).
- `tests/test.js`: 78 lolos, 4 gagal. Keempat kegagalan itu sudah ada **sebelum** perubahan ini (tes mengharapkan teks deskripsi kartu lama: Tax Collector, Economic Boom, dan deskripsi kartu satu efek) dan tidak disentuh.
