# Laporan: Fitur History + Pembelajaran Bot dari Riwayat

## Yang ditambahkan
- Tombol **History** di main menu: daftar 5 game terakhir, lalu detail tiap game.
- Detail game: analisis kinerja per pemain, kartu pembelajaran bot, dan semua ronde (chip, alokasi pertahanan A-E dan serangan semua pemain/bot, kartu dibagikan/dipakai, hasil tiap pertarungan, gaya/risiko bot, prediksi bot vs pertahanan asli, side quest).
- Unduh JSON (satu game atau semua) untuk dianalisis di luar game.
- Disimpan di Local Storage kunci `hc.history.v1`. Game dicatat per ronde, jadi game yang tidak selesai tetap tersimpan sampai ronde terakhir.

## Pembelajaran bot
- Sebelum game, profil jangka panjang pemain (`hc.npc.memory.v1`) dicampur dengan "bentuk terbaru" dari history (bobot 0.8^k per game lama, pengaruh maksimal 50%): agresivitas, porsi serangan, serangan besar, lokasi serangan, lokasi pertahanan tinggi.
- Fair play tetap: yang dipelajari hanya baris pertarungan yang memang terungkap di layar hasil. Alokasi tersembunyi di history tidak dipakai (ada tesnya).

## Pembersihan data
- History selalu dipangkas ke 5 terbaru.
- Profil pembelajaran yang 60 hari tidak diperbarui dihapus otomatis (saat game dibuka, saat game selesai, atau tombol "Bersihkan data usang"), kecuali profil pemain yang masih ada di 5 history terakhir.
- Jika kuota penuh, teks efek kartu pada game paling lama dibuang lebih dulu; angka langkah tetap utuh dan kelima game tidak pernah dihapus.
- Ukuran: game 20 ronde 4 pemain sekitar 43 KB, jadi 5 game sekitar 215 KB.

## File
Baru: `js/gameHistory.js`, `js/historyView.js`, `css/history.css`, `tests/history-test.js`, `tests/history-ui-smoke.js`.
Diubah: `index.html`, `js/main.js`, `js/ui.js` (tombol menu), `js/roundSystem.js` (satu hook pencatatan), `js/npc.js` (campur prior), `js/npcMemory.js` (`prune`).

## Tes
`node tests/history-test.js`, `node tests/history-ui-smoke.js`; tes lama (`test`, `npc-test`, `npc-ui-smoke`, `ui-smoke`) tetap lolos. Hasil game identik dengan/tanpa History pada seed yang sama.
