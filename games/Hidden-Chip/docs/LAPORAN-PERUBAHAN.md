# Hidden Coin V2: Laporan Perubahan (Overhaul Struktural)

## A. Ringkasan
Pekerjaan ini menerapkan keputusan desain yang Anda tetapkan dan memperbaiki mekanik kartu yang terbukti rusak. Hal yang belum diputuskan sengaja dibiarkan seperti kode lama: angka kartu, stacking bebas, Total Surveillance, dan tidak ada comeback otomatis. Tidak ada angka balance yang diubah tanpa data.

Keputusan Anda yang diterapkan:
- Kartu dibagikan di ronde 2, 6, 10. Urutan tier diacak tiap game dan **sama untuk semua pemain**: di tiap pembagian semua pemain mendapat kartu dari tier yang sama (misalnya Tier 3 dulu, lalu Tier 1, lalu Tier 2). Tidak ada yang punya dua kartu bertier sama (inventaris maks 3).
- Satu jenis kartu hanya dimiliki satu pemain per game (tetap seperti lama).
- Kartu bisa dipakai di ronde mana pun sebelum alokasi; maksimal 1 kartu per ronde.
- Pilihan durasi 12 / 15 / 20 ronde.
- Pemain langsung tereliminasi saat koin 5 atau kurang.
- **Privasi kartu**: kepemilikan dan pemakaian kartu tidak ditampilkan ke pemain lain. Layar "Penggunaan kartu", daftar "Efek kartu", kolom koin kartu, nama kartu di rincian pertarungan, dan intel Surveillance di ringkasan sudah dihapus.
- **Total Surveillance** sekarang punya mekanik yang Anda deskripsikan: pemakai mengalokasikan paling akhir dan melihat seluruh alokasi lawan; pemain lain mendapat peringatan (tanpa nama pemakai) di layar alokasi mereka.
- **Last Gambit** (keputusan saya, bisa diubah): karena mekanik "paling akhir + lihat semua" kini dimiliki Surveillance, Last Gambit dibuat lebih terbatas: mengalokasikan paling akhir dan hanya melihat serangan yang mengarah ke lokasinya, tanpa peringatan ke pemain lain.

## B. Changelog 22 kartu
| Kartu | Efek lama | Efek baru | Alasan |
|---|---|---|---|
| Stipend | +3 koin | Sama | Belum ada keputusan angka |
| Penetration | Curi 1 | Sama; korban tidak bisa turun ke 5 koin atau kurang | Mengikuti aturan eliminasi baru |
| Reinforce | +2 pertahanan | Sama | - |
| Precision | +2 serangan | Sama | - |
| Scout | Lihat pertahanan 1 lokasi ronde lalu | Sama | - |
| Recovery | Pulihkan maks 2 | Sama | - |
| Sabotage | -2 pertahanan | Sama | - |
| Redistribution | Pindah maks 3 koin sebelum lock (tidak berefek, alokasi sudah bebas) | **Fase reaksi** setelah semua lock: tahu lokasi mana yang diserang (tanpa jumlah), pindah maks 3 koin | Dulu tidak berefek sama sekali |
| Mass Reinforcement | +1 di 5 lokasi | Sama | - |
| Double Strike | +4 serangan | Sama | - |
| Economic Boom | +5 koin | Sama | - |
| Fortification | +6 pertahanan | Sama | - |
| Counter Attack | +4 jika diserang (identik dengan bonus pertahanan biasa) | +3, ditambah +2 untuk setiap penyerang tambahan di lokasi itu | Dulu duplikat Reinforce versi lebih lemah |
| Tax Collector | 2 koin dari 2 lawan | Sama | - |
| Protection | Lokasi tidak kehilangan koin | Sama | - |
| Tactical Exchange | Pindah maks 5 koin sebelum lock (tidak berefek) | **Tactical Reallocation**: setelah semua lock, tahu jumlah penyerang di tiap lokasi, pindah maks 5 koin | Dulu tidak berefek |
| Omniscience | Lihat alokasi ronde lalu | Sama | - |
| Last Gambit | Giliran terakhir di Card Phase (tanpa manfaat) | Mengalokasikan paling akhir; melihat hanya serangan yang mengarah ke lokasimu; tanpa peringatan | Dulu tidak berefek; versi terbatas dari Surveillance |
| Absolute Territory | Identik dengan Protection | Protection **ditambah** kebal penalti pertahanan (Sabotage, Imperial) | Dulu duplikat |
| Reversal | Batalkan hasil jika kalah | Sama | - |
| Imperial Decree | -5 pertahanan | Sama | - |
| Total Surveillance | Lihat alokasi setelah semua lock (terlambat, tidak bisa ditindaklanjuti) | Mengalokasikan paling akhir dan melihat seluruh alokasi lawan; pemain lain mendapat peringatan | Sesuai deskripsi Anda |

## C. Changelog gameplay
- **Pembagian kartu**: ronde 2/6/10 (`dealRounds`); urutan tier acak per game dan sama untuk semua pemain; tiap tier tepat sekali per pemain.
- **Privasi**: tidak ada layar atau teks publik yang menyebut kartu yang dimiliki atau dipakai (kecuali peringatan Total Surveillance). Fase reaksi digelar untuk semua pemain pada ronde yang punya Card Phase, supaya pemegang kartu reaksi tidak ketahuan dari giliran perangkat.
- **Card Phase** tetap digelar tiap ronde selama ada pemain yang memegang kartu.
- **Alokasi**: urutan memakai `allocOrder`. Pemakai Last Gambit atau Total Surveillance paling akhir. Jika ada beberapa pemakai, yang koinnya paling sedikit paling akhir (membantu yang tertinggal).
- **Fase reaksi** baru setelah semua mengunci, sebelum hasil dihitung.
- **Eliminasi**: koin <= 5. Pencurian tidak bisa membuat korban turun ke 5 atau kurang.
- **Durasi**: 12 / 15 / 20 ronde.
- **Comeback otomatis**: tidak ada (sesuai instruksi).

