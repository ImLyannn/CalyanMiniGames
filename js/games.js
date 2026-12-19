/* ===== DATA GAME =====
   Tambah / ubah game cukup di file ini. Kartu di halaman dibuat otomatis.

   Isi tiap game:
   id         : nama unik tanpa spasi (dipakai untuk menyimpan Recently Played)
   name       : nama game
   genre      : jenis game, contoh 'Puzzle', 'Arcade', 'Platformer'
   categories : kategori tampil. Pilihan: 'top' | 'new' | 'update'
                - 'top'    -> masuk slider Top Games (isi 5 saja)
                - 'new'    -> muncul di menu New Game, kartu berlabel NEW
                - 'update' -> muncul di menu New Update, kartu berlabel UPDATE
                (boleh lebih dari satu, atau kosong [])
   image      : path gambar, contoh 'assets/games/flag-runner.jpg'.
                Kosongkan '' agar sampul dibuat otomatis oleh kode.
   href       : tujuan saat kartu diklik, contoh 'games/flag-runner.html'.
                Kosongkan '' jika halamannya belum dibuat.
*/
window.MG = window.MG || {};

MG.GAMES = [
  /* --- TOP GAMES (5 game, bisa digeser ke kanan) --- */
  { id:'Lemon',  name:'Lemon Tycoon',      genre:'Tycoon',   categories:['new'],           image:'assets/lemon.png', href:'games/Grinding/Lemon.html' },
  { id:'pixel-orbit',  name:'Pixel Orbit',      genre:'Arcade',     categories:['top','update'],  image:'', href:'' },
  { id:'neon-match',   name:'Neon Match',       genre:'Puzzle',     categories:['top'],           image:'', href:'' },
  { id:'tangkap-cepat',name:'Tangkap Cepat',    genre:'Refleks',    categories:['top','new'],     image:'', href:'' },
  { id:'urutan-neon',  name:'Urutan Neon',      genre:'Memori',     categories:['top'],           image:'', href:'' },

  /* --- MORE GAMES --- */
  { id:'sky-hopper',   name:'Sky Hopper',       genre:'Platformer', categories:['new'],           image:'', href:'' },
  { id:'blok-susun',   name:'Blok Susun',       genre:'Puzzle',     categories:['new'],           image:'', href:'' },
  { id:'kata-kilat',   name:'Kata Kilat',       genre:'Kata',       categories:['new'],           image:'', href:'' },
  { id:'labirin-mini', name:'Labirin Mini',     genre:'Puzzle',     categories:['update'],        image:'', href:'' },
  { id:'galaxy-dash',  name:'Galaxy Dash',      genre:'Arcade',     categories:['update'],        image:'', href:'' },
  { id:'bola-pantul',  name:'Bola Pantul',      genre:'Arcade',     categories:['new','update'],  image:'', href:'' },
  { id:'cocok-bentuk', name:'Cocokkan Bentuk',  genre:'Refleks',    categories:['update'],        image:'', href:'' },
  { id:'zigzag-run',   name:'Zig Zag Run',      genre:'Platformer', categories:[],                image:'', href:'' }
];
