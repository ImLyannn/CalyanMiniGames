# Laporan perubahan: Recovery, Stipend, Penetration

## 1. Recovery (Tier 1, Economy)
- Memulihkan koin yang hilang di ronde lalu, **maksimal 2 koin**.
- Jika berhasil memulihkan **2 koin**, ada **bonus +1 koin** (total maksimal +3, koin baru).
- Memulihkan 1 koin = tanpa bonus. Tetap ditolak jika tidak ada koin yang hilang di ronde lalu.

## 2. Stipend (Tier 1, Economy)
- Pinjaman **3 koin**, cair di ronde aktivasi dan langsung bisa dipakai untuk alokasi.
- **Mulai ronde berikutnya**, kamu mengembalikan **1 koin per ronde** sampai 3 koin lunas (ronde N+1, N+2, N+3).
- Cicilan ditarik setelah semua battle di ronde itu selesai (sama seperti aturan pinjaman sebelumnya).
- Jika saldo mencapai batas eliminasi (5), pemain tereliminasi dan sisa pinjaman dihapus. Sisa pinjaman yang belum lunas saat game berakhir dilunasi lebih dulu sebelum peringkat akhir.

## 3. Penetration (Tier 1, Economy)
- Kartu tidak lagi memilih target. Aktif selama ronde pemakaian.
- Setiap **kemenanganmu di petak milik lawan** = satu kesempatan dengan **peluang 70%** mencuri **1 koin** dari lawan itu.
- Jika gagal, kesempatan diulang di kemenangan berikutnya di petak lawan pada ronde yang sama, sampai berhasil (maksimal 1 koin per aktivasi) atau kesempatan habis.
- Kemenangan atas lawan yang saldonya tidak boleh turun ke 5 atau kurang tidak dihitung sebagai kesempatan.
- Pencurian dihitung **setelah battle**; muncul di rincian koin setelah "Koin setelah battle" dan dihitung sebagai kerugian bersih korban (untuk Recovery).

## Berkas yang diubah
`js/cardSystem.js`, `js/economySystem.js`, `js/roundSystem.js`, `js/battleReport.js`, `js/ui.js`, `tests/test.js`.
Hasil: `node tests/test.js` (82 kelompok lolos), `node tests/ui-smoke.js` OK, `node tests/simulate.js` berjalan.