## D. Changelog teknis
| File | Perubahan |
|---|---|
| `js/config.js` | `dealRounds`, `roundOptions` [12,15,20], hapus konfigurasi lama Card Phase per 4 ronde |
| `js/cardSystem.js` | Ditulis ulang: deskripsi dibangkitkan dari nilai kartu, `deal` per tier (tier sama untuk semua), `allocOrder`, `intelRows/intelLines` (level penuh atau hanya serangan), validasi, kartu baru |
| `js/roundSystem.js` | Jadwal pembagian, fase reaksi (`reactors/reactView/reactMove`), eliminasi <=5, penerusan `extra` ke modifier, hapus `ECON` yang tidak dipakai |
| `js/battleSystem.js` | Counter Attack berskala, Absolute Territory, `shuffle` dipakai bersama (hapus duplikat) |
| `js/gameState.js`, `js/gameSetup.js` | `tierOrder`, `allocOrder`, `gambit`, `react`; hapus `moveFlex` |
| `js/economySystem.js` | Batas pencurian |
| `js/ui.js`, `js/main.js` | Layar reaksi, intel dan peringatan di layar alokasi, hapus layar laporan kartu, ringkasan dan pertarungan tanpa nama kartu, teks aturan |
| `tests/test.js` | Ditulis ulang (35 kelompok tes) |
| `tests/simulate.js` | Baru: simulasi 4 AI + A/B |

## E. Testing
- `node tests/test.js`: **36 kelompok lolos, 0 gagal.** Mencakup tes per kartu (22), interaksi kartu, 2/3/4 pemain, 12/15/20 ronde (720 game acak), eliminasi, seri, distribusi hadiah (3000 pertarungan acak, total koin selalu nol-sum), ledger, dan render semua layar UI, dan tes privasi (layar publik tidak memuat nama kartu).
- Tes menemukan dan memperbaiki dua bug saat pengerjaan: nilai tambahan Counter Attack tidak terbawa ke pertarungan, dan urutan dua pemakai Last Gambit terbalik.
- Uji browser (Playwright, Chromium) ukuran laptop/tablet/HP: alur UI berjalan tanpa galat JavaScript dan tanpa overflow horizontal di alur awal; bot UI memainkan game penuh, termasuk layar Last Gambit dan fase reaksi. Ini uji asap, bukan uji menyeluruh setiap tombol.
- **Simulasi**: 15.000 game baru (5.000 per jumlah pemain, durasi campuran), plus A/B 15.000 game versi lama vs baru pada 12 ronde dengan seed sama. Hasil lengkap di `docs/simulasi-*.md`.

### Hasil simulasi (AI heuristik, bukan manusia)
| | Lama (12r) | Baru (12r) |
|---|---|---|
| Aggressive menang | 47,8% | 47,1% |
| Defensive menang | 18,3% | 23,2% |
| Balanced menang | 29,9% | 29,7% |
| Random menang | 37,7% | 33,4% |
| Game berakhir dini | 35,6% | 42,9% |
| Pemain tereliminasi | 31,3% | 38,1% |
| Comeback (pemenang bukan pemimpin tengah game) | 13,6% | 13,0% |

(Win rate netral per strategi sekitar 33%.)

## F. Masalah yang belum selesai
1. **Strategi Aggressive terlalu dominan** (sekitar 47% vs 33% netral), Defensive terlemah, baik di versi lama maupun baru. Ini temuan struktur battle, bukan kartu. Belum diubah karena di luar keputusan Anda.
2. **Eliminasi di <=5 menaikkan eliminasi** (31% menjadi 38% pemain dan 36% menjadi 43% game berakhir dini pada AI ini). Perlu dipantau di main manusia.
3. **Snowball**: pemimpin di tengah game menang sekitar 87% (lama 86%). Comeback otomatis sengaja belum ditambahkan.
4. **Total Surveillance sangat kuat** di simulasi: pemegangnya menang sekitar 52% lebih sering dari netral (misalnya 33% naik ke sekitar 50%). Sesuai keinginan Anda bahwa Tier 3 boleh menentukan, tapi perlu Anda nilai. Sebaliknya **Last Gambit versi terbatas terlihat lemah** (sekitar -11% relatif); AI sederhana belum memanfaatkannya dengan baik, jadi ini belum bukti.
5. **Kartu ekonomi** (Stipend, Economic Boom, Tax Collector) tertinggi di antara kartu non-Tier 3 (sekitar +22%, +29%, +34% relatif). Angka belum diubah.
6. **Urutan giliran perangkat bisa membocorkan pemakai** Last Gambit / Total Surveillance, karena pemain lain melihat siapa yang mendapat giliran paling akhir. Ini batasan permainan satu perangkat. Untuk Total Surveillance memang sudah ada peringatan, untuk Last Gambit belum ada solusi.
7. Batasan simulasi: AI memilih lokasi kartu secara acak, jadi kartu asuransi (Protection, Absolute, Reversal) terlihat lemah karena sering tidak terpakai. AI juga hampir tidak memanfaatkan kartu informasi. Win rate pemegang kartu adalah korelasi, bukan bukti sebab-akibat. Simulasi tidak membuktikan game "seimbang".
8. Tidak ada uji menyeluruh tiap tombol UI dan tampilan semua layar di semua ukuran; hanya uji asap.
