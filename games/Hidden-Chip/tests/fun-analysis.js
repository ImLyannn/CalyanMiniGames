// Analisis "keseruan": node tests/fun-analysis.js [--games 3000] [--seed 3]
// Memakai AI dan helper dari simulate.js (dipotong sebelum playGame) supaya perilaku pemain sama.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'simulate.js'), 'utf8');
const head = src.slice(0, src.indexOf('function playGame'));
const body = new Function('require', '__dirname', 'process', head.replace("const path = require('path');", "const path = require('path');") + `
return { HC, STRATS, planAlloc, cardAI, mulberry32, shuffled };`);
const { HC, STRATS, planAlloc, cardAI, mulberry32 } = body(require, __dirname, process);
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const GAMES = +arg('games', 3000), SEED = +arg('seed', 3);

function play(k, R, rng, stratFn) {
  const strat = Array.from({ length: k }, (_, i) => stratFn ? stratFn(i, rng) : STRATS[Math.floor(rng() * 4)]);
  const s = HC.Setup.start(Array(k).fill('p'), { maxRounds: R }, rng);
  const st = { strat, used: strat.map(() => []), hint: {} };
  const G = { k, R, strat, leaderSeq: [], margins: [], swing: [], battles: 0, contested: 0, close: 0, zero: 0, elimRound: [], roundsPlayed: 0, activeSum: 0, attackers: 0, atkOpps: 0, leaderTargeted: 0, leaderAtk: 0, cardsUsed: 0, cardPhases: 0, maxCoin: [], tops: [] };
  let g = 0, prev = s.players.map((p) => p.coins);
  while (s.phase !== 'over' && g++ < 3000) {
    if (s.phase === 'card') { const before = s.cardPhase.report.length; cardAI(s, rng, st); G.cardPhases++; HC.Round.finishCardPhase(s); G.cardsUsed += s.cardPhase ? s.cardPhase.report.length : 0; }
    else if (s.phase === 'allocation') {
      const actv = HC.State.active(s); G.activeSum += actv.length;
      const lead = actv.slice().sort((a, b) => b.coins - a.coins)[0];
      const order = s.allocOrder && s.allocOrder.length ? s.allocOrder : actv.map((p) => p.id);
      order.forEach((id) => { planAlloc(s, id, strat[id], rng, st.hint[id]); HC.State.lock(s, id); });
      st.hint = {};
      actv.forEach((p) => { G.atkOpps++; if (s.decisions[p.id].attacks.length) G.attackers++; if (p.id !== lead.id) { s.decisions[p.id].attacks.forEach((a) => { G.leaderAtk++; if (a.targetId === lead.id) G.leaderTargeted++; }); } });
      HC.Round.resolve(s, rng);
      s.result.battles.forEach((b) => {
        G.battles++;
        const atk = b.participants.filter((x) => x.role === 'attack');
        if (atk.length >= 2) G.contested++;
        const pw = b.participants.map((x) => x.power).sort((a, b) => b - a);
        if (pw[0] - pw[1] <= 1) G.close++;
        if (b.prize === 0) G.zero++;
      });
      const coins = s.players.map((p) => p.coins);
      G.swing.push(coins.reduce((a, c, i) => a + Math.abs(c - prev[i]), 0) / 2); prev = coins;
      const alive = s.players.filter((p) => !p.eliminated);
      const sorted = alive.slice().sort((a, b) => b.coins - a.coins);
      G.leaderSeq.push(sorted[0].coins === (sorted[1] ? sorted[1].coins : -1) ? -1 : sorted[0].id);
      G.margins.push(sorted.length > 1 ? sorted[0].coins - sorted[1].coins : sorted[0].coins);
      s.players.forEach((p) => { if (p.eliminated && G.elimRound[p.id] == null) G.elimRound[p.id] = s.round; });
      G.roundsPlayed = s.round;
      s.phase = 'summary'; HC.Round.next(s, rng);
    } else { s.phase = 'summary'; HC.Round.next(s, rng); }
  }
  const w = HC.State.winners(s);
  G.winners = w.map((x) => x.id); G.tie = w.length > 1;
  G.final = s.players.map((p) => p.coins); G.elim = s.players.map((p) => p.eliminated);
  G.endedEarly = s.round < R;
  G.rounds = s.round;
  G.eliminatedAll = s.players.filter((p) => p.eliminated).length;
  G.idle = s.players.reduce((a, p) => a + (p.eliminated && G.elimRound[p.id] != null ? Math.max(0, s.round - G.elimRound[p.id]) : 0), 0);
  G.totalSeatRounds = s.players.length * s.round;
  G.bestLeaderRound = null;
  return G;
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const pc = (x) => (100 * x).toFixed(1) + '%', f = (x, d = 2) => x.toFixed(d);
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)] || 0; };

