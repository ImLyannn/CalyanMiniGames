// Penghubung: state UI sementara + event. Logika game ada di modul lain.
(function (HC) {
  const app = document.getElementById('app');
  const S = { screen: 'menu', mode: HC.Config.mode, count: 2, rounds: HC.Config.maxRounds, names: ['Pemain 1', 'Pemain 2', 'Pemain 3', 'Pemain 4'], seats: ['human', 'normal', 'normal', 'normal'], botNames: {}, setupErr: '', autoEnded: false, help: false, memResetMsg: '', histSel: null, histMsg: '', histConfirm: false, state: null, queue: [], idx: 0, kind: 'alloc', pick: null, params: {}, err: '', cardMsg: null };
  const toInt = (el) => { const n = parseInt(el.value, 10); return isNaN(n) ? 0 : n; };
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const pid = () => S.queue[S.idx];

  // Efek (suara, getar, denyut). Tanpa fx.js (mis. di tes) semua panggilan menjadi tidak berbuat apa-apa.
  const FX = HC.FX || new Proxy({}, { get: () => () => {} });
  const R = { timers: [], prev: {}, rv: null };   // timer animasi, nilai petak sebelumnya, kartu reveal
  const later = (fn, ms) => { const t = setTimeout(fn, ms); R.timers.push(t); return t; };
  const clearLater = () => { R.timers.forEach(clearTimeout); R.timers = []; R.rv = null; };

  function render(resetScroll) {
    const U = HC.UI, s = S.state, y = window.scrollY;
    const v = {
      menu: () => U.menu(), rules: () => U.rules(S), settings: () => U.settings(S), setup: () => U.setup(S), history: () => U.history(S), historyGame: () => U.historyGame(S),
      handoff: () => U.handoff(s, S), allocation: () => U.allocation(s, pid(), S), cardTurn: () => U.cardTurn(s, pid(), S),
      cardResult: () => U.cardResult(S, s, pid()), battle: () => U.battle(s, S), summary: () => U.summary(s, S), over: () => U.over(s, S),
    };
    clearLater(); cancelHC();
    if (document.body && document.body.classList) document.body.classList.remove('sealing');
    app.innerHTML = v[S.screen]();
    window.scrollTo(0, resetScroll ? 0 : y);
    snap(); setTension();
    if (resetScroll && S.screen === 'battle') runReveal();
  }
  const go = (screen) => { S.help = false; S.screen = screen; render(true); };
  const refresh = () => { const y = window.scrollY; app.innerHTML = S.screen === 'cardTurn' ? HC.UI.cardTurn(S.state, pid(), S) : HC.UI.allocation(S.state, pid(), S); window.scrollTo(0, y); markChanges(); setTension(); };

  // ---------- Animasi alokasi ----------
  // Simpan nilai tiap petak; setelah render ulang, petak yang berubah diberi kelas bump (naik) atau dip (turun).
  function snap() {
    R.prev = {};
    if (!app.querySelectorAll) return;
    app.querySelectorAll('[data-key]').forEach((el) => { R.prev[el.dataset.key] = Number(el.dataset.val); });
  }
  function markChanges() {
    if (!app.querySelectorAll) return;
    app.querySelectorAll('[data-key]').forEach((el) => {
      const k = el.dataset.key, now = Number(el.dataset.val), was = R.prev[k];
      if (was == null || was !== now) {
        el.classList.add(was != null && now < was ? 'dip' : 'bump');
        const top = el.querySelector && el.querySelector('.pile .disc:last-child');
        if (top && (was == null || now > was)) top.classList.add('drop');
      }
      R.prev[k] = now;
    });
  }
  // Tekanan layar mengikuti seberapa banyak chip yang dipertaruhkan (hanya di fase alokasi).
  function setTension() { FX.tension(S.screen === 'allocation' && S.state ? HC.UI.tension(S.state, pid()) : 0); }


  const isNpc = (id) => !!(HC.NPC && S.state && HC.NPC.isNpc(S.state, id));
  function startQueue(ids, kind) { S.queue = ids; S.idx = 0; S.kind = kind; S.pick = null; proceed(); }
  // Maju ke giliran manusia berikutnya. Giliran NPC dijalankan langsung (kartu atau alokasi), tanpa layar serah-terima.
  // Setelah antrean habis: Card Phase -> mulai alokasi; alokasi -> hitung pertarungan.
  function proceed() {
    const s = S.state;
    while (S.idx < S.queue.length && isNpc(S.queue[S.idx])) {
      const id = S.queue[S.idx];
      if (S.kind === 'card') HC.NPC.playCards(s, id); else HC.NPC.act(s, id);
      S.idx++;
    }
    if (S.idx < S.queue.length) return go('handoff');
    if (S.kind === 'card') { HC.Round.finishCardPhase(s); return beginAlloc(); }
    HC.Round.resolve(s);
    if (HC.NPC) HC.NPC.observe(s);
    go('battle');
  }
  const beginAlloc = () => startQueue(S.state.allocOrder, 'alloc'); // pemakai Last Calculation (id surveillance) paling akhir
  function route() { // setelah Round.next()
    const s = S.state;
    if (s.phase === 'over') { if (HC.NPC && HC.NPC.finishMatch) HC.NPC.finishMatch(s); if (HC.History) HC.History.finish(s); go('over'); }
    else if (s.phase === 'card') startQueue(s.cardPhase.order, 'card');
    else beginAlloc();
  }
  function nextCardPlayer() { S.pick = null; S.err = ''; S.idx++; proceed(); }

  // Tombol +/- pertahanan: berhenti di batas (min 1 chip / sisa chip habis).
  function stepDef(t, d) {
    const s = S.state, cur = s.decisions[pid()].defense[t];
    if (d > 0 && HC.State.check(s, pid()).remaining < 1) return false;
    if (d < 0 && cur <= s.cfg.minDefense) return false;
    HC.State.setDefense(s, pid(), t, cur + d);
    refresh(); FX.drop(d > 0);
    return true;
  }
  // Tombol +/- jumlah chip serangan: min 1 chip, berhenti saat sisa chip habis.
  function stepAtk(i, d) {
    const s = S.state, atk = s.decisions[pid()].attacks[i];
    if (!atk) return false;
    if (d > 0 && HC.State.check(s, pid()).remaining < 1) return false;
    if (d < 0 && atk.amount <= 1) return false;
    HC.State.updateAttack(s, pid(), i, { amount: atk.amount + d });
    refresh(); FX.drop(d > 0);
    return true;
  }
  // Satu pintu untuk semua tombol tahan: pertahanan (data-t) atau serangan (data-kind="atk", data-i).
  const stepOf = (h) => (h.dataset.kind === 'atk' ? stepAtk(Number(h.dataset.i), Number(h.dataset.d)) : stepDef(Number(h.dataset.t), Number(h.dataset.d)));
  let hold = null;
  const stopHold = () => { clearTimeout(hold); hold = null; };
  function startHold(h) {
    stopHold();
    const ds = Object.assign({}, h.dataset); // elemen diganti saat render ulang, salin datanya dulu
    const go2 = () => stepOf({ dataset: ds });
    if (!go2()) return;
    const tick = () => { hold = go2() ? setTimeout(tick, 70) : null; };
    hold = setTimeout(tick, 400);
  }

  // ---------- Tombol tahan (handoff dan kunci keputusan) ----------
  // Tahan data-ms milidetik: cincin terisi, jantung berdetak makin cepat (khusus kunci), lalu aksi jalan.
  // Klik biasa diabaikan; papan ketik (Enter/Spasi) tetap langsung bekerja supaya bisa diakses.
  let hc = null;
  function startHC(btn) {
    if (btn.disabled) return;
    cancelHC();
    const ms = Number(btn.dataset.ms) || 1200, act = btn.dataset.hc;
    btn.style.setProperty('--ms', ms + 'ms');
    btn.classList.add('holding');
    hc = { btn, act, done: false, beatT: null, timer: setTimeout(finishHC, ms) };
    if (act === 'lock') {
      const base = S.screen === 'allocation' ? HC.UI.tension(S.state, pid()) : 0;
      const beat = (n) => {
        if (!hc || hc.done) return;
        FX.beat(0.5 + Math.min(n, 5) * 0.1); FX.tension(base + (1 - base) * Math.min(1, (n + 1) / 4));
        hc.beatT = setTimeout(() => beat(n + 1), Math.max(250, 620 - n * 90));
      };
      beat(0);
    }
  }
  function cancelHC() {
    if (!hc || hc.done) return;
    clearTimeout(hc.timer); clearTimeout(hc.beatT);
    hc.btn.classList.remove('holding');
    hc = null; setTension();
  }
  function finishHC() {
    if (!hc || hc.done) return;
    const h = hc; h.done = true; clearTimeout(h.beatT);
    h.btn.classList.remove('holding'); h.btn.classList.add('done');
    if (document.body && document.body.classList) document.body.classList.add('sealing');
    if (h.act === 'lock') FX.seal(); else FX.drop(true);
    setTimeout(() => { hc = null; actions[h.act](h.btn); }, h.act === 'lock' ? 450 : 150);
  }

  // ---------- Reveal hasil pertarungan ----------
  // Kartu ditutup lalu dibuka satu per satu: angka tiap pihak naik dari yang terkecil ke terbesar, baru pemenangnya jelas.
  function countUp(el, to, ms) {
    if (!el) return;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      el.textContent = String(k < 1 ? Math.round(to * (1 - Math.pow(1 - k, 3))) : to);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function showAll() {
    if (!app.querySelectorAll) return;
    app.querySelectorAll('.reveal').forEach((c) => {
      c.classList.remove('rv-wait', 'rv-active'); c.classList.add('rv-done');
      c.querySelectorAll('.tile').forEach((t) => { t.classList.add('shown'); const pw = t.querySelector('.pw'); if (pw) pw.textContent = t.dataset.to; });
    });
    const bar = app.querySelector('.rv-bar'); if (bar) bar.classList.add('gone');
  }
  function openCard(c, done) {
    const close = c.dataset.close === '1', kind = c.dataset.kind;
    if (c.scrollIntoView) c.scrollIntoView({ block: 'center', behavior: 'smooth' });
    c.classList.remove('rv-wait'); c.classList.add('rv-active');
    FX.tension(close ? 1 : 0.7); FX.beat(0.8);
    const tiles = [].slice.call(c.querySelectorAll('.tile')).sort((a, b) => Number(a.dataset.to) - Number(b.dataset.to));
    let t = close ? 1500 : 900;
    tiles.forEach((tile, k) => {
      const last2 = close && k >= tiles.length - 2;   // dua terakhir pada pertarungan tipis: diperlambat
      later(() => { tile.classList.add('shown'); countUp(tile.querySelector('.pw'), Number(tile.dataset.to), 520); FX.tick(k); if (last2) FX.beat(1); }, t);
      t += last2 ? 1100 : 520;
    });
    later(() => {
      c.classList.remove('rv-active'); c.classList.add('rv-done'); FX.tension(0.15);
      if (kind === 'attack') { c.classList.add('shake'); FX.lose(); } else if (kind === 'defense') FX.win(); else FX.thud();
      done();
    }, t + 350);
  }
  function runReveal() {
    if (!app.querySelectorAll || FX.reduced()) return;   // gerak dikurangi: langsung tampil terbuka
    const cards = [].slice.call(app.querySelectorAll('.reveal'));
    if (!cards.length) return;
    cards.forEach((c) => { c.classList.add('rv-wait'); c.querySelectorAll('.pw').forEach((p) => { p.textContent = '?'; }); });
    R.rv = cards;
    let i = 0;
    const next = () => {
      if (i >= cards.length) { FX.tension(0); const bar = app.querySelector('.rv-bar'); if (bar) bar.classList.add('gone'); return; }
      openCard(cards[i++], () => later(next, 700));
    };
    later(next, 500);
  }

  // Nilai awal target yang selalu valid (dua target wajib berbeda tidak pernah dimulai dari pilihan yang sama).
  function defaultTargets() {
    const opps = HC.State.active(S.state).filter((x) => x.id !== pid()).map((x) => x.id);
    const two = HC.Cards.get(S.pick).modes[0].target === 'enemyLoc2';
    Object.assign(S.params, { player: opps[0], player2: two ? opps[0] : opps[1], loc: 0, loc2: 1 });
  }
  // Dua target wajib berbeda: jika pilihan kedua jatuh sama dengan pertama, geser ke lokasi berikutnya.
  function fixTargets() {
    const q = S.params, T = S.state.cfg.territories, t = HC.Cards.get(S.pick).modes[0].target;
    if ((t === 'ownLoc2' || (t === 'enemyLoc2' && q.player === q.player2)) && q.loc === q.loc2) q.loc2 = (q.loc + 1) % T;
  }

  function ensureBotNames() {
    if (!HC.NPC || !HC.NPC.pickBotName) return;
    const used = new Set(HC.NPC.usedNames ? HC.NPC.usedNames() : []);
    const taken = [];
    for (let i = 0; i < S.count; i++) {
      if ((S.seats[i] || 'human') === 'human') { delete S.botNames[i]; continue; }
      const cur = S.botNames[i];
      if (cur && !used.has(cur) && !taken.includes(cur)) taken.push(cur);
      else S.botNames[i] = '';
    }
    for (let i = 0; i < S.count; i++) {
      if ((S.seats[i] || 'human') !== 'human' && !S.botNames[i]) {
        const picked = HC.NPC.pickBotName(taken);
        S.botNames[i] = picked;
        taken.push(picked);
      }
    }
  }

  // Unduh teks sebagai berkas (untuk analisis di luar game). Mengembalikan false jika peramban menolak.
  function download(name, text) {
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    } catch (e) { return false; }
  }
  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

  const actions = {
    history: () => { S.histMsg = ''; S.histConfirm = false; go('history'); },
    histOpen: (el) => { S.histSel = el.dataset.id; S.histMsg = ''; go('historyGame'); },
    histBack: () => { S.histConfirm = false; S.histMsg = ''; go('history'); },
    histExport: (el) => {
      if (!HC.History) return;
      const id = el.dataset.id === 'all' ? null : el.dataset.id;
      S.histMsg = download('hidden-chip-history-' + (id ? id : 'semua') + '-' + stamp() + '.json', HC.History.exportJSON(id)) ? 'Berkas JSON diunduh.' : 'Peramban menolak unduhan. Coba buka game di peramban lain.';
      render();
    },
    histPrune: () => {
      const r = HC.History.prune();
      S.histMsg = 'Pembersihan selesai: ' + r.games + ' history dipertahankan' + (r.removedProfiles ? ', ' + r.removedProfiles + ' profil pembelajaran usang dihapus.' : ', tidak ada profil usang yang perlu dihapus.');
      render();
    },
    histClear: () => { S.histConfirm = true; render(); },
    histClearNo: () => { S.histConfirm = false; render(); },
    histClearYes: () => { HC.History.clear(); S.histConfirm = false; S.histMsg = 'Semua history dihapus.'; render(); },
    menu: () => { S.memResetMsg = ''; go('menu'); }, rules: () => go('rules'), settings: () => { S.memResetMsg = ''; go('settings'); }, setup: () => { S.botNames = {}; ensureBotNames(); go('setup'); },
    resetNpcMem: () => { if (HC.NPCMemory) HC.NPCMemory.reset(); S.memResetMsg = 'Memori AI lokal telah diatur ulang.'; render(); },
    count: (el) => { S.count = Number(el.dataset.n); ensureBotNames(); render(); },
    mode: (el) => { S.mode = el.dataset.mode; render(); },
    seat: (el) => { const i = Number(el.dataset.i), ty = el.dataset.type; S.seats[i] = ty; if (ty === 'human') delete S.botNames[i]; S.setupErr = ''; ensureBotNames(); render(); },
    start: () => {
      const seats = S.seats.slice(0, S.count);
      if (!seats.includes('human')) { S.setupErr = 'Minimal satu kursi harus diisi pemain manusia.'; return render(); }
      ensureBotNames();
      const usedNow = [];
      const names = seats.map((t, i) => {
        if (t === 'human') return S.names[i];
        const bn = S.botNames[i] || HC.NPC.pickBotName(usedNow);
        usedNow.push(bn);
        return bn + ' (bot)';
      });
      if (HC.NPC.markNamesUsed) HC.NPC.markNamesUsed(usedNow);
      S.botNames = {};
      S.setupErr = ''; S.autoEnded = false;
      S.state = HC.Setup.start(names, { maxRounds: S.rounds, mode: S.mode });
      const hi = seats.indexOf('human');
      // Satu profil per pemain manusia (kunci dari nama). Dua manusia dengan nama yang menghasilkan kunci sama dibedakan dengan akhiran kursi.
      const profileIds = {}, usedIds = new Set();
      seats.forEach((t, i) => {
        if (t !== 'human') return;
        const raw = String(S.names[i] || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
        let id = raw ? 'p_' + raw.slice(0, 20) : (usedIds.size ? 'p_kursi' + (i + 1) : 'localProfile');
        if (usedIds.has(id)) id = id.slice(0, 26) + '_k' + (i + 1);
        usedIds.add(id); profileIds[i] = id;
      });
      const profileId = hi >= 0 ? profileIds[hi] : 'localProfile';   // jalur lama: profil manusia pertama
      HC.NPC.attach(S.state, seats, Math.random, { persistent: true, profileId, profileIds });
      if (HC.History) HC.History.begin(S.state, { profileId, profileSeat: hi >= 0 ? hi : null, profileIds });
      route();
    },
    ready: () => { S.err = ''; go(S.kind === 'card' ? 'cardTurn' : 'allocation'); },
    atkAdd: () => { if (HC.State.check(S.state, pid()).remaining < 1) return; if (!HC.State.addAttack(S.state, pid())) return refresh(); refresh(); FX.drop(true); },
    atkDel: (el) => { HC.State.removeAttack(S.state, pid(), Number(el.dataset.i)); refresh(); FX.drop(false); },
    lock: () => {
      const res = HC.State.lock(S.state, pid());
      if (!res.valid) return refresh();
      S.idx++;
      proceed();
    },
    summary: () => { S.state.phase = 'summary'; go('summary'); },
    next: () => {
      HC.Round.next(S.state);
      if (S.state.phase !== 'over' && S.state.npc && !HC.NPC.humans(S.state).length) { HC.NPC.autoplay(S.state); S.autoEnded = true; }
      route();
    },
    pickCard: (el) => {
      S.pick = el.dataset.id; S.err = ''; S.params = {};
      defaultTargets();
      refresh();
    },
    cancelPick: () => { S.pick = null; S.err = ''; refresh(); },
    useCard: () => {
      const r = HC.Cards.use(S.state, pid(), S.pick, S.params);
      if (!r.ok) { S.err = r.error; return refresh(); }
      if (r.info) { S.cardMsg = r.info; S.pick = null; return go('cardResult'); }
      nextCardPlayer();
    },
    skipCard: () => nextCardPlayer(),
    sfx: (el) => {
      const off = FX.toggle();
      if (app.querySelectorAll) app.querySelectorAll('.snd').forEach((b) => { b.setAttribute('aria-pressed', off ? 'false' : 'true'); b.innerHTML = HC.UI.soundIcon(off); });
    },
    skipReveal: () => { clearLater(); FX.tension(0); showAll(); },
    cardNext: () => nextCardPlayer(),
    openHelp: () => { if (!S.state) return; S.help = true; render(); },
    closeHelp: () => { S.help = false; render(); },
    closeHelpBg: (el, e) => { if (e && e.target === el) { S.help = false; render(); } },
  };

  const changes = {
    rounds: (el) => { S.rounds = Number(el.value); },
    def: (el) => {
      const s = S.state, t = Number(el.dataset.t), cur = s.decisions[pid()].defense[t];
      HC.State.setDefense(s, pid(), t, clamp(toInt(el), s.cfg.minDefense, cur + Math.max(0, HC.State.check(s, pid()).remaining)));
      refresh();
    },
    atkTarget: (el) => { HC.State.updateAttack(S.state, pid(), Number(el.dataset.i), { targetId: Number(el.value) }); refresh(); },
    atkTerr: (el) => { HC.State.updateAttack(S.state, pid(), Number(el.dataset.i), { territory: Number(el.value) }); refresh(); },
    atkAmt: (el) => {
      const s = S.state, i = Number(el.dataset.i), cur = s.decisions[pid()].attacks[i].amount;
      HC.State.updateAttack(s, pid(), i, { amount: clamp(toInt(el), 1, cur + Math.max(0, HC.State.check(s, pid()).remaining)) });
      refresh();
    },
    cp: (el) => { S.params[el.dataset.k] = Number(el.value); fixTargets(); refresh(); },
  };

  app.addEventListener('click', (e) => {
    const h = e.target.closest('[data-hold]');
    if (h && e.detail === 0) return void stepOf(h); // keyboard
    const held = e.target.closest('[data-hc]');
    if (held && e.detail > 0) return;               // sentuh/mouse: hanya lewat tahan (lihat pointerdown)
    if (held) FX.seal();                            // papan ketik: langsung jalan
    const el = e.target.closest('[data-action]');
    if (el) actions[el.dataset.action](el, e);
  });
  // Enter = kunci alokasi (khusus desktop: peramban dengan mouse/trackpad; layar sentuh tidak terpengaruh).
  const isDesktop = () => !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  let enterLock = false;   // cegah kunci ganda selama animasi segel
  function enterToLock(e) {
    if (e.key !== 'Enter' || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (S.screen !== 'allocation' || S.help || enterLock || !S.state || !isDesktop()) return;
    const el = e.target, tag = el && el.tagName;
    if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'A' || tag === 'TEXTAREA') return;   // Enter di tombol/pilihan tetap fungsi aslinya
    e.preventDefault();
    if (tag === 'INPUT' && el.blur) el.blur();   // simpan angka yang sedang diketik (memicu event change) sebelum mengunci
    const res = HC.State.check(S.state, pid());
    if (!res.valid) return refresh();             // tampilkan daftar kesalahan, jangan kunci
    enterLock = true; cancelHC();
    if (document.body && document.body.classList) document.body.classList.add('sealing');
    FX.seal();
    setTimeout(() => { enterLock = false; if (S.screen === 'allocation') actions.lock(); }, 450);
  }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.help) { S.help = false; render(); } enterToLock(e); });
  app.addEventListener('pointerdown', (e) => {
    FX.unlock();   // suara baru boleh dinyalakan setelah ada sentuhan pertama
    const c = e.target.closest('[data-hc]');
    if (c && e.button === 0) { e.preventDefault(); return void startHC(c); }
    const h = e.target.closest('[data-hold]');
    if (!h || h.disabled || e.button !== 0) return;
    e.preventDefault();
    startHold(h);
  });
  app.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]') || e.target.closest('[data-hc]')) e.preventDefault(); });
  ['pointerup', 'pointercancel', 'blur'].forEach((ev) => window.addEventListener(ev, () => { stopHold(); cancelHC(); }));
  app.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el) changes[el.dataset.change](el); });
  app.addEventListener('input', (e) => { if (e.target.dataset.input === 'name') S.names[Number(e.target.dataset.i)] = e.target.value; });

  FX.bind(document.getElementById('fx'));
  if (HC.History) { try { HC.History.prune(); } catch (e) { /* abaikan */ } }   // buang data usang tiap kali game dibuka (5 history terakhir tetap)
  render();
})(globalThis.HC);
