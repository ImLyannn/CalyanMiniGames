globalThis.HC = globalThis.HC || {};
(function (HC) {
  // Setiap kartu punya tepat satu efek. `modes` tetap berupa array berisi satu elemen (bentuk data lama dipertahankan); efek itu menentukan target, jenis efek, dan angka.
  // target: none | opp | opp2 | enemyLoc | enemyLoc2 | ownLoc | ownLoc2
  //   enemyLoc2 = dua lokasi lawan berbeda (player/loc & player2/loc2); ownLoc2 = dua lokasimu yang berbeda (loc & loc2).
  // Deskripsi dibuat dari angka mode, supaya teks UI selalu sama dengan nilai yang dihitung Battle System.
  const mode = (target, kind, value, desc, opts) => Object.assign({ target, kind, value: value || 0 }, opts || {}, { desc: typeof desc === 'function' ? desc(value, opts || {}) : desc });
  const C = (id, name, tier, category, modes) => {
    const c = { id, name, tier, category, modes, duration: modes[0].duration || 'Ronde ini' };
    c.target = modes[0].target;
    c.desc = modes[0].desc;
    return c;
  };
  const CARDS = [
    C('stipend', 'Payday', 1, 'Economy', [mode('none', 'temp', 3, (v, o) => `+${v} chip tambahan secara langsung. Akan hilang ${o.perRound} chip per ronde mulai ronde berikutnya, sebanyak ${v} kali.`, { perRound: 1, fadeDelay: 1, duration: 'Chip tambahan 3, hilang 1 per ronde' })]),
    C('penetration', 'Pillager', 1, 'Economy', [mode('none', 'penetration', 70, (v) => `Setiap kali memenangkan pertarungan di petak milik lawan, pengguna kartu berpeluang ${v}% untuk mencuri 1 chip dari lawan itu (maximal 1 chip).`)]),
    C('reinforce', 'Reinforcement', 1, 'Defense', [mode('none', 'defBonusAll', 1, (v) => `+${v} pertahanan pada seluruh lokasimu.`)]),
    C('precision', 'Precision', 1, 'Attack', [mode('enemyLoc2', 'atkBonus', 2, (v) => `+${v} kekuatan untuk seranganmu ke masing-masing dari dua lokasi lawan yang berbeda.`)]),
    C('recovery', 'Recovery', 1, 'Economy', [mode('none', 'recover', 2, (v, o) => `Pulihkan maks. ${v} chip yang hilang di ronde lalu. Jika berhasil memulihkan ${v} chip, kamu mendapat ${o.extra} chip bonus.`, { extra: 1 })]),
    C('sabotage', 'Sabotage', 1, 'Manipulation', [
      mode('enemyLoc', 'sabotageAll', 2, (v) => `Pilih salah satu lokasi. -${v} pertahanan dan -${v} kekuatan penyerang pada lokasi yang dipilih (efek ini tidak berlaku untuk pengguna kartu)`)]),
    C('tax', 'Tax Collector', 2, 'Economy', [
      mode('none', 'tax', 3, (v, o) => `Mencuri chip dari pemain lain secara acak. Jumlah curian: 1 chip (${o.odds[0]}%), 2 chip (${o.odds[1]}%), atau 3 chip (${o.odds[2]}%).`, { random: true, odds: [60, 30, 10] })]),
    C('boom', 'Economic Boom', 2, 'Economy', [mode('none', 'boom', 4, (v, o) => `+${v} chip secara langsung, lalu -${o.decay} chip secara langsung di ronde berikutnya.`, { decay: 2, decayRounds: 1, duration: '+4 chip, -2 chip di ronde berikutnya' })]),
    C('counter', 'Counter Attack', 2, 'Defense', [
      mode('ownLoc', 'counter', 4, (v, o) => `Pilih 1 petak defensif: +${v} pertahanan, ditambah +${o.extra} untuk setiap pemain yang menyerang petak itu (maks. +${o.extra * o.cap}). 1 penyerang = +${v + o.extra}, 2 penyerang = +${v + o.extra * 2}, 3 penyerang = +${v + o.extra * 3}. Jika petak itu diserang lebih dari 1 pemain, kamu mendapat +${o.coin} chip.`, { extra: 3, cap: 3, coin: 1 })]),
    C('doublestrike', 'Double Strike', 2, 'Attack', [
      mode('enemyLoc', 'armorBreak', 3, (v, o) => `+${v} kekuatan untuk seranganmu ke satu lokasi lawan dan -${o.extra} pertahanan lokasi yang sama.`, { extra: 2 })]),
    C('fortification', 'Dual Security', 2, 'Defense', [
      mode('ownLoc2', 'defBonus', 6, (v) => `+${v} pertahanan pada masing-masing dari dua lokasimu yang berbeda.`)]),
    C('protection', 'Absolute Defense', 2, 'Manipulation', [mode('ownLoc', 'protect', 0, 'Pilih satu lokasimu. Lokasi yang dipilih dijamin memenangkan pertarungan di ronde ini.')]),
    C('mass', 'Mass Reinforcement', 2, 'Defense', [
      mode('none', 'defBonusAll', 2, (v) => `+${v} pertahanan pada kelima lokasimu.`)]),
    C('omniscience', 'Insider Information', 3, 'Information Dominance', [mode('none', 'omniscience', 4, (v, o) => `Selama ${v} ronde berikutnya (ronde ini dan ronde setelahnya), kamu dapat melihat seluruh kartu yang dimiliki pemain lain: nama, tier, dan status (AVAILABLE = kartu masih tersedia/belum digunakan, USED = kartu sudah/sedang digunakan). Kamu juga mendapat ${o.temp} chip tambahan yang hanya bertahan 1 ronde: bisa dipakai untuk alokasi ronde ini, lalu hilang setelah semua battle ronde ini selesai.`, { temp: 5, tempRounds: 1, tempDelay: 0, duration: 'Informasi 4 ronde, +5 chip selama 1 ronde' })]),
    C('lastgambit', 'Penetration', 3, 'Manipulation', [mode('none', 'gambit', 2, (v) => `Setiap petak yang kamu serang: -${v} kekuatan pada seluruh penyerang lain dan pihak defensif di petak itu. Pengurangan ini tidak berlaku terhadap kekuatanmu sendiri.`)]),
    C('reversal', 'Time Manipulation', 3, 'Manipulation', [mode('none', 'reversal', 0, 'Di ronde ini, jika kamu kalah dalam pertarungan (menyerang atau bertahan), chip dasar yang kamu pertaruhkan tidak berkurang. Lawan tetap menang.')]),
    C('surveillance', 'Last Calculation', 3, 'Information', [mode('none', 'surveil', 0, 'Di ronde ini kamu melihat seluruh petak defensif setiap pemain lain beserta jumlah kekuatan defensif di tiap petak. Kamu tidak melihat siapa yang menyerang petak itu maupun jumlah kekuatan serangannya. Kamu mengalokasikan paling akhir.')]),
  ];
  // Arsip nonaktif (tidak ada di CARDS/byId, tidak pernah dibagikan, tidak punya efek di Battle System).
  const ARCHIVED = Object.freeze({
    imperial: 'Imperial Decree (Tier 3): -5 pertahanan satu lokasi lawan. Dihapus sementara.',
    absolute: 'Absolute Territory (Tier 3): satu lokasi tidak kehilangan chip jika kalah dan kebal penalti pertahanan. Dihapus sementara.',
  });
  const byId = Object.fromEntries(CARDS.map((c) => [c.id, c]));
  const get = (id) => byId[id];
  // Kerugian bersih ronde lalu (battle + pencurian, untung-rugi saling mengurangi; chip sementara tidak dihitung). Dicatat satu kali di Round.resolve.
  const lostLast = (s, pid) => (s.history.length ? s.history[s.history.length - 1].lost[pid] || 0 : 0);
  const opponents = (s, pid) => s.players.filter((p) => !p.eliminated && p.id !== pid).map((p) => p.id);
  const modeOf = (card) => card.modes[0];

  // Pembagian ke-di (0,1,2): semua pemain aktif mendapat 1 kartu dari tier yang sama, s.tierOrder[di].
  // Satu jenis kartu hanya untuk satu pemain selama game; pemain tidak boleh punya dua kartu bertier sama.
  function deal(s, di, rng) {
    rng = rng || Math.random;
    const pools = {};
    [1, 2, 3].forEach((t) => (pools[t] = HC.Battle.shuffle(CARDS.filter((c) => c.tier === t && !s.claimed.includes(c.id)), rng)));
    const dealt = {};
    s.players.filter((p) => !p.eliminated).forEach((p) => {
      const tier = s.tierOrder[di];
      if (tier == null || p.cards.some((c) => c.tier === tier)) return;
      if (p.cards.filter((c) => c.status === 'AVAILABLE').length >= s.cfg.inventoryLimit || !pools[tier].length) return;
      const card = pools[tier].pop();
      s.claimed.push(card.id);
      p.cards.push({ id: card.id, status: 'AVAILABLE', tier });
      dealt[p.id] = card.id;
    });
    return dealt;
  }

  // Urutan giliran di Card Phase: urutan pemain biasa.
  const order = (s) => s.players.filter((p) => !p.eliminated).map((p) => p.id);

  // Urutan alokasi: pemakai Last Calculation paling akhir (agar keputusan lawan sudah terkunci) (chip lebih sedikit = lebih akhir, membantu yang tertinggal).
  function allocOrder(s) {
    const ids = order(s), g = ids.filter((id) => s.lastAlloc.includes(id));
    g.sort((a, b) => s.players[b].coins - s.players[a].coins || a - b);
    return ids.filter((id) => !g.includes(id)).concat(g);
  }

  function validateUse(s, pid, cardId, p) {
    p = p || {};
    if (s.phase !== 'card' || !s.cardPhase) return 'Kartu hanya bisa dipakai di Card Phase.';
    const pl = s.players[pid];
    if (!pl || pl.eliminated) return 'Pemain sudah tereliminasi.';
    const card = byId[cardId], inv = pl.cards.find((c) => c.id === cardId);
    if (!card || !inv || inv.status !== 'AVAILABLE') return 'Kartu tidak tersedia.';
    if ((s.cardPhase.used[pid] || 0) >= s.cfg.cardsUsablePerPhase) return 'Batas penggunaan kartu di fase ini sudah tercapai.';
    const md = card.modes[0];
    const opps = opponents(s, pid), okOpp = (id) => opps.includes(id), okLoc = (l) => Number.isInteger(l) && l >= 0 && l < s.cfg.territories;
    switch (md.target) {
      case 'opp': if (!okOpp(p.player)) return 'Pilih lawan.'; break;
      case 'enemyLoc': if (!(okOpp(p.player) && okLoc(p.loc))) return 'Pilih lokasi lawan.'; break;
      case 'enemyLoc2':
        if (!(okOpp(p.player) && okLoc(p.loc))) return 'Pilih lokasi lawan pertama.';
        if (!(okOpp(p.player2) && okLoc(p.loc2))) return 'Pilih lokasi lawan kedua.';
        if (p.player === p.player2 && p.loc === p.loc2) return 'Dua lokasi lawan harus berbeda.';
        break;
      case 'ownLoc': if (!okLoc(p.loc)) return 'Pilih lokasimu.'; break;
      case 'ownLoc2':
        if (!okLoc(p.loc) || !okLoc(p.loc2)) return 'Pilih dua lokasimu.';
        if (p.loc === p.loc2) return 'Dua lokasimu harus berbeda.';
        break;
      case 'opp2':
        if (!okOpp(p.player)) return 'Pilih lawan pertama.';
        if (opps.length > 1 && (!okOpp(p.player2) || p.player2 === p.player)) return 'Pilih dua lawan yang berbeda.';
        break;
      default: break;
    }
    if (md.kind === 'recover' && lostLast(s, pid) < 1) return 'Tidak ada chip yang hilang di ronde lalu.';
    return null;
  }

  function use(s, pid, cardId, p) {
    const error = validateUse(s, pid, cardId, p);
    if (error) return { ok: false, error };
    p = Object.assign({}, p);
    const card = byId[cardId], md = modeOf(card);
    s.players[pid].cards.find((c) => c.id === cardId).status = 'USED';
    s.cardPhase.used[pid] = (s.cardPhase.used[pid] || 0) + 1;
    s.cardPhase.report.push({ playerId: pid, cardId });
    s.effects.push({ playerId: pid, cardId, kind: md.kind, target: md.target, value: md.value, extra: md.extra || 0, all: !!md.all, temp: md.temp || (md.kind === 'temp' ? md.value : 0), tempRounds: md.tempRounds || 0, tempDelay: md.tempDelay || 0, perRound: md.perRound || 0, fadeDelay: md.fadeDelay || 0, decay: md.decay || 0, decayRounds: md.decayRounds || 0, params: p, round: s.round });
    return { ok: true, info: null };
  }

  // Efek kartu -> daftar modifier pertarungan. Satu-satunya tempat efek kartu diterjemahkan, dibaca oleh Battle System.
  // kind: defBonus | defBonusAll | counter | defPenalty | defPenaltyIfAttacking | atkBonus | atkPenalty | protect | reversal | gambit | penetration (dibaca Round.resolve setelah battle, bukan Battle System)
  function toModifiers(e) {
    const p = e.params || {}, mk = (kind, o) => Object.assign({ kind, playerId: e.playerId, cardId: e.cardId, name: byId[e.cardId].name, value: e.value, extra: e.extra || 0 }, o);
    switch (e.kind) {
      case 'defBonus': return (e.target === 'ownLoc2' ? [p.loc, p.loc2] : [p.loc]).map((loc) => mk('defBonus', { loc }));
      case 'defBonusAll': return [mk('defBonusAll')];
      case 'counter': { const md = byId[e.cardId].modes[0]; return [mk('counter', { loc: p.loc, cap: md.cap || 3, coin: md.coin || 0 })]; }
      case 'defPenalty': return [mk('defPenalty', { targetPlayerId: p.player, loc: p.loc })];
      case 'atkBonus': return (e.target === 'enemyLoc2' ? [[p.player, p.loc], [p.player2, p.loc2]] : [[p.player, p.loc]]).map(([t, loc]) => mk('atkBonus', { targetPlayerId: t, loc }));
      case 'sabotageAll': return [mk('defPenalty', { targetPlayerId: p.player, loc: p.loc }), mk('atkPenalty', { targetPlayerId: p.player, loc: p.loc })];
      case 'armorBreak': return [mk('atkBonus', { targetPlayerId: p.player, loc: p.loc }), mk('defPenaltyIfAttacking', { targetPlayerId: p.player, loc: p.loc, value: e.extra })];
      case 'protect': return [mk('protect', { loc: p.loc })];
      case 'reversal': return [mk('reversal')];
      case 'gambit': return [mk('gambit')];
      case 'penetration': return [mk('penetration')];
      default: return [];
    }
  }

  // Insider Information (durasi): aktif di ronde aktivasi + (value - 1) ronde berikutnya = `value` ronde (aktivasi ronde 2, value 2 -> aktif ronde 2 dan 3).
  // s.omniActive[pid] = { from, until } hanya menyimpan jadwal.
  function omniActive(s, pid) {
    const a = s.omniActive && s.omniActive[pid];
    return a && !s.players[pid].eliminated && s.round >= a.from && s.round <= a.until ? { from: a.from, until: a.until, remaining: a.until - s.round } : null;
  }
  const lockedOthers = (s, pid) => HC.State.active(s).filter((p) => p.id !== pid && s.decisions[p.id] && s.decisions[p.id].locked);

  // Insider Information: seluruh kartu milik pemain lain (nama, tier, status AVAILABLE/USED), dibaca langsung dari inventaris tiap render.
  // null jika efek tidak aktif. Tidak ada informasi alokasi/keputusan.
  function omniCards(s, pid) {
    if (!omniActive(s, pid)) return null;
    return s.players.filter((p) => p.id !== pid).map((p) => ({ playerId: p.id, name: p.name, eliminated: p.eliminated, cards: p.cards.map((c) => ({ id: c.id, name: byId[c.id].name, tier: byId[c.id].tier, status: c.status })) }));
  }

  // Last Calculation: pertahanan (hanya chip dasar per petak) setiap pemain lain yang sudah mengunci. Serangan tidak pernah disertakan.
  const intelRows = (s, pid) => (s.intel[pid] === 'defense' ? lockedOthers(s, pid).map((p) => ({ playerId: p.id, defense: s.decisions[p.id].defense.slice() })) : []);
  const intelLines = (s, pid) => intelRows(s, pid).map((r) => s.players[r.playerId].name + ' - bertahan [' + r.defense.join(', ') + '].');

  function describe(s, e) {
    const c = byId[e.cardId], p = e.params || {}, n = (id) => (s.players[id] ? s.players[id].name : '?');
    const head = c.name;
    switch (e.target) {
      case 'opp': return head + ' pada ' + n(p.player);
      case 'opp2': return head + ' pada ' + n(p.player) + (p.player2 != null && s.players.length > 2 ? ' & ' + n(p.player2) : '');
      case 'enemyLoc': return head + ' pada ' + HC.locName(p.loc) + ' milik ' + n(p.player);
      case 'enemyLoc2': return head + ' pada ' + HC.locName(p.loc) + ' milik ' + n(p.player) + ' & ' + HC.locName(p.loc2) + ' milik ' + n(p.player2);
      case 'ownLoc': return head + ' pada ' + HC.locName(p.loc);
      case 'ownLoc2': return head + ' pada ' + HC.locName(p.loc) + ' & ' + HC.locName(p.loc2);
      default: return head;
    }
  }

  HC.Cards = { CARDS, ARCHIVED, get, modeOf, deal, order, allocOrder, validateUse, use, toModifiers, describe, omniActive, omniCards, intelRows, intelLines, lostLast };
})(globalThis.HC);
