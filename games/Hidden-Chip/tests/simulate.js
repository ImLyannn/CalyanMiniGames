// Simulasi balance. Pakai: node tests/simulate.js [--games 5000] [--rounds mixed|12|15|20] [--seed 1]
// Engine lain (untuk A/B): ENGINE_DIR=/path/ke/js node tests/simulate.js ...
const path = require('path');
const dir = process.env.ENGINE_DIR || path.join(__dirname, '..', 'js');
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'gameSetup'].forEach((f) => require(path.join(dir, f + '.js')));
const HC = globalThis.HC;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const GAMES = +arg('games', 5000), ROUNDS = arg('rounds', 'mixed'), SEED = +arg('seed', 1), LABEL = arg('label', path.basename(path.dirname(dir)));
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const STRATS = ['Aggressive', 'Defensive', 'Balanced', 'Random'];
const A = (t, loc, amount) => ({ targetId: t, territory: loc, amount });
const PARAM = { Aggressive: { ds: 0.2, as: 0.65, na: 3 }, Defensive: { ds: 0.75, as: 0.1, na: 1 }, Balanced: { ds: 0.45, as: 0.4, na: 2 } };
const PREF = { Aggressive: { Attack: 3, Manipulation: 3, Economy: 2, Defense: 1, Information: 1, Reaction: 1 }, Defensive: { Defense: 3, Reaction: 2, Manipulation: 2, Economy: 2, Information: 1, Attack: 1 }, Balanced: { Attack: 2, Manipulation: 2, Economy: 2, Defense: 2, Information: 1, Reaction: 2 } };

