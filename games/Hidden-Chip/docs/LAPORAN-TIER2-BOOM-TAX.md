# Hidden Coin: Perubahan Tier 2 (Economic Boom, Tax Collector)

## Economic Boom
- Kapasitas koin +4 saat kartu dipakai (langsung bisa dialokasikan di ronde itu).
- Mulai ronde berikutnya kapasitas turun 1 koin per ronde, 2 kali (ronde+1 dan ronde+2). Bonus akhir tetap +2.
- Karena game tidak punya batas koin, "kapasitas" diterapkan sebagai saldo: +4 koin, lalu -1 koin di awal dua ronde berikutnya (sebelum alokasi).
- Pengurangan tidak pernah menurunkan saldo ke batas eliminasi (5) atau kurang, dan tidak mengeliminasi pemain.
- Pengurangan tercatat di ledger (`decay`), rincian koin, dan catatan ringkasan publik. Total koin tetap konsisten.

## Tax Collector
- Jumlah koin dicuri diundi dulu: 34% = 1 koin, 33% = 2 koin, 33% = 3 koin.
- Tiap koin dicuri dari satu lawan yang dipilih acak di antara lawan yang memenuhi syarat (saldo tetap di atas 5). Koin yang tidak bisa dicuri hangus.
- Odds ada di definisi kartu (`odds: [34, 33, 33]` di `js/cardSystem.js`).

## File yang diubah
`js/cardSystem.js`, `js/economySystem.js`, `js/roundSystem.js`, `js/gameState.js`, `js/battleReport.js`, `tests/test.js`.

## Tes
81 kelompok tes lolos (3 kali), UI smoke lolos, simulasi berjalan.
