# Laporan: Melawan NPC

## Cara pakai
Game Setup sekarang punya pilihan per kursi: **Manusia**, **NPC Mudah**, **NPC Normal**, **NPC Sulit**. Bawaan: kursi 1 manusia, kursi lain NPC Normal. Minimal satu kursi harus manusia. Nama NPC bertema catur: Rook, Bishop, Knight, Queen (ditulis "Rook (NPC)"). Semua mode (Normal, Card, Complex) dan 2-4 pemain tetap berlaku, dan campuran manusia + NPC boleh (mis. 2 manusia + 1 NPC).

## Tingkat kesulitan
| Tingkat | Perilaku |
|---|---|
| Mudah | Alokasi acak, sering menyisakan chip, memakai kartu hanya 40% kesempatan. |
| Normal | Gaya tetap sepanjang game (agresif, bertahan, atau seimbang; dipilih acak per game). Memperkirakan pertahanan lawan dari jumlah chip lawan, menyerang lokasi yang diperkirakan paling lemah milik lawan terkaya. Rutin memakai kartu. |
| Sulit | Seperti Normal, tetapi belajar: mencatat pertahanan lawan dan serangan ke dirinya dari pertarungan yang ia ikuti, menyerang lokasi yang terbukti lemah, menebalkan lokasi yang sering diserang, membalas penyerang. Agresivitas naik saat tertinggal dan turun saat unggul. Kartu dipakai terarah (target lokasi lemah atau lokasi paling terancam). |

## Aturan fair play (diuji otomatis)
- NPC tidak pernah membaca keputusan lawan yang belum terkunci, dan tidak membaca kartu lawan. Tes memberi dua game identik dengan keputusan/kartu lawan yang berbeda total; keputusan NPC harus sama persis.
- Satu-satunya "intipan" adalah efek kartu yang memang dipakai NPC: Total Surveillance (pertahanan lawan yang sudah terkunci, tanpa serangan).
- NPC Sulit hanya belajar dari angka yang juga tampil di layar hasil pertarungan yang ia ikuti.
- NPC memakai API yang sama dengan pemain (`HC.State`, `HC.Cards`, `HC.Round`), jadi aturan game tidak ada yang dilewati.

## Perilaku UI
- Giliran NPC berjalan otomatis; tidak ada layar "serahkan perangkat" untuknya.
- Jika hanya ada satu manusia, layar serah-terima diganti "Giliranmu, nama" (tombol tahan tetap ada, memberi jeda dan nuansa seperti sebelumnya).
- NPC yang punya Total Surveillance mengalokasikan paling akhir seperti pemain lain.
- Jika semua pemain manusia tereliminasi, sisa game dimainkan otomatis oleh NPC dan hasil akhir langsung tampil (dengan catatan di layar).

## Hasil simulasi (NPC vs NPC, 1.500 game per baris, Card Mode, 12/15/20 ronde bergantian)
| Susunan | Hasil win rate |
|---|---|
| 2 pemain: Sulit vs Normal | Sulit 59,7% / Normal 40,3% |
| 2 pemain: Sulit vs Mudah | Sulit 60,3% / Mudah 39,7% |
| 2 pemain: Normal vs Mudah | Normal 58,2% / Mudah 41,8% |
| 3 pemain: Sulit, Normal, Mudah | 47,7% / 30,3% / 22,0% (netral 33,3%) |
| 4 pemain: Sulit, 2 Normal, Mudah | 38,3% / 22,2% tiap Normal / 17,2% (netral 25%) |

Urutan Sulit > Normal > Mudah konsisten di semua susunan dan di Normal Mode (hasil lengkap: `node tests/npc-sim.js`). Tidak ada keputusan tidak valid dan invarian ekonomi (`HC.Economy.check`) lolos di 3.000 game acak.

## Temuan saat kalibrasi
Versi awal memakai strategi bot dari `tests/simulate.js` apa adanya untuk Normal. Hasilnya Normal **kalah** dari Mudah (sekitar 41% vs 59%), karena menghabiskan hampir semua chip untuk bertahan/menyerang sedangkan chip yang tidak dialokasikan aman. Normal lalu diganti memakai perencana yang sama dengan Sulit (tanpa kemampuan belajar), dan urutan kesulitan jadi benar. Ini juga petunjuk balance: menimbun chip adalah strategi yang kuat di game ini.

## Batasan yang perlu diketahui
- Kalibrasi hanya terhadap sesama NPC. Kekuatan sebenarnya terhadap pemain manusia belum teruji; angka (mis. proporsi anggaran serang di `planSmart` dalam `js/npc.js`) mudah disetel setelah kamu mencoba.
- Eliminasi masih sering terjadi pada NPC Normal di game 2 pemain lawan Sulit (sekitar 47%), mengikuti aturan eliminasi di bawah 5 chip.
- NPC bertindak seketika. Belum ada jeda "NPC sedang berpikir".

## Berkas
Baru: `js/npc.js`, `tests/npc-test.js`, `tests/npc-ui-smoke.js`, `tests/npc-sim.js`, `docs/LAPORAN-MODE-NPC.md`.
Diubah: `index.html` (memuat npc.js), `js/main.js` (antrean giliran melewati NPC, pilihan kursi, selesai otomatis), `js/ui.js` (setup per kursi, layar giliran solo, aturan NPC, catatan hasil akhir), `css/components.css` (grid tombol kursi), `tests/test.js` dan `tests/ui-smoke.js` (memuat npc.js; smoke lama memakai kursi manusia semua).

## Tes
- `node tests/npc-test.js`: 9 kelompok tes lolos.
- `node tests/npc-ui-smoke.js`: 45 game penuh manusia vs NPC (semua mode, 2-4 pemain, tiga tingkat) selesai tanpa error.
- `node tests/ui-smoke.js`: lolos (alur hot-seat lama tidak berubah).
- `node tests/test.js`: 89 lolos, 4 gagal. Keempatnya sudah gagal di file asli sebelum perubahan ini (teks deskripsi kartu dan Tax Collector setelah revamp kartu), tidak diubah.