function summarize(Gs) {
  const o = {};
  o.rounds = avg(Gs.map((g) => g.rounds));
  o.early = avg(Gs.map((g) => +g.endedEarly));
  o.tie = avg(Gs.map((g) => +g.tie));
  o.leadChanges = avg(Gs.map((g) => { let c = 0, last = null; g.leaderSeq.forEach((l) => { if (l >= 0) { if (last != null && l !== last) c++; last = l; } }); return c; }));
  o.leadChangesPerRound = o.leadChanges / o.rounds;
  const early3 = (g) => { const i = Math.max(0, Math.floor(g.leaderSeq.length / 3) - 1); return g.leaderSeq[i]; };
  o.leader1_3wins = avg(Gs.filter((g) => !g.tie && early3(g) >= 0).map((g) => +(g.winners[0] === early3(g))));
  const mid = (g) => g.leaderSeq[Math.max(0, Math.floor(g.leaderSeq.length / 2) - 1)];
  o.leaderMidWins = avg(Gs.filter((g) => !g.tie && mid(g) >= 0).map((g) => +(g.winners[0] === mid(g))));
  const finalMargin = (g) => { const alive = g.final.slice().sort((a, b) => b - a); return alive[0] - (alive[1] || 0); };
  o.margin = avg(Gs.map(finalMargin)); o.marginMed = med(Gs.map(finalMargin));
  o.close = avg(Gs.map((g) => +(finalMargin(g) <= 3)));
  o.battlesPerRound = avg(Gs.map((g) => g.battles / g.rounds));
  o.contested = avg(Gs.map((g) => g.contested / Math.max(1, g.battles)));
  o.closeBattle = avg(Gs.map((g) => g.close / Math.max(1, g.battles)));
  o.zeroBattle = avg(Gs.map((g) => g.zero / Math.max(1, g.battles)));
  o.swing = avg(Gs.map((g) => avg(g.swing)));
  o.deadRounds = avg(Gs.map((g) => g.swing.filter((x) => x === 0).length / g.swing.length));
  o.atkRate = Gs.reduce((a, g) => a + g.attackers, 0) / Gs.reduce((a, g) => a + g.atkOpps, 0);
  o.leaderTarget = Gs.reduce((a, g) => a + g.leaderTargeted, 0) / Math.max(1, Gs.reduce((a, g) => a + g.leaderAtk, 0));
  o.idle = Gs.reduce((a, g) => a + g.idle, 0) / Gs.reduce((a, g) => a + g.totalSeatRounds, 0);
  o.elimAny = avg(Gs.map((g) => +(g.eliminatedAll > 0)));
  o.firstElim = avg(Gs.filter((g) => g.elimRound.some((x) => x != null)).map((g) => Math.min(...g.elimRound.filter((x) => x != null))));
  o.lastRoundDecided = avg(Gs.map((g) => { const L = g.leaderSeq; if (L.length < 3 || g.tie) return 0; const w = g.winners[0]; const lastNon = L.slice(0, -1).filter((x) => x >= 0); return lastNon.length && lastNon[lastNon.length - 1] !== w ? 1 : 0; }));
  o.cardsPerGame = avg(Gs.map((g) => g.cardsUsed));
  o.decisiveSurv = avg(Gs.map((g) => +(g.elim.filter((x) => !x).length === 1 && g.k > 2)));
  return o;
}
const rows = [];
function runSet(label, k, R, stratFn, n = GAMES) {
  const rng = mulberry32(SEED * 7919 + k * 31 + R);
  const Gs = []; for (let i = 0; i < n; i++) Gs.push(play(k, R, rng, stratFn));
  const o = summarize(Gs); o.label = label; o.k = k; o.R = R; o.Gs = Gs; rows.push(o); return o;
}
module.exports = { runSet, rows, summarize, play, STRATS, HC, mulberry32, avg, pc, f };

