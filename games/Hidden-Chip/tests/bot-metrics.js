// Metrik perilaku & hasil bot (bot lawan bot, tanpa info tersembunyi). Jalankan: node tests/bot-metrics.js [--games 300] [--seed 1] [--json out.json]
const path = require('path'), fs = require('fs');
const dir = path.join(__dirname, '..', 'js');
require(path.join(dir, 'config.js'));
['allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'npcMemory', 'npc', 'gameSetup'].forEach((f) => require(path.join(dir, f + '.js')));
const HC = globalThis.HC;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const GAMES = +arg('games', 300), SEED = +arg('seed', 1), JSON_OUT = arg('json', null);
const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pc = (x) => (100 * x).toFixed(1) + '%', f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const sum = (a) => a.reduce((x, y) => x + y, 0);

// seatsFn(i) -> array level per kursi (dirotasi tiap game agar tidak bias kursi)
function run(label, seatsFn, mode) {
  const rng = mulberry32(SEED * 7919 + label.length * 31);
  const agg = {}; let games = 0, ties = 0, rounds = 0, bad = 0;
  const get = (k) => agg[k] || (agg[k] = { n: 0, win: 0, exp: 0, coins: 0, elimGames: 0, elimRoundSum: 0, rds: 0, atkShareSum: 0, zeroAtk: 0, minDef: 0, atkN: 0, atkWin: 0, defN: 0, defWin: 0, repDef: 0, repDefN: 0, sigs: new Set(), predN: 0, predErr: 0, predHit: 0, comebackN: 0, comeback: 0, trail: 0, trailWon: 0 });
  for (let g = 0; g < GAMES; g++) {
    const seats = seatsFn(g), k = seats.length, R = [12, 15, 20][g % 3];
    const s = HC.Setup.start(seats.map((_, j) => 'p' + j), { maxRounds: R, mode }, rng);
    HC.NPC.attach(s, seats, rng);
    const prevDef = {}, trailing = {}, elimRound = {};
    try {
      let guard = 0;
      while (s.phase !== 'over' && guard++ < 400) {
        if (s.phase === 'card') { s.cardPhase.order.forEach((id) => HC.NPC.playCards(s, id, rng)); HC.Round.finishCardPhase(s, rng); }
        else if (s.phase === 'allocation') {
          const coinsBefore = s.players.map((p) => p.coins);
          s.allocOrder.forEach((id) => HC.NPC.act(s, id, rng));
          HC.Round.resolve(s, rng); HC.NPC.observe(s);
          const r = s.result, floor = s.cfg.territories * s.cfg.minDefense;
          Object.keys(r.snap).forEach((id) => {
            const a = get(seats[id]), sn = r.snap[id], spare = Math.max(1, coinsBefore[id] - floor), atk = sum(sn.attacks.map((x) => x.amount));
            a.rds++; a.atkShareSum += Math.min(1, atk / spare); if (!atk) a.zeroAtk++;
            if (sum(sn.defense) === floor) a.minDef++;
            const sig = sn.defense.join(','); a.sigs.add(sig);
            if (prevDef[id] != null) { a.repDefN++; if (prevDef[id] === sig) a.repDef++; } prevDef[id] = sig;
          });
          r.battles.forEach((b) => b.participants.forEach((x) => { const a = get(seats[x.playerId]); if (x.role === 'defense') { a.defN++; if (x.won) a.defWin++; } else { a.atkN++; if (x.won) a.atkWin++; } }));
          (r.eliminated || []).forEach((id) => { if (elimRound[id] == null) elimRound[id] = s.round; });
          // pemain yang tertinggal (chip < rata-rata) di tengah game, untuk comeback rate
          if (s.round === Math.floor(R / 2)) { const live = HC.State.active(s), avg = sum(live.map((p) => p.coins)) / live.length; live.forEach((p) => { if (p.coins < avg * 0.8) trailing[p.id] = true; }); }
          s.phase = 'summary'; HC.Round.next(s, rng);
        } else { s.phase = 'summary'; HC.Round.next(s, rng); }
      }
      HC.Economy.check(s);
    } catch (e) { bad++; if (bad < 3) console.log('ERROR', e.message); continue; }
    const w = HC.State.winners(s); games++; rounds += s.round; if (w.length > 1) ties++;
    s.players.forEach((p) => {
      const a = get(seats[p.id]), share = w.some((x) => x.id === p.id) ? 1 / w.length : 0;
      a.n++; a.win += share; a.exp += 1 / k; a.coins += p.coins;
      if (p.eliminated) { a.elimGames++; a.elimRoundSum += elimRound[p.id] || s.round; }
      if (trailing[p.id]) { a.trail++; a.trailWon += share; }
      if (s.npc && s.npc[p.id] && s.npc[p.id].mem && s.npc[p.id].mem.eval) { const ev = s.npc[p.id].mem.eval; a.predN += ev.total; a.predHit += ev.hits; a.predErr += ev.avgErr * ev.total; }
    });
  }
  const rows = {};
  Object.keys(agg).forEach((lv) => { const a = agg[lv]; rows[lv] = { win: a.win / a.n, neutral: a.exp / a.n, chips: a.coins / a.n, atkShare: a.atkShareSum / a.rds, zeroAtk: a.zeroAtk / a.rds, minDef: a.minDef / a.rds, atkWR: a.atkN ? a.atkWin / a.atkN : null, defWR: a.defN ? a.defWin / a.defN : null, predAcc: a.predN ? a.predHit / a.predN : null, predErr: a.predN ? a.predErr / a.predN : null, elim: a.elimGames / a.n, elimRound: a.elimGames ? a.elimRoundSum / a.elimGames : null, comeback: a.trail ? a.trailWon / a.trail : null, repDef: a.repDefN ? a.repDef / a.repDefN : null, uniqDef: a.sigs.size }; });
  console.log('\n### ' + label + ' (' + mode + ') | game: ' + games + ' | error: ' + bad + ' | rata-rata ronde: ' + f1(rounds / games) + ' | seri: ' + pc(ties / games));
  console.log('| Level | Win | Netral | Chip akhir | Serang/spare | Ronde tanpa serangan | Def minimum | Atk WR | Def WR | Pred acc | Pred err | Elim | Ronde elim | Comeback | Def berulang | Variasi def |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  Object.keys(rows).forEach((lv) => { const r = rows[lv], o = (x, fn) => (x == null ? '-' : fn(x)); console.log('| ' + lv + ' | ' + pc(r.win) + ' | ' + pc(r.neutral) + ' | ' + f1(r.chips) + ' | ' + pc(r.atkShare) + ' | ' + pc(r.zeroAtk) + ' | ' + pc(r.minDef) + ' | ' + o(r.atkWR, pc) + ' | ' + o(r.defWR, pc) + ' | ' + o(r.predAcc, pc) + ' | ' + o(r.predErr, f2) + ' | ' + pc(r.elim) + ' | ' + o(r.elimRound, f1) + ' | ' + o(r.comeback, pc) + ' | ' + o(r.repDef, pc) + ' | ' + r.uniqDef + ' |'); });
  return { label, mode, games, bad, rows };
}
const rot = (arr) => (i) => arr.map((_, j) => arr[(j + i) % arr.length]);
const res = [];
['card'].forEach((mode) => {
  res.push(run('4 bot Hard', () => ['hard', 'hard', 'hard', 'hard'], mode));
  res.push(run('4 bot Normal', () => ['normal', 'normal', 'normal', 'normal'], mode));
  res.push(run('4 bot Easy', () => ['easy', 'easy', 'easy', 'easy'], mode));
  res.push(run('Campuran 4 pemain: Hard, Normal, Normal, Easy', rot(['hard', 'normal', 'normal', 'easy']), mode));
  res.push(run('2 pemain: Hard vs Normal', rot(['hard', 'normal']), mode));
  res.push(run('3 pemain: Hard, Normal, Easy', rot(['hard', 'normal', 'easy']), mode));
});
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(res, null, 1));
