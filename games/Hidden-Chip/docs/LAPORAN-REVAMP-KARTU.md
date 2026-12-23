# Hidden Coin: Laporan Revamp Card System

## A. Ringkasan perubahan
Semua kartu kini punya daftar `modes` (kartu satu efek punya satu mode). Efek diterjemahkan ke modifier di satu tempat (`Cards.toModifiers`) dan dihitung hanya oleh `Battle.resolveRound`. Tidak ada sistem modifier kedua.

| Kartu | Hasil |
|---|---|
| Reinforce | Efek 1: +2 satu lokasi. Efek 2: +1 kelima lokasi |
| Precision | Efek 1: +2 satu lokasi lawan. Efek 2: +2 pada dua lokasi lawan berbeda, bonus dihitung terpisah (tidak jadi +4) |
| Scout | Dihapus total |
| Sabotage | Efek 1: -2 pertahanan. Efek 2: -2 pertahanan dan -2 serangan semua penyerang lain di lokasi itu (pengguna kebal) |
| Mass Reinforcement | Efek 1: +1, efek 2: +2 pada kelima lokasi |
| Double Strike | Efek 1: +4 serangan. Efek 2: +3 serangan dan -2 pertahanan di lokasi yang sama |
| Fortification | Efek 1: +6 satu lokasi. Efek 2: +6 pada dua lokasi berbeda |
| Counter Attack | Efek 1: 3+2n. Efek 2: 4+3n (n = penyerang tambahan, pemain sama dihitung sekali) |
| Tax Collector | Efek 1: 2 koin dari dua lawan berbeda. Efek 2: 2 koin dari semua lawan aktif. Batas eliminasi tetap dijaga Economy |
| Protection | Lokasi terpilih dijamin menang saat diserang (efek khusus di Battle Resolution, bukan angka besar) |
| Omniscience | Saat Allocation Phase, pemakai melihat nama pemain + nama kartu yang benar-benar dipakai pemain lain di ronde itu. Hanya untuk pemakai |
| Last Gambit | Di tiap lokasi yang diserang pemakai: -3 pertahanan, -3 serangan penyerang lain; pemakai kebal. Efek lama (urutan alokasi, intel serangan) dihapus |
| Reversal | Jika pemakai kalah (menyerang/bertahan), koin dasarnya tidak berkurang dan tidak masuk hadiah. Hasil battle tidak dibatalkan |
| Imperial Decree, Absolute Territory | Dikeluarkan dari pool; definisi disimpan di `HC.Cards.ARCHIVED` (bukan array aktif) |
| Stipend, Penetration, Recovery, Economic Boom, Total Surveillance | Tidak diubah |

## B. File yang dimodifikasi
- `js/cardSystem.js`: ditulis ulang. Definisi kartu berbasis mode, 17 kartu aktif, validasi mode/target (termasuk dua target berbeda), `toModifiers`, data Omniscience, arsip nonaktif.
- `js/battleSystem.js`: modifier baru (atkPenalty, defPenaltyIfAttacking, gambit), Protection sebagai jaminan menang, Reversal sebagai perlindungan koin dasar, jalur Absolute/voided dihapus.
- `js/roundSystem.js`: Tax mode 2, snapshot Omniscience, modifier dari `toModifiers`, catatan "terpakai" per kartu.
- `js/gameState.js`: field `lastAlloc` (menggantikan `gambit`) dan `omniscience`.
- `js/ui.js`: tampilan dua efek, pilihan mode sebelum target, dua target dengan opsi duplikat dinonaktifkan, tombol Konfirmasi nonaktif bila target tidak valid, panel Omniscience, panduan kartu diperbarui.
- `js/main.js`: aksi `pickMode`, target default selalu valid, auto-koreksi target kembar.
- `css/components.css`: satu aturan `.modes` untuk tombol pilihan efek.
- `tests/test.js`, `tests/simulate.js`, `tests/ui-smoke.js` (baru), `docs/sim/*`.

Tidak diubah: `config.js`, `economySystem.js`, `allocationSystem.js`, `gameSetup.js`, jadwal/pengacakan tier, modal, batas inventaris/penggunaan.

