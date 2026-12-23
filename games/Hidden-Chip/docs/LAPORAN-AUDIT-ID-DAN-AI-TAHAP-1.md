# Laporan Tahap 1: Audit Konsistensi ID (selesai) + Baseline AI (AI belum diubah)

Status: **Prioritas 1 (audit ID) selesai dan diperbaiki. Prioritas 2 (peningkatan AI) BELUM dikerjakan**, karena file data gameplay
`hidden-chip-history-semua-202612120700.json` tidak ikut terunggah (hanya zip kode dan satu gambar yang diterima). Lihat bagian E.

Alat bantu baru: `tests/id-audit.js` (laporan read-only), `tests/id-consistency.js` (12 tes, gagal bila ada pelanggaran), `tests/bot-metrics.js` (metrik bot).

## A. Temuan ID

### Bug yang terbukti
| Lokasi | ID bermasalah | Jenis masalah | Dampak | Solusi |
|---|---|---|---|---|
| main.js (start), npc.js (loadPrior/saveMatch/ensureOpp), gameHistory.js (profileId/profileSeat) | `profileId` tunggal untuk seluruh pemain manusia | ID sama, arti berbeda | Pada game dengan 2+ manusia, profil `p_<nama manusia pertama>` berisi rata-rata semua manusia, manusia lain tidak punya profil, dan prior manusia itu juga dipakai untuk memodelkan lawan yang bot. Bukti: Ana (agresif, share serangan 0,92) dan Budi (pasif, 0,01) tercampur jadi satu profil dengan agresivitas 0,4995. | Satu profil per kursi manusia (`profileIds`), prior dan penyimpanan per manusia, history mencatat `profiles`. Jalur lama tetap jalan. Setelah perbaikan: Ana 0,976, Budi 0,023. |

### Potensi bug / risiko kompatibilitas (tidak diubah)
| Lokasi | ID | Masalah | Catatan |
|---|---|---|---|
| main.js | kunci profil dari nama (`p_` + nama disanitasi, maks 20) | Nama berbeda yang jadi sama setelah disanitasi (mis. "A.B" dan "AB") atau orang berbeda dengan nama sama berbagi profil | Perilaku case-insensitive disengaja. Dua manusia dengan kunci sama dalam satu game kini dibedakan (`_k<kursi>`). |
| gameHistory.js, npcMemory.js | `version !== VERSION` | Data versi asing dibuang diam-diam | Belum terjadi (versi masih 1). Saat versi dinaikkan wajib ada migrasi, kalau tidak history hilang. Rekomendasi tahap berikut. |
| Data history lama | game tanpa field `profiles` | Risiko tidak terbaca setelah perubahan | Ditangani: jalur lama `profileId + profileSeat` tetap dipakai, ada tes. |

### Ketidakkonsistenan penamaan (dipertahankan, dikunci dengan tes)
ID kartu **tidak diubah**. Tabel resmi (dikunci di `tests/id-consistency.js`):
`stipend`=Payday, `penetration`=**Pillager**, `reinforce`=Reinforcement, `precision`=Precision, `recovery`=Recovery, `sabotage`=Sabotage, `tax`=Tax Collector, `boom`=Economic Boom, `counter`=Counter Attack, `doublestrike`=Double Strike, `fortification`=Dual Security, `protection`=Absolute Defense, `mass`=Mass Reinforcement, `omniscience`=Insider Information, `lastgambit`=**Penetration**, `reversal`=Time Manipulation, `surveillance`=Last Calculation.
- `penetration` (Pillager, kind `penetration`) dan `lastgambit` (Penetration, kind `gambit`) konsisten di seluruh sistem: npc.js memakai `hasPenetration` untuk Pillager dan `hasGambit` untuk Penetration. Hanya membingungkan secara nama.
- Komentar usang di main.js ("pemakai Penetration paling akhir") sudah dikoreksi: yang mengalokasikan paling akhir adalah Last Calculation (`surveillance`).
- Nama internal `coins`/`startCoins` dipertahankan (UI sudah memakai "Chip"); mengganti nama berisiko tinggi tanpa manfaat.

### Bukan masalah
Tidak ada ID kartu/nama duplikat; semua `kind` efek ditangani; semua `data-action`, `data-change`, dan tombol tahan punya handler; key = id untuk Modes, LEVELS, PERSONALITIES; ID arsip (`imperial`, `absolute`) tidak dirujuk logika; ID pemain = indeks kursi dan tidak pernah dipindah (tidak ada splice); lokasi selalu integer 0-4 dan kunci `target:lokasi` konsisten antara battle, NPC, dan history; history menyimpan nama kartu lewat fungsi aman (id tak dikenal tidak membuat crash).

## B. File yang diubah
| File | Perubahan | Alasan |
|---|---|---|
| js/main.js | `profileIds` per kursi manusia, komentar dikoreksi | Bug profil tercampur |
| js/npc.js | `loadPriors`, `priorFor`, `saveMatch` dan `buildMatchSummary` per manusia | Idem |
| js/gameHistory.js | field `profiles`, `recentForm`/`prune` mengenali multi-profil | Idem, kompatibel data lama |
| tests/id-audit.js, id-consistency.js, bot-metrics.js | baru | Audit, pengaman, metrik |

Tidak ada perubahan pada kartu (efek, nilai, tier, probabilitas) maupun ekonomi/quest.

## C. Hasil pengujian
- Sebelum dan sesudah: `tests/test.js` 102 kelompok lolos; npc-test 17, history-test 12, ui-smoke, npc-ui-smoke, history-ui-smoke, enter-lock-smoke lolos. Tes baru id-consistency: 12 lolos.
- Perilaku bot tanpa profil persisten tidak berubah (tidak ada perubahan di jalur keputusan). Pada game satu manusia hanya satu perubahan: prior manusia tidak lagi dipakai untuk memodelkan lawan yang bot.

## D. Baseline AI (1000 game per konfigurasi, bot lawan bot, belum ada perubahan AI)
Lengkap di `docs/sim/ai-baseline-1000.md` dan `.json`. Ringkasan: Hard menang 65-79% melawan Normal/Easy, tetapi pada mirror 4 Hard memiliki 35,1% ronde tanpa serangan sama sekali (Normal 24,2%) dan akurasi prediksi pertahanan 59% (kesalahan rata-rata 2,78). Itu satu-satunya indikasi kecenderungan pasif yang bisa saya buktikan dari simulasi. Apakah itu penyebab 27-38 chip serangan di game manusia vs bot belum bisa dipastikan tanpa data riwayatmu.

## E. Yang masih menunggu
1. File `hidden-chip-history-semua-202612120700.json` (unggah ulang). Tanpa itu, penyetelan agresivitas/prediksi Hard hanya akan berupa tebakan terhadap perilaku manusia sungguhan.
2. Temuan kartu (di luar cakupan, hanya dicatat): tidak ada temuan balancing baru di tahap ini.
