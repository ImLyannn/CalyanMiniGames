globalThis.HC = globalThis.HC || {};
// Riwayat game (5 terakhir) berbasis Local Storage. Tanpa DOM; aman tanpa localStorage (jatuh ke memori biasa) dan tahan data rusak.
// Mencatat SEMUA langkah tiap ronde: alokasi pertahanan/serangan semua pemain (manusia dan bot), pemakaian kartu, hasil pertarungan,
// perubahan chip, serta (untuk bot) gaya, tingkat risiko, dan prediksi pertahanan lawan. Dipakai developer untuk menganalisis kinerja bot.
//
// Pembelajaran bot: sebelum game dimulai, profil jangka panjang pemain (HC.NPCMemory) dicampur dengan "bentuk terbaru" yang dihitung dari
// riwayat (blendPrior). Bentuk terbaru hanya memakai data yang memang terungkap di layar pertarungan (serangan dan petak yang diserang),
// jadi aturan fair play NPC tidak berubah: bot tidak pernah memakai alokasi tersembunyi dari game sebelumnya.
//
// Pembersihan: riwayat selalu dipangkas ke MAX_GAMES terbaru. Profil pemain yang lama tidak diperbarui dihapus (HC.NPCMemory.prune),
// kecuali profil milik pemain yang masih ada di 5 riwayat terakhir.
(function (HC) {
  const KEY = 'hc.history.v1';
  const VERSION = 1;
  const MAX_GAMES = 5;
  const MAX_BYTES = 1500000;           // batas aman total (Local Storage biasanya ~5 MB)
  const HIT_ERR = 1.5;                 // prediksi dianggap tepat jika selisih <= 1.5 chip (sama dengan ukuran di npc.js)
  const clamp = (n, lo, hi) => Math.min(Math.max(Number(n) || 0, lo), hi);
  const r2 = (n) => Math.round(n * 100) / 100;

  // ---------- Penyimpanan ----------
  const mem = { v: null };
  const memStorage = {
    getItem: () => mem.v,
    setItem: (k, v) => { mem.v = String(v); },
    removeItem: () => { mem.v = null; },
  };
  function getStorage(custom) {
    if (custom) return custom;
    try {
      const st = globalThis.localStorage;
      if (st && typeof st.getItem === 'function') {
        const probe = '__hc_probe__';
        st.setItem(probe, '1'); st.removeItem(probe);   // mode privat tertentu melempar error saat menulis
        return st;
      }
    } catch (e) { /* jatuh ke memori */ }
    return memStorage;
  }

  const emptyData = () => ({ version: VERSION, games: [] });
  const sortNewest = (a, b) => (b.startedAt || 0) - (a.startedAt || 0);

  function load(customStorage) {
    const st = getStorage(customStorage);
    try {
      const raw = st.getItem(KEY);
      if (!raw || typeof raw !== 'string') return emptyData();
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== VERSION || !Array.isArray(parsed.games)) return emptyData();
      const games = parsed.games.filter((g) => g && typeof g === 'object' && g.id && Array.isArray(g.players) && Array.isArray(g.rounds)).sort(sortNewest).slice(0, MAX_GAMES);
      return { version: VERSION, games };
    } catch (e) { return emptyData(); }
  }

  // Versi ringan sebuah game: teks efek kartu dibuang, angka tetap utuh (dipakai hanya jika penyimpanan hampir penuh).
  function slim(g) {
    g.rounds.forEach((rd) => rd.battles.forEach((b) => { delete b.fx; delete b.headline; }));
    g.slim = true;
    return g;
  }

  function save(data, customStorage) {
    const st = getStorage(customStorage);
    const games = (data.games || []).slice().sort(sortNewest).slice(0, MAX_GAMES);   // kelima terbaru selalu dipertahankan, sisanya dibuang
    const out = { version: VERSION, games };
    let json = JSON.stringify(out);
    // Terlalu besar: ringankan game dari yang paling lama, tanpa membuang satu pun dari kelima game.
    for (let i = games.length - 1; i >= 0 && json.length > MAX_BYTES; i--) { slim(games[i]); json = JSON.stringify(out); }
    try { st.setItem(KEY, json); return true; } catch (e) { /* kuota penuh: ringankan satu per satu dari yang paling lama */ }
    for (let i = games.length - 1; i >= 0; i--) {
      slim(games[i]);
      try { st.setItem(KEY, JSON.stringify(out)); return true; } catch (e) { /* belum cukup: lanjut ke game berikutnya */ }
    }
    return false;
  }

  const upsert = (data, g) => { const i = data.games.findIndex((x) => x.id === g.id); if (i >= 0) data.games[i] = g; else data.games.push(g); };

  // ---------- Pencatatan ----------
  const typeOf = (s, id) => (s.npc && s.npc[id] ? s.npc[id].level : 'human');
  const cardName = (id) => { try { return HC.Cards.get(id).name; } catch (e) { return String(id); } };
  const cardTier = (id) => { try { return HC.Cards.get(id).tier; } catch (e) { return 0; } };
  const uid = () => 'g' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);

  // Dipanggil saat game dimulai (setelah NPC.attach). Aman dipanggil lagi: game yang sama tidak dibuat ganda.
  function begin(s, opts) {
    if (!s) return null;
    if (s._hist) return s._hist;
    opts = opts || {};
    const now = opts.now != null ? opts.now : Date.now();
    const g = {
      id: uid(), v: VERSION, startedAt: now, endedAt: null, status: 'live',
      mode: s.cfg.mode, maxRounds: s.cfg.maxRounds, territories: s.cfg.territories, minDefense: s.cfg.minDefense, startCoins: s.cfg.startCoins,
      profileId: opts.profileId || (s._npcOpts && s._npcOpts.profileId) || null,
      profileSeat: opts.profileSeat != null ? opts.profileSeat : null,
      profiles: opts.profileIds || (s._npcOpts && s._npcOpts.profileIds) || null,   // {kursi: profileId} untuk tiap manusia (data lama tidak punya ini)
      players: s.players.map((p) => ({ id: p.id, name: p.name, type: typeOf(s, p.id), persona: s.npc && s.npc[p.id] && s.npc[p.id].level === 'hard' && s.npc[p.id].personality ? s.npc[p.id].personality.id : null })),
      learn: {},        // bekal pengetahuan bot Sulit di awal game (dari memori jangka panjang + riwayat terbaru)
      rounds: [], result: null, bots: null,
    };
    if (s.npc) {
      Object.keys(s.npc).forEach((k) => {
        const prof = s.npc[k], pr = prof.mem && prof.mem.prior;
        if (prof.level !== 'hard') return;
        g.learn[k] = pr ? { matches: pr.matchesObserved, recentGames: pr.recentGames || 0, aggression: r2(pr.aggression), avgAtkShare: r2(pr.avgAtkShare), heavyAttack: r2(pr.heavyAttackTendency) } : null;
      });
    }
    s._hist = g; s._histOpts = { storage: opts.storage };
    const data = load(opts.storage); upsert(data, g); save(data, opts.storage);
    return g;
  }

  // Dipanggil sekali setelah Round.resolve. Data yang dicatat sudah terungkap di layar hasil pertarungan.
  function recordRound(s) {
    if (!s || !s.result || !s.result.snap) return null;
    if (!s._hist) begin(s, {});
    const g = s._hist, st = s._histOpts && s._histOpts.storage, r = s.result, rep = r.report || { battles: [] };
    const byPlayer = (fn) => s.players.map((p) => fn(p));
    const moves = {};
    Object.keys(r.snap).forEach((id) => {
      const d = r.snap[id];
      moves[id] = { def: d.defense.slice(), atk: d.attacks.map((a) => ({ to: a.targetId, loc: a.territory, amt: a.amount })) };
    });
    const bots = {};
    if (s.npc) {
      Object.keys(s.npc).forEach((k) => {
        const prof = s.npc[k], mm = prof.mem || {};
        if (!r.snap[k]) return;   // bot yang sudah tereliminasi tidak bergerak
        const preds = Object.keys(mm.pendingPreds || {}).map((key) => { const [p, loc] = key.split(':').map(Number); return { p, loc, pred: r2(mm.pendingPreds[key]) }; });
        bots[k] = { lv: prof.level, style: prof.level === 'hard' && mm.styleState ? mm.styleState.current : prof.strat, risk: prof.level === 'hard' ? mm.lastRiskTier || null : null, preds };
      });
    }
    const dealt = s.cardPhase && s.cardPhase.dealt ? Object.keys(s.cardPhase.dealt).map((p) => ({ p: Number(p), id: s.cardPhase.dealt[p], name: cardName(s.cardPhase.dealt[p]), tier: cardTier(s.cardPhase.dealt[p]) })) : [];
    const rd = {
      r: s.round,
      chips: {
        start: byPlayer((p) => (s.roundStart[p.id] != null ? s.roundStart[p.id] : p.coins)),
        afterCards: byPlayer((p) => (r.afterCards[p.id] != null ? r.afterCards[p.id] : p.coins)),
        afterBattle: byPlayer((p) => (r.afterBattle[p.id] != null ? r.afterBattle[p.id] : p.coins)),
        end: byPlayer((p) => p.coins),
        battle: byPlayer((p) => r.deltas[p.id] || 0),
      },
      dealt,
      cards: (s.roundCards || []).map((rc) => ({ p: rc.playerId, id: rc.cardId, name: cardName(rc.cardId), tier: cardTier(rc.cardId), text: rc.text || '', note: rc.note || '' })),
      moves,
      battles: r.battles.map((b, i) => ({
        loc: b.territory, def: b.defenderId, kind: (rep.battles[i] && rep.battles[i].kind) || null, winners: b.winners.slice(), prize: b.prize,
        rows: b.participants.map((x) => ({ p: x.playerId, role: x.role === 'defense' ? 'D' : 'A', base: x.base, pow: x.power, won: x.won ? 1 : 0, d: x.delta })),
        headline: (rep.battles[i] && rep.battles[i].headline) || '',
        fx: (rep.battles[i] && rep.battles[i].effects) || [],
      })),
      out: (r.eliminated || []).slice(),
      crown: s.crown ? s.crown.slice() : [],
      quest: r.quests && r.quests.notes ? r.quests.notes.slice() : [],
      bots,
    };
    const i = g.rounds.findIndex((x) => x.r === rd.r);
    if (i >= 0) g.rounds[i] = rd; else g.rounds.push(rd);
    const data = load(st); upsert(data, g); save(data, st);
    return rd;
  }

  // Dipanggil saat game berakhir: hasil akhir + rangkuman apa yang dipelajari tiap bot. Lalu bersihkan data usang.
  function finish(s, opts) {
    if (!s || !s._hist) return null;
    const g = s._hist, st = s._histOpts && s._histOpts.storage;
    if (g.status === 'done') return g;
    g.status = 'done'; g.endedAt = opts && opts.now != null ? opts.now : Date.now();
    g.result = { ranking: HC.State.ranking(s).map((p) => ({ id: p.id, coins: p.coins, out: p.eliminated ? 1 : 0 })), winners: HC.State.winners(s).map((p) => p.id) };
    if (s.npc && HC.NPC && HC.NPC.diagnostics) {
      g.bots = {};
      Object.keys(s.npc).forEach((k) => {
        const d = HC.NPC.diagnostics(s, Number(k));
        if (!d) return;
        g.bots[k] = {
          level: d.level, personality: d.personality, style: d.style, openingPattern: d.openingPattern, explorationRate: r2(d.explorationRate),
          eval: { hits: d.eval.hits, total: d.eval.total, avgErr: r2(d.eval.avgErr) }, hasPrior: !!d.hasPrior,
          opponents: Object.fromEntries(Object.entries(d.opponents || {}).map(([oid, o]) => [oid, {
            roundsSeen: o.roundsSeen, confidence: r2(o.confidence), shiftEvents: o.shiftEvents, bait: r2(o.baitScore),
            traits: Object.fromEntries(Object.entries(o.profile || {}).map(([tk, tv]) => [tk, r2(tv)])),
          }])),
        };
      });
    }
    const data = load(st); upsert(data, g); save(data, st);
    prune({ storage: st });
    return g;
  }

  // ---------- Akses ----------
  const list = (customStorage) => load(customStorage).games;
  const get = (id, customStorage) => load(customStorage).games.find((g) => g.id === id) || null;
  function clear(customStorage) {
    const st = getStorage(customStorage);
    try { st.removeItem(KEY); return true; } catch (e) { return false; }
  }
  function exportJSON(id, customStorage) {
    const games = id ? [get(id, customStorage)].filter(Boolean) : list(customStorage);
    return JSON.stringify({ app: 'Hidden Chip', kind: 'game-history', version: VERSION, exportedAt: new Date().toISOString(), games });
  }
  function bytes(customStorage) {
    const st = getStorage(customStorage), len = (k) => { try { const v = st.getItem(k); return typeof v === 'string' ? v.length : 0; } catch (e) { return 0; } };
    return { history: len(KEY), memory: len(HC.NPCMemory ? HC.NPCMemory.KEY : 'hc.npc.memory.v1') };
  }

  // ---------- Analisis (murni, dari data yang tersimpan) ----------
  // Per pemain: hasil serangan/pertahanan, chip bersih dari battle, kartu yang dipakai. Untuk bot: akurasi prediksi pertahanan lawan.
  function analyze(g) {
    const per = {};
    g.players.forEach((p) => { per[p.id] = { id: p.id, name: p.name, type: p.type, persona: p.persona, rounds: 0, atkBattles: 0, atkWins: 0, atkChips: 0, defBattles: 0, defHeld: 0, battleNet: 0, cards: 0, predTotal: 0, predHits: 0, predErr: 0, styles: {}, risks: {} }; });
    g.rounds.forEach((rd) => {
      Object.keys(rd.moves).forEach((id) => { if (per[id]) per[id].rounds++; });
      rd.battles.forEach((b) => b.rows.forEach((x) => {
        const a = per[x.p]; if (!a) return;
        if (x.role === 'A') { a.atkBattles++; a.atkChips += x.base; if (x.won) a.atkWins++; } else { a.defBattles++; if (x.won) a.defHeld++; }
        a.battleNet += x.d;
      }));
      rd.cards.forEach((c) => { if (per[c.p]) per[c.p].cards++; });
      Object.keys(rd.bots || {}).forEach((id) => {
        const a = per[id], b = rd.bots[id]; if (!a) return;
        if (b.style) a.styles[b.style] = (a.styles[b.style] || 0) + 1;
        if (b.risk) a.risks[b.risk] = (a.risks[b.risk] || 0) + 1;
        (b.preds || []).forEach((pr) => {
          const mv = rd.moves[pr.p], actual = mv ? mv.def[pr.loc] : null;
          if (actual == null) return;
          const err = Math.abs(actual - pr.pred);
          a.predTotal++; a.predErr += err; if (err <= HIT_ERR) a.predHits++;
        });
      });
    });
    return g.players.map((p) => per[p.id]);
  }

  // ---------- Pembelajaran dari riwayat ----------
  const arr5 = (T) => Array(T).fill(0);
  const normArr = (a) => { const sm = a.reduce((x, y) => x + y, 0) || 1; return a.map((v) => Number((v / sm).toFixed(4))); };

  // Bentuk terbaru satu pemain (profileId) dari riwayat tersimpan, bobot makin kecil untuk game yang makin lama (0.8^k).
  // Hanya memakai baris pertarungan (terungkap ke semua pemain): serangan si pemain dan petak pertahanannya yang diserang.
  function recentForm(profileId, customStorage) {
    if (!profileId) return null;
    // Kursi pemilik profileId di game g: lewat g.profiles (multi-manusia) atau jalur lama (profileId + profileSeat tunggal).
    const seatIn = (g) => {
      if (g.profiles) { const k = Object.keys(g.profiles).find((x) => g.profiles[x] === profileId); if (k != null) return Number(k); }
      return g.profileId === profileId && g.profileSeat != null ? g.profileSeat : null;
    };
    const games = load(customStorage).games.filter((g) => seatIn(g) != null && g.rounds.length >= 3);
    if (!games.length) return null;
    let wSum = 0, aggr = 0, share = 0, heavy = 0, heavyW = 0, used = 0;
    let atkLocs = null, favLocs = null;
    games.forEach((g, k) => {
      const w = Math.pow(0.8, k), seat = seatIn(g), T = g.territories || 5, floor = T * (g.minDefense || 1);
      let rounds = 0, atkRounds = 0, shareSum = 0, atkN = 0, heavyN = 0;
      const al = arr5(T), fl = arr5(T);
      g.rounds.forEach((rd) => {
        if (!rd.moves[seat]) return;
        rounds++;
        const spare = Math.max(1, (rd.chips.afterCards[seat] || 0) - floor);
        let tot = 0, any = false;
        rd.battles.forEach((b) => b.rows.forEach((x) => {
          if (x.p !== seat) return;
          if (x.role === 'A') { any = true; tot += x.base; atkN++; if (x.base >= 5) heavyN++; al[b.loc] += 1; }
          else fl[b.loc] += x.base >= 5 ? 1 : x.base >= 3 ? 0.5 : 0;
        }));
        if (any) atkRounds++;
        shareSum += clamp(tot / spare, 0, 1);
      });
      if (rounds < 3) return;
      used++; wSum += w;
      aggr += w * (atkRounds / rounds); share += w * (shareSum / rounds);
      if (atkN) { heavy += w * (heavyN / atkN); heavyW += w; }
      atkLocs = (atkLocs || arr5(T)).map((v, t) => v + w * (al[t] + 0.2));
      favLocs = (favLocs || arr5(T)).map((v, t) => v + w * (fl[t] + 0.2));
    });
    if (!used) return null;
    return { games: used, aggression: aggr / wSum, avgAtkShare: share / wSum, heavyAttackTendency: heavyW ? heavy / heavyW : null, attackLocs: normArr(atkLocs), favLocs: normArr(favLocs) };
  }

  // Campur profil jangka panjang (prior) dengan bentuk terbaru. Makin banyak game terbaru, makin besar pengaruhnya (maks 50%).
  // Mengembalikan objek baru; prior asli tidak diubah. Tanpa riwayat yang cocok: prior dikembalikan apa adanya.
  function blendPrior(prior, profileId, customStorage) {
    let rf = null;
    try { rf = recentForm(profileId, customStorage); } catch (e) { rf = null; }
    if (!rf) return prior;
    const base = Object.assign({}, prior || (HC.NPCMemory ? HC.NPCMemory.defaultProfile() : {}));
    const w = Math.min(0.5, 0.18 * rf.games);
    const mix = (a, b) => (b == null ? a : Number((a * (1 - w) + clamp(b, 0, 1) * w).toFixed(4)));
    const mixArr = (a, b) => (Array.isArray(a) && a.length === b.length ? normArr(a.map((v, i) => v * (1 - w) + b[i] * w)) : b);
    base.aggression = mix(base.aggression != null ? base.aggression : 0.4, rf.aggression);
    base.avgAtkShare = mix(base.avgAtkShare != null ? base.avgAtkShare : 0.35, rf.avgAtkShare);
    base.heavyAttackTendency = mix(base.heavyAttackTendency != null ? base.heavyAttackTendency : 0.25, rf.heavyAttackTendency);
    base.attackLocs = mixArr(base.attackLocs, rf.attackLocs);
    base.favLocs = mixArr(base.favLocs, rf.favLocs);
    base.matchesObserved = Math.max(prior ? prior.matchesObserved : 0, rf.games);
    base.recentGames = rf.games;
    return base;
  }

  // ---------- Pembersihan ----------
  // 1) riwayat dipangkas ke MAX_GAMES terbaru; 2) profil pembelajaran yang usang (tidak diperbarui lama) dihapus,
  // kecuali profil milik pemain yang masih ada di 5 riwayat terakhir. Mengembalikan ringkasan untuk ditampilkan.
  function prune(opts) {
    opts = opts || {};
    const st = opts.storage, data = load(st);
    const beforeRaw = (() => { try { const v = getStorage(st).getItem(KEY); return v ? (JSON.parse(v).games || []).length : 0; } catch (e) { return 0; } })();
    save(data, st);
    const keep = [].concat.apply([], data.games.map((g) => [g.profileId].concat(g.profiles ? Object.keys(g.profiles).map((k) => g.profiles[k]) : []))).filter(Boolean);
    let removedProfiles = 0;
    if (HC.NPCMemory && typeof HC.NPCMemory.prune === 'function') {
      try { removedProfiles = HC.NPCMemory.prune(keep, st, opts.now); } catch (e) { removedProfiles = 0; }
    }
    return { games: data.games.length, removedGames: Math.max(0, beforeRaw - data.games.length), removedProfiles };
  }

  HC.History = { KEY, VERSION, MAX_GAMES, HIT_ERR, load, save, begin, recordRound, finish, list, get, clear, exportJSON, bytes, analyze, recentForm, blendPrior, prune };
})(globalThis.HC);