## C. Kartu aktif (17)
- Tier 1 (6): Stipend, Penetration, Reinforce, Precision, Recovery, Sabotage
- Tier 2 (7): Mass Reinforcement, Double Strike, Economic Boom, Fortification, Counter Attack, Tax Collector, Protection
- Tier 3 (4): Omniscience, Last Gambit, Reversal, Total Surveillance

## D. Kartu dihapus
Scout (dihapus total), Imperial Decree dan Absolute Territory (nonaktif, hanya di `ARCHIVED`). Diuji: tidak ada di `CARDS`, `get()` mengembalikan undefined, tidak pernah dibagikan dalam 400 game acak, tidak bisa dipakai.

## E. Hasil testing
- `node tests/test.js`: 49 kelompok tes lolos, 0 gagal (diulang 6 kali, sebagian acak). Sebelum revamp: 35 kelompok. 10 kelompok lama yang memeriksa mekanik lama (Scout/Omniscience lama, Last Gambit lama, Reversal-batalkan-hasil, Absolute/Imperial, Protection lama, pengurutan alokasi) diganti dengan versi sesuai spesifikasi; 24 kelompok baru. Tes lama yang masih valid (battle, validasi, pembagian kartu, eliminasi, properti 3000 pertarungan, game penuh 360x, privasi) dipertahankan; properti diperketat (koin dasar, kemenangan Protection, hadiah).
- Uji mutasi: 8 perusakan engine disengaja (penalti kena pemakai, Protection tidak menjamin, Reversal tidak melindungi, Counter menghitung salah, Tax mode 2 salah, Precision jadi +4, Omniscience bocor lintas ronde, Scout masuk pool) semuanya terdeteksi.
- `node tests/ui-smoke.js`: 40 game lewat handler `main.js` dengan DOM tiruan, ~338 pemakaian kartu, seluruh 16 kombinasi kartu x efek.
- Kesalahan ditemukan: tidak ada bug engine. Dua kesalahan ada di tes baru yang saya tulis (ekspektasi aritmetika Protection dan regex atribut `selected`); keduanya diperbaiki.
- Belum diverifikasi: tampilan responsif di browser sungguhan (tidak ada browser di lingkungan ini). Hanya string render, logika CSS, dan DOM tiruan yang diuji.

## F. Simulasi (5000 game per jumlah pemain, durasi campuran, seed 7; engine lama vs baru dengan skrip yang sama)
Gabungan 2+3+4 pemain:

| Metrik | Sebelum | Sesudah |
|---|---|---|
| Rata-rata ronde | 11.77 | 11.60 |
| Game selesai sebelum ronde akhir | 55.1% | 56.4% |
| Pemain tereliminasi | 44.9% | 45.7% |
| Pertarungan yang pemenangnya berbeda dari "koin dasar tertinggi" (kemenangan akibat kartu) | 1.2% | 2.3% |
| Win rate Aggressive / Defensive / Balanced / Random | 47.8 / 21.5 / 29.6 / 34.5 | 49.0 / 22.0 / 29.6 / 32.3 |

Kartu yang direvamp (selisih win rate pemakai terhadap netral): Reversal -0.4% menjadi +8.6% (efek terpakai 16.8% menjadi 93.8%); Last Gambit -9.3% menjadi +2.7%; Protection -8.1% menjadi -5.8% (menentukan hasil di 48% pertarungan di lokasi terlindungi); Fortification -8.7% menjadi -0.3%; Double Strike +1.6% menjadi -2.9%; Counter Attack -7.4% menjadi -8.3%; Omniscience -9.7% menjadi -21.6%.

Reversal menyelamatkan koin di 2.0% pertarungan (rata-rata 2.3 koin). Pengaruh terhadap agresivitas tidak terukur karena AI simulasi tidak memodelkan Reversal (koin serangan per pemain-ronde 4.92 menjadi 5.16 hanya perubahan campuran kartu).

Keterbatasan: AI memilih efek secara acak 50/50, tidak memakai informasi Omniscience (angka Omniscience rendah adalah artefak AI, bukan bukti kartu lemah), dan Last Gambit berpindah kategori (Information menjadi Manipulation) sehingga preferensi AI ikut bergeser. Aliran RNG kedua engine berbeda sehingga selisih di bawah ~2 poin masih dalam noise. Ini alat evaluasi, bukan bukti keseimbangan. Tidak ada angka kartu yang saya ubah.