if (require.main === module) {
  const R = {};
  console.log('## A. Perbandingan 2 / 3 / 4 pemain (campuran AI, durasi campuran 12/15/20)');
  const out = [];
  [2, 3, 4].forEach((k) => {
    const Gs = []; const rng = mulberry32(SEED * 101 + k);
    for (let i = 0; i < GAMES; i++) Gs.push(play(k, [12, 15, 20][i % 3], rng));
    out.push([k, summarize(Gs)]); R[k] = { Gs };
  });
  const lines = [
    ['Rata-rata ronde dimainkan', (o) => f(o.rounds, 1)],
    ['Game selesai sebelum ronde akhir', (o) => pc(o.early)],
    ['Ada pemain tereliminasi', (o) => pc(o.elimAny)],
    ['Ronde pertama ada eliminasi (rata2)', (o) => f(o.firstElim, 1)],
    ['Waktu menganggur pemain (tereliminasi) / total', (o) => pc(o.idle)],
    ['Pergantian pemimpin per game', (o) => f(o.leadChanges, 2)],
    ['Pergantian pemimpin per ronde', (o) => f(o.leadChangesPerRound, 3)],
    ['Pemimpin di 1/3 game akhirnya menang', (o) => pc(o.leader1_3wins)],
    ['Pemimpin di tengah game akhirnya menang', (o) => pc(o.leaderMidWins)],
    ['Pemenang berganti di ronde terakhir', (o) => pc(o.lastRoundDecided)],
    ['Selisih akhir juara vs runner-up (median chip)', (o) => f(o.marginMed, 0)],
    ['Game akhir ketat (selisih <= 3 chip)', (o) => pc(o.close)],
    ['Hasil seri', (o) => pc(o.tie)],
    ['Pertarungan per ronde', (o) => f(o.battlesPerRound, 2)],
    ['Pertarungan diperebutkan >= 2 penyerang', (o) => pc(o.contested)],
    ['Pertarungan ketat (selisih kekuatan <= 1)', (o) => pc(o.closeBattle)],
    ['Pertarungan tanpa perpindahan chip', (o) => pc(o.zeroBattle)],
    ['Perpindahan chip per ronde (rata2)', (o) => f(o.swing, 2)],
    ['Ronde tanpa perpindahan chip sama sekali', (o) => pc(o.deadRounds)],
    ['Pemain yang menyerang tiap ronde', (o) => pc(o.atkRate)],
    ['Serangan non-pemimpin yang menarget pemimpin', (o) => pc(o.leaderTarget)],
    ['Kartu dipakai per game', (o) => f(o.cardsPerGame, 1)],
  ];
  console.log('| Metrik | 2 pemain | 3 pemain | 4 pemain |\n|---|---|---|---|');
  lines.forEach(([n, fn]) => console.log(`| ${n} | ${out.map(([, o]) => fn(o)).join(' | ')} |`));

  console.log('\n## B. Per durasi game (12 / 15 / 20 ronde), tiap jumlah pemain');
  console.log('| Pemain | Durasi | Ronde dimainkan | Selesai awal | Pergantian pemimpin | Pemimpin tengah menang | Menganggur | Ronde tanpa chip berpindah |\n|---|---|---|---|---|---|---|---|');
  [2, 3, 4].forEach((k) => [12, 15, 20].forEach((r) => { const o = runSet('d', k, r, null, Math.floor(GAMES * 0.6)); console.log(`| ${k} | ${r} | ${f(o.rounds, 1)} | ${pc(o.early)} | ${f(o.leadChanges, 2)} | ${pc(o.leaderMidWins)} | ${pc(o.idle)} | ${pc(o.deadRounds)} |`); }));

  console.log('\n## C. Situasi khusus (stress test)');
  const sit = [
    ['Semua Defensive', (i) => 'Defensive'],
    ['Semua Aggressive', (i) => 'Aggressive'],
    ['Semua Balanced', (i) => 'Balanced'],
    ['Semua Random', (i) => 'Random'],
    ['1 Aggressive vs sisanya Defensive', (i) => (i === 0 ? 'Aggressive' : 'Defensive')],
    ['1 Defensive vs sisanya Aggressive', (i) => (i === 0 ? 'Defensive' : 'Aggressive')],
    ['1 Aggressive vs sisanya Balanced', (i) => (i === 0 ? 'Aggressive' : 'Balanced')],
  ];
  console.log('| Situasi | Pemain | Ronde dimainkan | Selesai awal | Eliminasi | Seri | Pergantian pemimpin | Ronde tanpa chip berpindah | Win rate P1 |\n|---|---|---|---|---|---|---|---|---|');
  sit.forEach(([name, fn]) => [2, 3, 4].forEach((k) => { const o = runSet(name, k, 15, (i) => fn(i), Math.floor(GAMES * 0.5)); const p1 = avg(o.Gs.map((g) => (g.winners.includes(0) ? 1 / g.winners.length : 0))); console.log(`| ${name} | ${k} | ${f(o.rounds, 1)} | ${pc(o.early)} | ${pc(o.elimAny)} | ${pc(o.tie)} | ${f(o.leadChanges, 2)} | ${pc(o.deadRounds)} | ${pc(p1)} |`); }));
}
