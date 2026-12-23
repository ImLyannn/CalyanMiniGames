/* ===== APLIKASI: navigasi, tampilan halaman, slider ===== */
(function () {
  const G = MG.GAMES;
  const $ = (s) => document.querySelector(s);
  const main = $('#view');

  const VIEWS = [
    { id: 'home',   label: 'Home',            icon: 'home' },
    { id: 'recent', label: 'Recently Played', icon: 'recent' },
    { id: 'top',    label: 'Top Game',        icon: 'top' },
    { id: 'new',    label: 'New Game',        icon: 'new' },
    { id: 'update', label: 'New Update',      icon: 'update' },
    { id: 'genre',  label: 'Genre',           icon: 'genre' }
  ];

  /* ---------- helper ---------- */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const byCat = (c) => G.filter((g) => g.categories.includes(c));
  const byId = (id) => G.find((g) => g.id === id);
  const head = (text) => el('h2', 'st', text);
  const section = (...kids) => { const s = el('div', 'view-in'); s.append(...kids); return s; };
  const grid = (list) => { const d = el('div', 'grid'); list.forEach((g) => d.append(MG.card(g))); return d; };
  const arrow = (icon, label) => { const b = el('button', 'arrow'); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = MG.icon(icon); return b; };

  /* ---------- slider Top Games ---------- */
  let drag = null;
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; drag.t.classList.add('drag'); }
    if (drag.moved) drag.t.scrollLeft = drag.l - dx;
  });
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    const t = drag.t;
    t._moved = drag.moved;
    t.classList.remove('drag');
    drag = null;
    setTimeout(() => { t._moved = false; }, 60);
  });

  function wireSlider(track, prev, next) {
    const update = () => {
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    };
    const step = () => {
      const c = track.firstElementChild;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 24;
      return c ? c.offsetWidth + gap : 300;
    };
    prev.onclick = () => track.scrollBy({ left: -step(), behavior: 'smooth' });
    next.onclick = () => track.scrollBy({ left: step(), behavior: 'smooth' });
    track.addEventListener('scroll', update, { passive: true });
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { t: track, x: e.clientX, l: track.scrollLeft, moved: false };
    });
    /* setelah digeser dengan mouse, klik tidak boleh membuka kartu */
    track.addEventListener('click', (e) => { if (track._moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    window.addEventListener('resize', update);
    requestAnimationFrame(update);
  }

  /* ---------- halaman ---------- */
  function home() {
    const bar = el('div', 'sec-head');
    const arrows = el('div', 'arrows');
    const prev = arrow('prev', 'Geser Top Games ke kiri');
    const next = arrow('next', 'Geser Top Games ke kanan');
    arrows.append(prev, next);
    bar.append(head('Top Games'), arrows);

    const track = el('div', 'track');
    track.tabIndex = 0;
    track.setAttribute('role', 'region');
    track.setAttribute('aria-label', 'Top Games, geser ke kanan untuk melihat semuanya');
    byCat('top').slice(0, 5).forEach((g) => track.append(MG.card(g)));
    wireSlider(track, prev, next);

    return section(bar, track, head('More Games'), grid(G.filter((g) => !g.categories.includes('top'))));
  }

  function recent() {
    const played = MG.store.recent().map(byId).filter(Boolean).slice(0, 8);
    let first;
    if (played.length) {
      first = grid(played);
    } else {
      first = el('div', 'empty');
      first.append(el('b', '', 'Belum ada riwayat'));
      first.append(el('p', '', 'Game yang kamu klik akan muncul di sini dan tersimpan di browser ini.'));
      const b = el('button', 'btn', 'Jelajahi game'); b.type = 'button';
      b.onclick = () => { location.hash = '#home'; };
      first.append(b);
    }
    return section(head('Recently Played'), first, head('More Games'), grid(G.filter((g) => !played.includes(g))));
  }

  const category = (cat, title, desc) => () => section(head(title), el('p', 'lede', desc), grid(byCat(cat)));

  let genreSel = 'Semua';
  function genre() {
    const uniq = new Map();
    G.forEach((g) => MG.genres(g).forEach((n) => { if (!uniq.has(n.toLowerCase())) uniq.set(n.toLowerCase(), n); }));
    const names = ['Semua'].concat(Array.from(uniq.values()));
    const bar = el('div', 'chips');
    const box = el('div');
    const draw = () => box.replaceChildren(grid(genreSel === 'Semua' ? G : G.filter((g) => MG.genres(g).some((n) => n.toLowerCase() === genreSel.toLowerCase()))));
    names.forEach((n) => {
      const b = el('button', 'chip', n);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(n === genreSel));
      b.onclick = () => {
        genreSel = n;
        bar.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        draw();
      };
      bar.append(b);
    });
    draw();
    return section(head('Genre'), bar, box);
  }

  const RENDER = {
    home: home,
    recent: recent,
    top: category('top', 'Top Game', 'Permainan terpopuler di MiniGames.'),
    new: category('new', 'New Game', 'Rilisan terbaru yang baru masuk.'),
    update: category('update', 'New Update', 'Game yang baru saja diperbarui.'),
    genre: genre
  };

  /* ---------- router (berbasis #hash agar tombol Back browser berfungsi) ---------- */
  let current = 'home';
  function render(id) {
    const v = VIEWS.find((x) => x.id === id) || VIEWS[0];
    current = v.id;
    main.replaceChildren(RENDER[v.id]());
    document.title = v.label + ' \u00B7 MiniGames';
    document.querySelectorAll('.nb').forEach((b) => {
      if (b.dataset.v === v.id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }
  MG.refresh = () => render(current);
  window.addEventListener('hashchange', () => render(location.hash.slice(1)));

  /* ---------- navigasi kiri ---------- */
  const list = $('#navlist');
  VIEWS.forEach((v) => {
    const li = el('li');
    const b = el('button', 'nb');
    b.type = 'button';
    b.dataset.v = v.id;
    b.title = v.label;
    b.setAttribute('aria-label', v.label);
    b.innerHTML = '<span class="ic">' + MG.icon(v.icon) + '</span>';
    b.append(el('span', 'lb', v.label));
    b.onclick = () => { location.hash = '#' + v.id; };
    li.append(b);
    list.append(li);
  });

  /* tombol buka/tutup navigasi (ikon « berubah jadi » saat tertutup) */
  const toggle = $('#navtoggle');
  toggle.innerHTML = MG.icon('chev');
  function setNav(closed) {
    document.body.classList.toggle('nav-closed', closed);
    toggle.setAttribute('aria-expanded', String(!closed));
    toggle.setAttribute('aria-label', closed ? 'Buka navigasi' : 'Tutup navigasi');
    MG.store.setNavClosed(closed);
  }
  toggle.onclick = () => setNav(!document.body.classList.contains('nav-closed'));
  setNav(MG.store.navClosed());

  /* ---------- mulai ---------- */
  render(location.hash.slice(1) || 'home');
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('ready')));
})();
