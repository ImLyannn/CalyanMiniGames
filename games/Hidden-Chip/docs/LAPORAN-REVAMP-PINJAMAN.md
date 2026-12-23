# Laporan: Revamp Kartu, Sistem Pinjaman, Eliminasi Jatuh Tempo

## 1. File yang dimodifikasi
- `js/economySystem.js`: ledger pinjaman (`lend`, `activateLoans`, `settleDue`, `closeLoansOf`, `balances`, `netLoss`, `stealable`), invarian ledger pinjaman di `check`.
- `js/cardSystem.js`: Stipend (pinjaman), Economic Boom (+3), Tax Collector (3 undian), Omniscience (info 6 ronde + pinjaman 4 koin 2 ronde), deskripsi, field durasi.
- `js/roundSystem.js`: `startAllocation` (pencairan pinjaman, Tax acak, guard panggilan ganda), `resolve` (urutan baru, penagihan, eliminasi, pelunasan akhir game).
- `js/gameState.js`: `loans`, `forgiven`.
- `js/battleReport.js`: baris pembayaran pinjaman, agregasi pencurian, `cards` (narasi per kartu).
- `js/ui.js`: panel Pinjaman (pemilik saja), rincian pembayaran, "Efek kartu ronde ini", teks aturan.
- `tests/test.js` (59 -> 79 kelompok), `tests/simulate.js` (metrik baru), `docs/sim/revamp-*.md`.
Tidak diubah: kartu lain, Battle System, alokasi, config, `main.js`.

## 2. Perubahan kartu
| Kartu | Sebelum | Sesudah |
|---|---|---|
| Stipend | +3 permanen | pinjaman 3 koin, 1 ronde |
| Economic Boom | +5 | +3 permanen |
| Tax Collector | 2 koin dari tiap lawan | 3 undian terpisah, 1 koin per undian, total maks 3 |
| Omniscience | info 3 ronde | info 6 ronde + pinjaman 4 koin selama 2 ronde berikutnya |
| Recovery | kerugian kotor battle | kerugian bersih ronde lalu (battle + pencurian, untung-rugi saling kurang, pinjaman tidak dihitung) |

## 3. Sistem pinjaman
Catatan di `s.loans` (id, pemain, kartu, jumlah, startRound, dueRound, status, paid, forgiven), terpisah dari saldo. `Economy.balances(s, pid)` memberi total, koin milik sendiri, koin pinjaman, kewajiban, jatuh tempo terdekat. Status: scheduled -> active -> repaid | written_off | cancelled. Koin pinjaman menambah `created` saat cair dan menguranginya saat ditarik, sehingga `total = startTotal + created` selalu berlaku.
Pembayaran menarik maksimal sampai saldo 5. Jika saldo akhir <= 5, pemain tereliminasi dengan saldo 5. Selisih yang tidak bisa ditarik dicatat `forgiven`, bukan koin baru lain.

## 4. Timing
- Stipend: cair di awal alokasi ronde pemakaian, ditagih setelah semua battle ronde itu.
- Omniscience: ronde aktivasi saldo tetap; cair di awal alokasi ronde berikutnya; ditagih setelah battle ronde kedua (setara awal ronde ketiga berikutnya).
- Urutan resolve: battle -> pinjaman jatuh tempo -> eliminasi -> (jika game berakhir) pelunasan sisa pinjaman -> eliminasi.
- Pemain tereliminasi: pinjaman terjadwal dibatalkan, pinjaman aktif dihapus (ledger `writeoff`).

## 5-6. Hasil tes
`node tests/test.js`: 79 kelompok lolos (dijalankan berulang, sebagian acak). Baru: 20 kelompok (skenario spesifikasi: Stipend saldo 8, Omniscience saldo 8, pinjaman bersamaan, akhir game, Tax 2/3/4 pemain dan distribusi 6000x, Recovery net, Reversal vs pinjaman, 600 game acak dengan invarian ledger). 10 tes lama diperbarui karena memeriksa mekanik lama (Stipend/Boom/Tax/Omniscience 3 ronde, laporan koin). Tes mutasi: 12 perusakan sengaja, semua terdeteksi (satu perlu tes tambahan). `node tests/ui-smoke.js` lolos.

## 7. Simulasi (15.000 game: 5.000 per 1v1/3/4 pemain, durasi 12/15/20, seed 7)
Sumber: `docs/sim/revamp-sebelum.md` dan `revamp-sesudah.md`. Win vs netral pemakai (sebelum -> sesudah):
Stipend +19.1% -> +1.7%; Economic Boom +23.7% -> +13.3%; Tax Collector +35.6% -> +28.6%; Omniscience -22.0% -> -15.4%; Total Surveillance +36.9% -> +37.9% (tidak diubah).
Tax Collector: rata-rata 2.96 koin tercuri per pakai (sebelumnya 4.11); pola 4 pemain 2-1-0 30.4%, 1-1-1 8.6%, 3-0-0 8.3%; pencurian kurang dari 3 koin ~1.5%.
Pinjaman: Stipend lunas penuh 95.4%; Omniscience 78.5% (686 dari 9.227 dibatalkan sebelum cair). 9.0% eliminasi langsung akibat jatuh tempo (Omniscience 1.428, Stipend 426). Koin tercipta/game 3.47 -> 1.81.
Total Surveillance: pemakai mengalokasikan 8.18 koin serang vs 4.89 pemain lain.

## 8. Bug / risiko yang ditemukan
Tidak ada bug engine lama pada kartu yang tidak diubah. Risiko desain yang dicegah lewat tes: pinjaman cair/ditagih ganda, pinjaman cair untuk pemain tereliminasi, pinjaman menggantung di akhir game, kerugian Recovery dihitung ganda.

## 9. Keterbatasan
- AI simulasi tidak memakai informasi Omniscience dan menghabiskan koin pinjaman; angka Omniscience negatif adalah artefak AI. Win rate Recovery pemakai negatif karena efek seleksi (dipakai setelah rugi).
- Pinjaman yang dihapus saat pemain tereliminasi/ditagih sebagian tetap tercatat sebagai koin tercipta (Omniscience 2.907 koin, Stipend 531 koin di 15.000 game).
- Tampilan di browser sungguhan belum diuji.

## 10. Rekomendasi (butuh keputusan Anda)
Tax Collector (+28.6%), Total Surveillance (+37.9%), dan Economic Boom (+13.3%) masih dominan di simulasi. Total Surveillance tidak diubah sesuai instruksi; datanya ada, tetapi AI memakai intel secara sempurna, jadi uji dengan pemain manusia dulu. Pertimbangkan Tax Collector 2-3 undian atau syarat saldo minimum korban lebih tinggi.
