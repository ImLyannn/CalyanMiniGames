# Hidden Coin: Laporan Battle Explanation & Reveal

## Ringkasan
Layar hasil pertarungan dan ringkasan ronde kini menjelaskan setiap hasil dari catatan perhitungan asli. Aturan permainan tidak diubah.

## Alur data (satu sumber kebenaran)
`Battle.resolveRound` (mencatat) -> `Report.all` (menyusun penjelasan, dipanggil sekali di `Round.resolve`) -> `s.result.report` dan `history[].report` -> `UI.battle` / `UI.summary` (hanya menampilkan).

## Yang dicatat Battle System (tambahan, perhitungan tidak berubah)
- Per peserta: `raw` (dasar + bonus - penalti sebelum dibatasi minimal 0), `delta`, `lostCoins`, `saved` (koin yang diselamatkan Reversal), `gachaBonus`, `protection`, `reversal`.
- Per efek kartu (`notes`): `cardId`, `ownerId`, `kind`, nilai bertanda, dan rincian Counter Attack (dasar + tambahan x penyerang tambahan).
- Per lokasi: `naturalWinners` (hasil tanpa Protection).

## Yang ditampilkan
- Tiap lokasi: lencana (Pertahanan berhasil / Lokasi direbut / Seri), kalimat hasil, rincian kekuatan tiap pihak (Dasar + efek kartu = total), status, perubahan koin, kotak Alasan, daftar Efek kartu dengan nilai sebelum dan sesudah.
- Ringkasan: rincian koin tiap pemain (koin awal, efek kartu ekonomi, koin sebelum battle, tiap lokasi, total battle, koin akhir).

## Keputusan yang mengikuti mekanik aktual (berbeda dari contoh di prompt)
- Serangan pemain berbeda tidak dijumlahkan: nilai tertinggi menang. Layar menjelaskan ini, bukan "Total Attack".
- Yang berpindah adalah koin dasar pihak yang kalah, bukan penalti tetap.
- Protection menjamin pemilik lokasi menang (bukan mencegah kehilangan koin). Reversal-lah yang mencegah kehilangan koin, tanpa mengubah pemenang.
- Counter Attack adalah bonus pertahanan (3+2n atau 4+3n), bukan bonus serangan.

## Privasi kartu (kebijakan baru)
Kartu yang benar-benar memengaruhi kekuatan atau perpindahan koin diungkap di layar hasil dan rincian koin. Kartu tanpa pengaruh tetap rahasia. Omniscience dan Total Surveillance tidak pernah diungkap dan tidak pernah jadi penyebab hasil. Layar alokasi dan Card Phase tetap rahasia. Teks How to Play diperbarui.

## Tes
Dua tes privasi lama (yang melarang nama kartu di layar hasil) diganti dengan tes kebijakan baru. Ditambah: 5 tes contoh dan 1 tes invarian pada 120 game acak (rincian = angka hitung aktual, zero-sum per lokasi, koin awal + kartu + battle = koin akhir). Total 59 kelompok tes lolos, UI smoke lolos.

## File
Baru: `js/battleReport.js`. Diubah: `js/battleSystem.js`, `js/roundSystem.js`, `js/ui.js`, `css/components.css`, `index.html`, `tests/*`.
