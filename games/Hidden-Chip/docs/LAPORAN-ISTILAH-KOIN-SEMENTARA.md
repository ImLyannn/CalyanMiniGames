# Laporan: istilah pinjaman diganti jadi koin biasa yang hilang

Mekanik tidak diubah. Yang diubah hanya cara game menyebutnya: tidak ada lagi pinjaman, cicilan, tagihan, atau jatuh tempo. Koin dari kartu ini diperlakukan seperti koin biasa, hanya saja hilang sesuai aturan kartunya.

## Kartu yang terdampak
- **Stipend**: +3 koin langsung. Hilang 1 koin per ronde mulai ronde berikutnya, sebanyak 3 kali.
- **Omniscience**: +5 koin yang hanya bertahan 1 ronde. Bisa dipakai untuk alokasi, lalu hilang setelah semua battle ronde itu selesai.

## Teks yang berubah
- Deskripsi kartu dan panduan kartu.
- Panel di layar alokasi: "Pinjaman" menjadi "Koin Sementara".
- Rincian koin dan penjelasan efek kartu di laporan battle.
- Catatan di ledger dan pesan error internal.

## Nama internal
Nama kode ikut diganti supaya tidak ada sisa istilah lama: `loans` menjadi `temps`, `repay` menjadi `fade`, `installment` menjadi `perRound`, `lend` menjadi `addTemp`, dan seterusnya. Tes diperbarui mengikuti nama dan kalimat baru.

## Catatan
Laporan lama di folder docs (misalnya LAPORAN-REVAMP-PINJAMAN.md) sengaja tidak diubah karena itu catatan sejarah.
