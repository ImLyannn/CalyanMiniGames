/* ===== KARTU GAME =====
   MG.card(game, {big}) -> elemen <a> siap dipasang.
   Gambar diambil dari game.image. Jika kosong atau gagal dimuat, sampul dibuat
   otomatis (SVG) dari id game, jadi setiap game punya tampilan berbeda. */
window.MG = window.MG || {};

(function () {
  const PAL = ['#e95497', '#33e7fc', '#c346e6', '#5154ee', '#f9a571'];

  function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  MG.cover = function (g) {
    const r = rng(hash(g.id));
    const i1 = Math.floor(r() * 5);
    const c1 = PAL[i1];
    const c2 = PAL[(i1 + 1 + Math.floor(r() * 3)) % 5];
    const c3 = PAL[Math.floor(r() * 5)];
    const px = 70 + r() * 180, py = 55 + r() * 90, pr = 32 + r() * 26;
    const tilt = -35 + r() * 70;
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">' +
      '<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#241059"/><stop offset="1" stop-color="#07021a"/></linearGradient></defs>' +
      '<rect width="320" height="200" fill="url(#b)"/>';
    s += '<text x="' + (r() > .5 ? 12 : 200) + '" y="190" font-family="Arial Black,Arial,sans-serif" font-size="130" font-weight="900" fill="#fff" opacity=".06">' + g.name.charAt(0).toUpperCase() + '</text>';
    for (let i = 0; i < 10; i++) {
      const z = 6 + Math.floor(r() * 10);
      s += '<rect x="' + Math.floor(r() * 300) + '" y="' + Math.floor(r() * 180) + '" width="' + z + '" height="' + z + '" fill="' + PAL[Math.floor(r() * 5)] + '" opacity="' + (0.25 + r() * 0.5).toFixed(2) + '"/>';
    }
    s += '<ellipse cx="' + px + '" cy="' + py + '" rx="' + (pr * 1.9) + '" ry="' + (pr * .4) + '" fill="none" stroke="' + c2 + '" stroke-width="5" opacity=".85" transform="rotate(' + tilt + ' ' + px + ' ' + py + ')"/>';
    s += '<circle cx="' + px + '" cy="' + py + '" r="' + pr + '" fill="' + c1 + '"/>';
    s += '<circle cx="' + (px - pr * .3) + '" cy="' + (py - pr * .3) + '" r="' + (pr * .55) + '" fill="#fff" opacity=".18"/>';
    const tx = 20 + r() * 240, ty = 20 + r() * 120;
    s += '<path d="M' + tx + ' ' + (ty + 36) + ' ' + (tx + 22) + ' ' + ty + ' ' + (tx + 44) + ' ' + (ty + 36) + 'z" fill="none" stroke="' + c3 + '" stroke-width="4" stroke-linejoin="round" opacity=".9"/>';
    s += '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  };

  /* Genre boleh ditulis satu teks ('Puzzle'), teks dipisah koma ('Puzzle, Memori'),
     atau daftar (['Puzzle','Memori']). Hasilnya selalu daftar bersih:
     spasi dirapikan, kosong dibuang, duplikat (huruf besar/kecil sama) dibuang. */
  MG.genres = function (g) {
    const raw = Array.isArray(g.genre) ? g.genre : [g.genre];
    const seen = new Set();
    const out = [];
    raw.forEach(function (item) {
      String(item == null ? '' : item).split(',').forEach(function (part) {
        const name = part.trim();
        const key = name.toLowerCase();
        if (name && !seen.has(key)) { seen.add(key); out.push(name); }
      });
    });
    return out;
  };

  function tagFor(g) {
    if (g.categories.includes('new')) return ['NEW', ''];
    if (g.categories.includes('update')) return ['UPDATE', 'u'];
    return null;
  }

  MG.card = function (g, opts) {
    const a = document.createElement('a');
    a.className = 'card';
    a.href = g.href || '#';
    a.draggable = false;
    a.dataset.id = g.id;
    a.setAttribute('aria-label', g.name + ', ' + MG.genres(g).join(', '));

    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.draggable = false;
    img.onerror = function () { img.onerror = null; img.src = MG.cover(g); };
    img.src = g.image || MG.cover(g);
    a.append(img);

    const t = tagFor(g);
    if (t) {
      const tag = document.createElement('span');
      tag.className = 'tag ' + t[1];
      tag.textContent = t[0];
      a.append(tag);
    }

    const info = document.createElement('div');
    info.className = 'info';
    const n = document.createElement('b'); n.textContent = g.name;
    const gn = document.createElement('span'); gn.textContent = MG.genres(g).join(' \u00B7 ');
    info.append(n, gn);
    a.append(info);

    a.addEventListener('click', function (e) { MG.play(g, e); });
    return a;
  };

  /* Dipanggil saat kartu diklik: catat ke Recently Played, lalu pindah halaman.
     Bila href masih kosong, perpindahan dibatalkan dan muncul pesan singkat. */
  MG.play = function (g, e) {
    MG.store.push(g.id);
    if (!g.href) {
      e.preventDefault();
      MG.toast('\u201C' + g.name + '\u201D tercatat di Recently Played. Halaman game belum diisi.');
      if (location.hash === '#recent' && MG.refresh) MG.refresh();
    }
  };

  let timer;
  MG.toast = function (text) {
    const el = document.getElementById('toast');
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(function () { el.classList.remove('on'); }, 2800);
  };
})();
