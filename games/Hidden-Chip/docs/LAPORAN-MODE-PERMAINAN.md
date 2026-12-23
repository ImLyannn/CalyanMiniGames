# Laporan: Mode Permainan (Normal, Card, Complex)

## Mode
| Mode | Kartu (ronde 2/6/10) | Crown Hunter | Machine Killer | +1 chip per ronde |
|---|---|---|---|---|
| Normal | tidak ada | tidak | tidak | tidak |
| Card (bawaan, = game sebelumnya) | ya | tidak | tidak | tidak |
| Complex | ya | ya | ya | ya |

Mode dipilih di Game Setup. Nilai bawaan ada di `HC.Config.mode` (`js/config.js`). Pengaturan tiap mode ada di `HC.Modes`.
Override saat membuat game: `HC.Setup.start(names, { mode: 'complex' })`.

## Aturan Complex Mode
- **Pendapatan ronde**: tiap pemain aktif +1 chip di awal tiap ronde, termasuk ronde 1. Masuk setelah Card Phase dan sebelum alokasi, jadi langsung bisa dialokasikan. Pemain tereliminasi tidak menerimanya.
- **Crown Hunter**: pemegang mahkota = pemain aktif dengan chip terbanyak saat alokasi ronde itu dimulai (setelah pendapatan ronde dan efek kartu ekonomi). Tiap pertarungan yang kamu menangkan (bertahan maupun menyerang) dan yang dikalahkan pemegang mahkota = +3 chip. Maksimal 6 chip per pemain per ronde.
- **Machine Killer**: menang 5 pertarungan (bertahan maupun menyerang) dalam satu ronde = +3 chip, sekali per ronde.
- Crown Hunter dan Machine Killer bisa didapat bersamaan di ronde yang sama.

## Keputusan yang saya ambil (aturan belum menyebutkan)
1. **Seri chip terbanyak**: semua pemain yang seri di puncak jadi pemegang mahkota. Jika semua pemain aktif seri (mis. ronde 1), tidak ada mahkota.
2. **Seri menang di satu pertarungan**: semua pemenang dihitung menang. Pemenang Reversal/Protection tetap dihitung menurut hasil pertarungan.
3. **Chip bonus adalah chip baru** (`Economy.grant`, menambah `created`), bukan dicuri dari lawan. Dibayar setelah battle dan Penetration, sebelum cek eliminasi.
4. **Tampilan**: panel Side Quest di layar alokasi, ringkasan "Side Quest ronde ini" di Round Summary, dan baris bonus di Rincian chip per pemain.

## Berkas yang berubah
`js/config.js` (HC.Modes), `js/questSystem.js` (baru), `js/gameState.js`, `js/economySystem.js` (grant + keterangan), `js/roundSystem.js`, `js/battleReport.js`, `js/ui.js`, `js/main.js`, `index.html`, dan `tests/*`.

## Tes
- 11 tes baru di `tests/test.js` (mode, income, Crown Hunter, Machine Killer, UI), semuanya lolos.
- `tests/ui-smoke.js` sekarang memutar ketiga mode.
- 4 tes lama di `tests/test.js` sudah gagal sebelum perubahan ini (teks deskripsi kartu dan Tax Collector setelah revamp kartu). Tidak diubah.
