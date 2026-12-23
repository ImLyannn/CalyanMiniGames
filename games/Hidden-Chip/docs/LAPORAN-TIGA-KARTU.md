# Hidden Coin: Perubahan 3 Kartu Tier 3

## Omniscience
- Selama 2 ronde (ronde pemakaian + 1 ronde berikutnya) pemakai melihat petak pertahanannya yang sedang diserang pemain lain.
- Hanya petak yang terlihat. Penyerang dan jumlah serangan tidak terlihat.
- Dihapus: info kartu lawan (6 ronde), daftar kartu yang dipakai lawan, dan pinjaman 4 koin.
- Agar info berguna di mode satu perangkat, pemakai mengalokasikan paling akhir selama efek aktif (informasi dibaca dari keputusan yang sudah terkunci).

## Last Gambit
- Kekuatan -2 (sebelumnya -3) untuk semua penyerang lain dan pihak bertahan di setiap petak yang diserang pemakai. Pemakai kebal.

## Total Surveillance
- Pemakai melihat pertahanan (jumlah koin per petak) semua pemain lain. Penyerang dan jumlah serangan tidak terlihat.
- Peringatan ke pemain lain dihapus. Pemakai tetap mengalokasikan paling akhir.
- Bug diperbaiki: `kind` kartu salah ketik (`survelasil`), sehingga efek tidak pernah aktif di versi sebelumnya.

## File yang diubah
`js/cardSystem.js`, `js/roundSystem.js`, `js/gameState.js`, `js/battleReport.js`, `js/ui.js`, `tests/test.js`, `tests/simulate.js`.

## Tes
77 kelompok tes lolos (diulang 3 kali), UI smoke lolos (17 jenis kartu), simulasi berjalan.
