# Laporan perubahan: Omniscience (pasif baru)

Pasif lama (melihat petak pertahanan yang diserang + mengalokasikan paling akhir) diganti.

## Efek baru
- Selama **6 ronde** (ronde pemakaian + 5 ronde berikutnya), pemakai melihat **seluruh kartu milik pemain lain**: nama, tier, dan status.
  - `AVAILABLE`: kartu masih tersedia / belum digunakan.
  - `USED`: kartu sudah / sedang digunakan.
- Pemakai mendapat **8 koin tambahan selama 1 ronde**: cair di ronde pemakaian, bisa dipakai untuk alokasi, lalu ditarik kembali setelah semua battle ronde itu selesai (bukan koin permanen; total koin tetap konsisten).
- Pemakai tidak lagi mengalokasikan paling akhir (itu tetap berlaku untuk Total Surveillance).

## Privasi
- Panel kartu pemain lain hanya tampil untuk pemilik efek (layar alokasi dan Card Phase), dibaca dari inventaris tiap render.
- Koin tambahan di ledger/laporan memakai nama netral "Pinjaman sementara", sehingga Omniscience tidak terungkap ke pemain lain.

## Berkas yang diubah
`js/cardSystem.js`, `js/economySystem.js`, `js/roundSystem.js`, `js/battleReport.js`, `js/ui.js`, `tests/test.js`.

## Addendum: durasi 4 ronde, koin tambahan 5
- Durasi informasi: 6 menjadi 4 ronde, dihitung dari ronde pemakaian (dipakai di ronde 2: aktif ronde 2-5, ronde 6 tidak aktif).
- Koin tambahan: 8 menjadi 5 koin selama 1 ronde. Mekanismenya tetap pinjaman sementara: cair sebelum alokasi, ditarik kembali setelah semua battle ronde itu.
- File: `js/cardSystem.js` (value 4, loan 5, teks), `js/battleReport.js` ("empat ronde"), `js/ui.js` (panduan), `tests/test.js` (angka dan jadwal durasi).
- Tes: 78 lolos, 4 gagal. Keempatnya sudah gagal sebelum perubahan ini dan tidak terkait Omniscience (teks Tax Collector, Economic Boom, panduan UI kartu satu efek).