## G. Potensi masalah dan keputusan yang butuh persetujuan
Asumsi yang saya ambil (spesifikasi tidak eksplisit):
1. Precision efek 2 dan "lokasi berbeda": dua target harus berbeda sebagai pasangan (pemain, lokasi). Lokasi A milik P2 dan lokasi A milik P3 dianggap berbeda. Jika Anda ingin huruf lokasi harus berbeda, ubah satu baris di `validateUse`.
2. Double Strike efek 2: -2 pertahanan hanya berlaku bila pemakai ikut menyerang lokasi itu (serupa Last Gambit). Spec hanya memberi contoh saat pemakai menyerang.
3. Sabotage efek 2: -2 serangan berlaku untuk penyerang lain di lokasi target walau pemakai sendiri tidak menyerang lokasi itu.
4. Tax Collector efek 1 pada game 2 pemain: hanya ada satu lawan sehingga "dua lawan berbeda" mustahil; perilaku lama dipertahankan (mengambil dari satu lawan).
5. Protection: penyerang yang kalah tetap kehilangan koin dasar dan pemilik lokasi menerima hadiah (aturan normal), sesuai contoh.
6. Omniscience menampilkan juga kartu informasi pemain lain (mis. Total Surveillance) dan menampilkan "tidak ada yang memakai kartu" bila kosong.

Risiko desain:
- Pool Tier 3 kini hanya 4 kartu. Pada game 4 pemain setiap pemain pasti mendapat satu, jadi seluruh 4 kartu Tier 3 selalu beredar dan Total Surveillance (+33% di simulasi) selalu ada. Total Surveillance tidak diubah sesuai scope.
- Kartu di luar scope tetap dominan di simulasi: Tax Collector (+34%), Economic Boom (+25%), Stipend (+17%). Tax mode 2 (6 koin pada 4 pemain) kemungkinan memperkuat Tax Collector. Perlu keputusan Anda.
- Reversal (+8.6%) dan Last Gambit kini lebih kuat dari sebelumnya; Counter Attack tetap lemah. Pantau, jangan otomatis diubah.
- Interaksi yang belum diuji manusia: kombinasi tiga kartu lintas pemain pada lokasi yang sama hanya diuji lewat contoh unit (Sabotage 2 + Last Gambit + Reinforce), bukan semua permutasi.
- Bug lama tidak berkaitan yang tidak diubah: dokumen lama (`LAPORAN-PERUBAHAN.md`, `simulasi-*.md`) masih menyebut 20/22 kartu lama dan hanya arsip.

## H. Kesimpulan
- Berhasil secara fungsional: ya, berdasarkan 49 kelompok tes, uji mutasi, dan smoke test UI.
- Konsisten dengan spesifikasi: ya, dengan 6 asumsi di atas yang perlu Anda konfirmasi.
- Lulus regression: ya untuk suite yang ada (2/3/4 pemain, 12/15/20 ronde, eliminasi, pengacakan, privasi), setelah memperbarui 10 tes yang memang menguji mekanik lama.
- Perlu evaluasi balancing lanjutan: ya (Tier 3 berukuran 4, Tax/Boom/Stipend, Reversal, Total Surveillance). Verifikasi tampilan responsif di browser nyata juga masih diperlukan.

## Addendum: Omniscience (durasi 3 ronde + inventaris dinamis)
- File: `js/cardSystem.js` (kategori Information Dominance, `omniActive`, `omniInventory`), `js/gameState.js` (`omniActive`), `js/roundSystem.js` (aktivasi dan kedaluwarsa), `js/ui.js` (panel OMNISCIENCE ACTIVE), `tests/test.js` (+6), `tests/simulate.js` (normalisasi kategori).
- Durasi: `s.omniActive[pid] = {from, until = from + 3}` disimpan per ronde permainan (bukan waktu nyata), tidak direset per ronde; aktif jika `from <= ronde <= until`; dihapus di `beginRound` saat ronde > until. Aktivasi ronde 2 menghasilkan aktif ronde 2-5, nonaktif ronde 6.
- Inventaris: dibaca langsung dari `players[].cards` tiap render (tanpa snapshot atau salinan tersimpan); hanya nama, tier, status; pemain tereliminasi tidak ditampilkan.
- Privasi: data hanya dirender untuk player ID yang efeknya aktif; tidak ada di ledger, hasil battle, atau layar pemain lain.