function shuffled(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const richest = (s, pid) => HC.State.active(s).filter((x) => x.id !== pid).sort((a, b) => b.coins - a.coins || a.id - b.id);

function planAlloc(s, pid, strat, rng, hint) {
  const p = s.players[pid], d = s.decisions[pid], others = HC.State.active(s).filter((x) => x.id !== pid);
  let spare = p.coins - 5; const def = [1, 1, 1, 1, 1], atks = [];
  if (strat === 'Random') {
    for (let i = 0; i < 3 && spare > 0; i++) { const a = Math.ceil(rng() * spare); def[Math.floor(rng() * 5)] += a; spare -= a; }
    for (let i = 0; i < 3 && spare > 0; i++) { const a = Math.ceil(rng() * spare); spare -= a; atks.push(A(others[Math.floor(rng() * others.length)].id, Math.floor(rng() * 5), a)); }
  } else if ((s.lastAlloc || s.gambit || []).includes(pid)) {   // pemakai alokasi-terakhir (Last Calculation; engine lama juga Penetration): baca alokasi lawan yang terkunci
    const intel = HC.Cards.intelRows ? HC.Cards.intelRows(s, pid) : HC.Cards.liveIntel(s, pid), need = Array(5).fill(0), open = [];
    intel.forEach((r) => {
      const by = {}; (r.attacks || []).forEach((a) => { if (a.targetId === pid) by[a.territory] = (by[a.territory] || 0) + a.amount; });
      Object.entries(by).forEach(([t, v]) => (need[t] = Math.max(need[t], v)));
      if (r.defense) r.defense.forEach((dv, t) => open.push({ id: r.playerId, t, d: dv }));
    });
    let budget = spare, defBudget = Math.floor(budget * 0.5);
    [0, 1, 2, 3, 4].sort((a, b) => need[b] - need[a]).forEach((t) => { const add = Math.min(Math.max(0, need[t] - 1), defBudget); if (need[t] > 1 && add > 0) { def[t] += add; defBudget -= add; budget -= add; } });
    open.sort((a, b) => b.d - a.d).forEach((o) => { if (atks.length < 3 && o.d + 1 <= budget) { atks.push(A(o.id, o.t, o.d + 1)); budget -= o.d + 1; } });
    def[0] += Math.max(0, Math.min(budget, 0));
  } else {
    const P = PARAM[strat], dS = Math.floor(spare * P.ds), aS = Math.floor(spare * P.as);
    const w = Array.from({ length: 5 }, () => 0.5 + rng()); if (hint && hint.ownLoc != null) w[hint.ownLoc] += 1.5;
    const ws = w.reduce((a, b) => a + b, 0); let left = dS;
    w.forEach((x, t) => { const a = Math.floor((dS * x) / ws); def[t] += a; left -= a; }); def[w.indexOf(Math.max(...w))] += left;
    const per = Math.max(1, Math.floor(aS / P.na));
    let rem = aS;
    for (let i = 0; i < P.na && rem > 0; i++) {
      const tgt = (strat === 'Aggressive' && rng() < 0.6) || (strat === 'Balanced' && rng() < 0.4) ? richest(s, pid)[0] : others[Math.floor(rng() * others.length)];
      const loc = i === 0 && hint && hint.enemy && hint.enemy.player === tgt.id ? hint.enemy.loc : Math.floor(rng() * 5);
      const amt = i === P.na - 1 ? rem : Math.min(per, rem); rem -= amt; atks.push(A(tgt.id, loc, amt));
    }
  }
  d.defense = def; d.attacks = atks.filter((a) => a.amount > 0);
  if (!HC.State.check(s, pid).valid) { d.defense = [1, 1, 1, 1, 1]; d.attacks = []; }
}
function cardAI(s, rng, st) {
  s.cardPhase.order.forEach((pid) => {
    const strat = st.strat[pid];
    if (rng() > (strat === 'Random' ? 0.4 : 0.9)) return;
    let avail = s.players[pid].cards.filter((c) => c.status === 'AVAILABLE').map((c) => HC.Cards.get(c.id));
    avail = strat === 'Random' ? shuffled(avail, rng) : avail.sort((a, b) => PREF[strat][b.category.split(' ')[0]] - PREF[strat][a.category.split(' ')[0]] || rng() - 0.5);
    const opps = richest(s, pid).map((x) => x.id), pick = strat === 'Random' ? shuffled(opps, rng) : opps;
    for (const c of avail) {
      const mode = 1;   // satu efek per kartu
      const params = { mode, player: pick[0], player2: pick[1] != null ? pick[1] : pick[0], loc: Math.floor(rng() * 5) }; params.loc2 = (params.loc + 1 + Math.floor(rng() * 4)) % 5;
      const tg = c.modes ? c.modes[mode - 1].target : c.target;
      const r = HC.Cards.use(s, pid, c.id, params);
      if (r.ok) { st.used[pid].push(c.id); st.hint[pid] = { ownLoc: tg === 'ownLoc' || tg === 'ownLoc2' ? params.loc : null, enemy: tg === 'enemyLoc' || tg === 'enemyLoc2' ? { player: params.player, loc: params.loc } : null }; break; }
    }
  });
}

function playGame(k, R, rng, M) {
  const strat = Array.from({ length: k }, () => STRATS[Math.floor(rng() * 4)]);
  const s = HC.Setup.start(Array(k).fill('p'), { maxRounds: R }, rng);
  const st = { strat, used: strat.map(() => []), hint: {} }, dealt = strat.map(() => new Set()), mid = Math.floor(R / 2); let midCoins = null, g = 0;
  while (s.phase !== 'over' && g++ < 2000) {
    if (s.phase === 'card') { cardAI(s, rng, st); HC.Round.finishCardPhase(s, rng); }
    else if (s.phase === 'allocation') {
      s.players.forEach((p) => p.cards.forEach((c) => dealt[p.id].add(c.id)));
      const order = s.allocOrder && s.allocOrder.length ? s.allocOrder : HC.State.active(s).map((p) => p.id);
      order.forEach((id) => { planAlloc(s, id, strat[id], rng, st.hint[id]); HC.State.lock(s, id); });
      st.hint = {};
      HC.Round.resolve(s, rng);
      s.result.battles.forEach((b) => { M.battles++; const bw = Math.max(...b.participants.map((x) => x.base)), bwin = b.participants.filter((x) => x.base === bw).map((x) => x.playerId).sort().join(), aw = b.winners.slice().sort().join(); if (bwin !== aw) M.flipped++; if (b.guaranteed) { M.protB++; if (b.protectionDecisive) M.protDec++; } if (b.shielded > 0) { M.shB++; M.shCoins += b.shielded; } const dp = b.participants[0]; if (dp.penalty > 0) M.defPen++; if (b.voided) M.voided++; else if (b.prize === 0) M.zero++; else { M.prizeSum += b.prize; M.prizeN++; const k2 = b.prize <= 3 ? '1-3' : b.prize <= 7 ? '4-7' : b.prize <= 15 ? '8-15' : '16+'; M.prizeHist[k2] = (M.prizeHist[k2] || 0) + 1; } });
      HC.State.active(s).forEach((p) => { M.atkSum += s.result.snap[p.id].attacks.reduce((a, x) => a + x.amount, 0); M.atkN++; });
      s.roundCards.forEach((rc) => { const m = M.card[rc.cardId] || (M.card[rc.cardId] = { used: 0, applied: 0, gainOk: 0 }); m.used++; if (!/Tidak terpakai/.test(rc.note || '')) m.applied++; if ((rc.gained || (rc.temp && rc.temp.amount) || rc.stolen) > 0 || /^\+[1-9]/.test(rc.note || '')) m.gainOk++; });
      // --- metrik revamp: pencurian Tax Collector, eliminasi per sebab, strategi alokasi pemakai Last Calculation
      s.roundCards.forEach((rc) => { if (rc.cardId === 'tax' && rc.stolenBy) { const cnt = Object.values(rc.stolenBy).sort((a, b) => b - a); while (cnt.length < k - 1) cnt.push(0); const key = k + ' pemain: ' + cnt.join('-') + (rc.gained < rc.attempts ? ' (kurang dari ' + rc.attempts + ')' : ''); M.taxPat[key] = (M.taxPat[key] || 0) + 1; M.taxUses++; M.taxStolen += rc.gained; } });
      (s.result.eliminated || []).forEach((pid) => {
        M.elimTotal++;
        const rp = s.ledger.find((e) => e.round === s.round && e.type === 'fade' && e.playerId === pid && e.after <= 5);
        if (rp) { M.elimBy[rp.reason.replace(/ \(.*$/, '') + ' (hilang)'] = (M.elimBy[rp.reason.replace(/ \(.*$/, '') + ' (hilang)'] || 0) + 1; M.elimTemp++; }
        s.ledger.filter((e) => e.round === s.round && e.type === 'transfer' && e.fromId === pid).forEach((e) => { M.elimBy[e.reason + ' (pencurian di ronde yang sama)'] = (M.elimBy[e.reason + ' (pencurian di ronde yang sama)'] || 0) + 1; });
      });
      HC.State.active(s).forEach((p) => { const sn = s.result.snap[p.id]; if (!sn) return; const isTS = (s.surveil || []).includes(p.id), g = isTS ? M.ts.u : M.ts.o; g.n++; g.def += HC.Allocation.sum(sn.defense); g.atk += sn.attacks.reduce((a, x) => a + x.amount, 0); g.coins += p.coins; });
      if (s.result.fadeList) s.result.fadeList.forEach((e) => { M.tempDue++; });
      if (s.round === mid) midCoins = s.players.map((p) => p.coins);
      s.phase = 'summary'; HC.Round.next(s, rng);
    }
  }
  const nameToId = Object.fromEntries(HC.Cards.CARDS.map((c) => [c.name, c.id]));
  s.ledger.forEach((e) => {
    const id = nameToId[String(e.reason).replace(/ \(.*$/, '')]; if (!id) return;
    const g = M.econ[id] || (M.econ[id] = { gain: 0, inflicted: 0, faded: 0, unfaded: 0, tempIn: 0 });
    if (e.type === 'grant') g.gain += e.amount; else if (e.type === 'temp') { g.gain += e.amount; g.tempIn += e.amount; }
    else if (e.type === 'transfer') { g.gain += e.amount; g.inflicted += e.amount; } else if (e.type === 'fade') { g.faded += e.amount; g.unfaded += e.unfaded || 0; }
  });
  (s.temps || []).forEach((l) => { const L2 = M.temps[l.cardId] || (M.temps[l.cardId] = { n: 0, faded: 0, partial: 0, writtenOff: 0, cancelled: 0 }); L2.n++; if (l.status === 'faded') L2.faded++; else if (l.status === 'cut') { if (l.removed > 0) L2.partial++; else L2.writtenOff++; } else if (l.status === 'cancelled') L2.cancelled++; });
  const w = HC.State.winners(s), tie = w.length > 1;
  s.players.forEach((p) => { if (st.used[p.id].length) { M.userCoins += p.coins; M.userN++; } else { M.nonCoins += p.coins; M.nonN++; } });
  s.players.forEach((p) => {
    const share = w.some((x) => x.id === p.id) ? 1 / w.length : 0, S = M.strat[strat[p.id]];
    S.n++; S.win += share; S.coins += p.coins; S.elim += p.eliminated ? 1 : 0; M.seat[k + ':' + p.id] = M.seat[k + ':' + p.id] || { n: 0, win: 0 }; M.seat[k + ':' + p.id].n++; M.seat[k + ':' + p.id].win += share; M.expect += 1 / k; M.expectByStrat[strat[p.id]] += 1 / k;
    dealt[p.id].forEach((cid) => { const c = M.cardHold[cid] || (M.cardHold[cid] = { n: 0, win: 0, exp: 0, usedN: 0, usedWin: 0, usedExp: 0 }); c.n++; c.win += share; c.exp += 1 / k; if (st.used[p.id].includes(cid)) { c.usedN++; c.usedWin += share; c.usedExp += 1 / k; } });
  });
  M.games++; M.rounds += s.round; M.early += s.round < R ? 1 : 0; M.tie += tie ? 1 : 0; M.anyElim += s.players.some((p) => p.eliminated) ? 1 : 0; M.elimPlayers += s.players.filter((p) => p.eliminated).length; M.players += k; M.created += s.created;
  if (!tie && midCoins) { M.uniq++; const lead = Math.max(...midCoins), leaders = midCoins.map((c, i) => (c === lead ? i : -1)).filter((i) => i >= 0); if (leaders.includes(w[0].id)) M.leadWins++; else M.comeback++; }
  HC.Economy.check(s);
}
const mkM = () => ({ econ: {}, temps: {}, taxPat: {}, taxUses: 0, taxStolen: 0, elimBy: {}, elimTotal: 0, elimTemp: 0, tempDue: 0, ts: { u: { n: 0, def: 0, atk: 0, coins: 0 }, o: { n: 0, def: 0, atk: 0, coins: 0 } }, flipped: 0, protB: 0, protDec: 0, shB: 0, shCoins: 0, defPen: 0, atkSum: 0, atkN: 0, userCoins: 0, userN: 0, nonCoins: 0, nonN: 0, games: 0, rounds: 0, early: 0, tie: 0, anyElim: 0, elimPlayers: 0, players: 0, created: 0, expect: 0, expectByStrat: { Aggressive: 0, Defensive: 0, Balanced: 0, Random: 0 }, uniq: 0, leadWins: 0, comeback: 0, battles: 0, voided: 0, zero: 0, prizeSum: 0, prizeN: 0, prizeHist: {}, seat: {}, card: {}, cardHold: {}, strat: Object.fromEntries(STRATS.map((x) => [x, { n: 0, win: 0, coins: 0, elim: 0 }])) });
const pc = (x) => (100 * x).toFixed(1) + '%', f1 = (x) => x.toFixed(2);
function report(title, M, k) {
  const o = [`### ${title}`, `Pertandingan: ${M.games} | rata-rata ronde: ${f1(M.rounds / M.games)} | selesai sebelum ronde akhir: ${pc(M.early / M.games)} | ada eliminasi: ${pc(M.anyElim / M.games)} | pemain tereliminasi: ${pc(M.elimPlayers / M.players)} | hasil seri: ${pc(M.tie / M.games)} | chip tercipta/game: ${f1(M.created / M.games)}`, ''];
  o.push('| Strategi | Muncul | Win rate | Win rate netral | Rata-rata chip akhir | Tereliminasi |', '|---|---|---|---|---|---|');
  STRATS.forEach((x) => { const S = M.strat[x]; o.push(`| ${x} | ${S.n} | ${pc(S.win / S.n)} | ${pc(M.expectByStrat[x] / S.n)} | ${f1(S.coins / S.n)} | ${pc(S.elim / S.n)} |`); });
  const seats = Object.entries(M.seat).filter(([key]) => !k || key.startsWith(k + ':'));
  o.push('', 'Win rate per posisi: ' + seats.map(([key, v]) => `P${+key.split(':')[1] + 1} ${pc(v.win / v.n)}`).join(' | '));
  o.push(`Comeback (pemenang bukan pemimpin di tengah game): ${pc(M.comeback / M.uniq)} | pemimpin tengah game menang: ${pc(M.leadWins / M.uniq)}`);
  o.push(`Pertarungan dibalik oleh kartu (pemenang berbeda dari 'chip dasar tertinggi'): ${pc(M.flipped / M.battles)} | pertahanan dengan penalti: ${pc(M.defPen / M.battles)} | Absolute Defense: ${M.protB} pertarungan, menentukan hasil ${M.protB ? pc(M.protDec / M.protB) : '-'} | Time Manipulation menyelamatkan chip di ${pc(M.shB / M.battles)} pertarungan (rata-rata ${f1(M.shCoins / Math.max(1, M.shB))} chip) | chip serangan per pemain-ronde: ${f1(M.atkSum / M.atkN)} | chip akhir pemakai kartu ${f1(M.userCoins / Math.max(1, M.userN))} (rata-rata semua pemain ${f1((M.userCoins + M.nonCoins) / Math.max(1, M.userN + M.nonN))})`);
  o.push(`Pertarungan: ${f1(M.battles / M.games)}/game | tanpa transfer (seri): ${pc(M.zero / M.battles)} | dibatalkan (engine lama): ${pc(M.voided / M.battles)} | hadiah rata-rata (jika ada): ${f1(M.prizeSum / Math.max(1, M.prizeN))} | distribusi hadiah: ${Object.entries(M.prizeHist).map(([a, b]) => a + ': ' + pc(b / M.prizeN)).join(', ')}`);
  return o.join('\n');
}
function cardTable(M) {
  const rows = HC.Cards.CARDS.map((c) => { const h = M.cardHold[c.id] || { n: 0, win: 0, exp: 0, usedN: 0, usedWin: 0, usedExp: 0 }, u = M.card[c.id] || { used: 0, applied: 0 };
    return `| ${c.name} | T${c.tier} | ${h.n} | ${pc(h.n ? h.win / h.exp - 1 + 0 : 0).replace('%', '')}% | ${u.used} | ${u.used ? pc(u.applied / u.used) : '-'} | ${h.usedN ? ((h.usedWin / h.usedExp - 1) * 100).toFixed(1) + '%' : '-'} |`; });
  return ['| Kartu | Tier | Pemegang | Win vs netral (pemegang) | Dipakai | Efek terpakai | Win vs netral (pemakai) |', '|---|---|---|---|---|---|---|'].concat(rows).join('\n');
}
function extra(M) {
  const o = ['#### Ekonomi per kartu (dari ledger, gabungan)', '', '| Kartu | Dipakai | Efek ekonomi berhasil | Rata-rata chip diterima/pakai | Rata-rata chip dicuri dari lawan/pakai | Rata-rata chip sementara dikurangi/pakai | Chip chip sementara dihapus (tak terkurangi) |', '|---|---|---|---|---|---|---|'];
  ['stipend', 'boom', 'penetration', 'recovery', 'tax', 'omniscience'].forEach((id) => { const c = HC.Cards.get(id), u = (M.card[id] || { used: 0 }).used, g = M.econ[id] || { gain: 0, inflicted: 0, faded: 0, unfaded: 0 };
    o.push(`| ${c.name} | ${u} | ${u ? pc((M.card[id].gainOk || 0) / u) : '-'} | ${u ? f1(g.gain / u) : '-'} | ${u ? f1(g.inflicted / u) : '-'} | ${u ? f1(g.faded / u) : '-'} | ${g.unfaded} |`); });
  o.push('', '#### Tax Collector: distribusi hasil pengundian', '');
  const pats = Object.entries(M.taxPat).sort((a, b) => b[1] - a[1]);
  o.push(pats.length ? '| Pola (chip dicuri per lawan) | Kejadian | Persentase |\n|---|---|---|\n' + pats.map(([k2, v]) => `| ${k2} | ${v} | ${pc(v / M.taxUses)} |`).join('\n') : '(Mekanik lama: tidak ada pengundian.)');
  o.push('', `Total pemakaian Tax Collector: ${M.taxUses} | rata-rata chip tercuri per pemakaian: ${M.taxUses ? f1(M.taxStolen / M.taxUses) : '-'}`);
  o.push('', '#### Chip sementara', '');
  const ln = Object.entries(M.temps);
  o.push(ln.length ? '| Kartu | Chip sementara | Habis penuh | Habis sebagian (sisa dihapus) | Dihapus (pemain sudah di batas) | Dibatalkan sebelum cair |\n|---|---|---|---|---|---|\n' + ln.map(([id, v]) => `| ${HC.Cards.get(id).name} | ${v.n} | ${v.n ? pc(v.faded / v.n) : '-'} | ${v.partial} | ${v.writtenOff} | ${v.cancelled} |`).join('\n') : '(Engine lama: tidak ada chip sementara.)');
  o.push('', `Pemain tereliminasi total: ${M.elimTotal} | di antaranya langsung akibat berkurangnya chip sementara: ${M.elimTemp} (${M.elimTotal ? pc(M.elimTemp / M.elimTotal) : '-'})`);
  const eb = Object.entries(M.elimBy).sort((a, b) => b[1] - a[1]); o.push('', 'Eliminasi per sebab kartu: ' + (eb.length ? eb.map(([k2, v]) => `${k2}: ${v}`).join(' | ') : '-'));
  const u = M.ts.u, q = M.ts.o;
  o.push('', '#### Last Calculation: alokasi pemakai vs pemain lain (per pemain-ronde, hanya ronde pemakaian)', '', `| Kelompok | Pemain-ronde | Rata-rata chip bertahan | Rata-rata chip menyerang | Rata-rata chip saat alokasi |\n|---|---|---|---|---|\n| Pemakai Last Calculation | ${u.n} | ${u.n ? f1(u.def / u.n) : '-'} | ${u.n ? f1(u.atk / u.n) : '-'} | ${u.n ? f1(u.coins / u.n) : '-'} |\n| Pemain lain | ${q.n} | ${f1(q.def / q.n)} | ${f1(q.atk / q.n)} | ${f1(q.coins / q.n)} |`);
  return o.join('\n');
}
const out = [];
const all = mkM();
[2, 3, 4].forEach((k, ki) => {
  const M = mkM(), rng = mulberry32(SEED * 1000 + k);
  for (let i = 0; i < GAMES; i++) { const R = ROUNDS === 'mixed' ? [12, 15, 20][i % 3] : +ROUNDS; playGame(k, R, rng, M); }
  out.push(report(`${LABEL}: ${k} pemain`, M, k));
  // gabungkan
  ['flipped', 'protB', 'protDec', 'shB', 'shCoins', 'defPen', 'atkSum', 'atkN', 'userCoins', 'userN', 'nonCoins', 'nonN', 'games', 'rounds', 'early', 'tie', 'anyElim', 'elimPlayers', 'players', 'created', 'expect', 'uniq', 'leadWins', 'comeback', 'battles', 'voided', 'zero', 'prizeSum', 'prizeN'].forEach((x) => (all[x] += M[x]));
  STRATS.forEach((x) => { ['n', 'win', 'coins', 'elim'].forEach((y) => (all.strat[x][y] += M.strat[x][y])); all.expectByStrat[x] += M.expectByStrat[x]; });
  Object.entries(M.prizeHist).forEach(([a, b]) => (all.prizeHist[a] = (all.prizeHist[a] || 0) + b));
  Object.entries(M.seat).forEach(([a, b]) => (all.seat[a] = b));
  Object.entries(M.card).forEach(([a, b]) => { const c = all.card[a] || (all.card[a] = { used: 0, applied: 0, gainOk: 0 }); c.used += b.used; c.applied += b.applied; c.gainOk += b.gainOk || 0; });
  ['taxUses', 'taxStolen', 'elimTotal', 'elimTemp', 'tempDue'].forEach((x) => (all[x] += M[x]));
  Object.entries(M.taxPat).forEach(([a, b]) => (all.taxPat[a] = (all.taxPat[a] || 0) + b));
  Object.entries(M.elimBy).forEach(([a, b]) => (all.elimBy[a] = (all.elimBy[a] || 0) + b));
  Object.entries(M.econ).forEach(([a, b]) => { const c = all.econ[a] || (all.econ[a] = { gain: 0, inflicted: 0, faded: 0, unfaded: 0, tempIn: 0 }); Object.keys(c).forEach((y) => (c[y] += b[y])); });
  Object.entries(M.temps).forEach(([a, b]) => { const c = all.temps[a] || (all.temps[a] = { n: 0, faded: 0, partial: 0, writtenOff: 0, cancelled: 0 }); Object.keys(c).forEach((y) => (c[y] += b[y])); });
  ['u', 'o'].forEach((g) => Object.keys(all.ts[g]).forEach((y) => (all.ts[g][y] += M.ts[g][y])));
  Object.entries(M.cardHold).forEach(([a, b]) => { const c = all.cardHold[a] || (all.cardHold[a] = { n: 0, win: 0, exp: 0, usedN: 0, usedWin: 0, usedExp: 0 }); Object.keys(c).forEach((y) => (c[y] += b[y])); });
});
out.push(report(`${LABEL}: GABUNGAN 2+3+4 pemain`, all, 0));
out.push('#### Kartu (gabungan)\n' + cardTable(all));
out.push(extra(all));
console.log(out.join('\n\n'));
