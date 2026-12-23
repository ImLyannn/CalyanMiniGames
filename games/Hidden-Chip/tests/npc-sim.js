// Simulasi NPC lawan NPC untuk kalibrasi tingkat kesulitan. Pakai: node tests/npc-sim.js [--games 3000] [--seed 1]
const path = require('path');
const dir = path.join(__dirname, '..', 'js');
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'gameSetup', 'npc'].forEach((f) => require(path.join(dir, f + '.js')));
const HC = globalThis.HC;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const GAMES = +arg('games', 3000), SEED = +arg('seed', 1);
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pc = (x) => (100 * x).toFixed(1) + '%';

function run(seatsFn, label, mode) {
  const rng = mulberry32(SEED * 7919 + label.length);
  const stat = {}, seatStat = {}; let games = 0, ties = 0, rounds = 0, bad = 0;
  for (let i = 0; i < GAMES; i++) {
    const seats = seatsFn(i), R = [12, 15, 20][i % 3], k = seats.length;
    const s = HC.Setup.start(seats.map((_, j) => 'p' + j), { maxRounds: R, mode }, rng);
    HC.NPC.attach(s, seats, rng);
    try { HC.NPC.autoplay(s, rng); HC.Economy.check(s); } catch (e) { bad++; if (bad < 3) console.log('ERROR', e.message); continue; }
    const w = HC.State.winners(s); games++; rounds += s.round; if (w.length > 1) ties++;
    s.players.forEach((p) => {
      const key = seats[p.id], share = w.some((x) => x.id === p.id) ? 1 / w.length : 0, st = stat[key] || (stat[key] = { n: 0, win: 0, coins: 0, elim: 0, exp: 0 });
      st.n++; st.win += share; st.coins += p.coins; st.elim += p.eliminated ? 1 : 0; st.exp += 1 / k;
      const sk = k + ':' + p.id, ss = seatStat[sk] || (seatStat[sk] = { n: 0, win: 0 }); ss.n++; ss.win += share;
    });
  }
  console.log('\n### ' + label + ' (' + mode + ') | game: ' + games + ' | error: ' + bad + ' | rata-rata ronde: ' + (rounds / games).toFixed(1) + ' | seri: ' + pc(ties / games));
  console.log('| Level | Muncul | Win rate | Netral | Chip akhir | Tereliminasi |\n|---|---|---|---|---|---|');
  Object.keys(stat).forEach((k) => { const v = stat[k]; console.log('| ' + k + ' | ' + v.n + ' | ' + pc(v.win / v.n) + ' | ' + pc(v.exp / v.n) + ' | ' + (v.coins / v.n).toFixed(1) + ' | ' + pc(v.elim / v.n) + ' |'); });
}
['card', 'normal'].forEach((mode) => {
  run((i) => (i % 2 ? ['hard', 'normal'] : ['normal', 'hard']), '2 pemain: Sulit vs Normal', mode);
  run((i) => (i % 2 ? ['hard', 'easy'] : ['easy', 'hard']), '2 pemain: Sulit vs Mudah', mode);
  run((i) => (i % 2 ? ['normal', 'easy'] : ['easy', 'normal']), '2 pemain: Normal vs Mudah', mode);
  run((i) => { const a = ['hard', 'normal', 'easy']; const r = i % 3; return [a[r], a[(r + 1) % 3], a[(r + 2) % 3]]; }, '3 pemain: Sulit, Normal, Mudah', mode);
  run((i) => { const a = ['hard', 'normal', 'normal', 'easy']; const r = i % 4; return a.map((_, j) => a[(j + r) % 4]); }, '4 pemain: Sulit, 2 Normal, Mudah', mode);
});
