// Validasi komprehensif NPC Hard: 12 arketipe lawan (2/3/4 pemain, Normal & Complex), keragaman multi-NPC, anti-repetisi, & uji ablasi 6 versi.
// Jalankan: node tests/npc-eval.js [--games 250] [--seed 7]
const path = require('path');
const dir = path.join(__dirname, '..', 'js');
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'npcMemory', 'npc', 'gameSetup'].forEach((f) => require(path.join(dir, f + '.js')));
const HC = globalThis.HC;

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const GAMES = +arg('games', 250), SEED = +arg('seed', 7);
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pc = (x) => (100 * x).toFixed(1) + '%';
const f2 = (x) => x.toFixed(2);
const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const A = (t, l, a) => ({ targetId: t, territory: l, amount: a });

function agentMove(s, pid, kind, rng, mem) {
  const pl = s.players[pid], T = s.cfg.territories, floor = T * s.cfg.minDefense, spare = pl.coins - floor;
  const opps = HC.State.active(s).filter((x) => x.id !== pid);
  const def = Array(T).fill(s.cfg.minDefense), atks = [];
  if (spare <= 0 || !opps.length) return { def, atks };
  const leader = opps.slice().sort((a, b) => b.coins - a.coins)[0];
  const crown = s.cfg.quests && s.crown && s.crown.length ? opps.find((o) => s.crown.includes(o.id)) : null;
  const tgt = crown || leader;

  if (kind === 'Aggressive') {
    const atkB = Math.floor(spare * 0.65), defB = spare - atkB;
    for (let i = 0; i < 3 && atkB > 0; i++) {
      const amt = i === 2 ? atkB - atks.reduce((n, x) => n + x.amount, 0) : Math.max(1, Math.floor(atkB / 3));
      if (amt > 0) atks.push(A(tgt.id, (s.round + i) % T, amt));
    }
    def[Math.floor(rng() * T)] += defB;
  } else if (kind === 'Defensive') {
    const atkB = Math.floor(spare * 0.15), defB = spare - atkB;
    if (atkB >= 2) atks.push(A(tgt.id, Math.floor(rng() * T), atkB));
    for (let i = 0; i < defB; i++) def[i % T]++;
  } else if (kind === 'Balanced') {
    const atkB = Math.floor(spare * 0.40), defB = spare - atkB;
    if (atkB >= 2) { const a1 = Math.floor(atkB / 2); atks.push(A(tgt.id, 0, a1), A(tgt.id, 2, atkB - a1)); }
    for (let i = 0; i < defB; i++) def[(i * 2) % T]++;
  } else if (kind === 'ConcentratedDef') {
    const atkB = Math.floor(spare * 0.25), defB = spare - atkB;
    if (atkB >= 2) atks.push(A(tgt.id, Math.floor(rng() * T), atkB));
    def[0] += Math.ceil(defB * 0.65); def[1] += Math.floor(defB * 0.35);
  } else if (kind === 'DistributedDef') {
    const atkB = Math.floor(spare * 0.28), defB = spare - atkB;
    if (atkB >= 2) { atks.push(A(tgt.id, Math.floor(rng() * T), Math.ceil(atkB / 2))); if (atkB - Math.ceil(atkB / 2) > 0) atks.push(A(tgt.id, Math.floor(rng() * T), atkB - Math.ceil(atkB / 2))); }
    for (let i = 0; i < defB; i++) def[i % T]++;
  } else if (kind === 'Baiting') {
    const atkB = Math.floor(spare * 0.38), defB = spare - atkB;
    if (s.round % 2 === 1) { def[0] += Math.ceil(defB * 0.5); def[1] += Math.floor(defB * 0.5); }
    else { def[3] += defB; }
    if (atkB >= 2) atks.push(A(tgt.id, s.round % 2 === 0 ? 1 : 0, atkB));
  } else if (kind === 'Adaptive') {
    const behind = pl.coins < leader.coins;
    const atkB = Math.floor(spare * (behind ? 0.60 : 0.25)), defB = spare - atkB;
    if (atkB >= 2) { const n = behind ? 2 : 1; for (let i = 0; i < n; i++) atks.push(A(tgt.id, (s.round + i) % T, Math.max(1, Math.floor(atkB / n)))); }
    const hot = mem.lastHit != null ? mem.lastHit : (s.round % T);
    def[hot] += Math.ceil(defB * 0.6); def[(hot + 2) % T] += Math.floor(defB * 0.4);
  } else if (kind === 'Random') {
    let left = spare;
    for (let i = 0; i < 3 && left > 0; i++) { const a = Math.ceil(rng() * left); def[Math.floor(rng() * T)] += a; left -= a; }
    for (let i = 0; i < 3 && left > 0; i++) { const a = Math.ceil(rng() * left); left -= a; atks.push(A(opps[Math.floor(rng() * opps.length)].id, Math.floor(rng() * T), a)); }
  } else if (kind === 'MidSwitcher') {
    if (s.round <= 5) { for (let i = 0; i < spare; i++) def[i % T]++; }
    else { const atkB = Math.floor(spare * 0.68), defB = spare - atkB; atks.push(A(tgt.id, 0, Math.ceil(atkB * 0.5)), A(tgt.id, 4, Math.floor(atkB * 0.5))); def[4] += defB; }
  } else if (kind === 'Exploiter') {
    const atkB = Math.floor(spare * 0.50), defB = spare - atkB;
    const tA = (mem.fail0 || 0) >= 2 ? 2 : 0, tB = (mem.fail1 || 0) >= 2 ? 3 : 1;
    if (atkB >= 4) atks.push(A(tgt.id, tA, Math.floor(atkB * 0.55)), A(tgt.id, tB, atkB - Math.floor(atkB * 0.55)));
    else if (atkB >= 1) atks.push(A(tgt.id, tA, atkB));
    def[(s.round + 1) % T] += Math.ceil(defB * 0.7); def[(s.round + 3) % T] += Math.floor(defB * 0.3);
  } else if (kind === 'Repeater') {
    // Sengaja mengulang keputusan persis sama tiap ronde: [5,1,1,1,1] + serang petak 0
    const def0 = Math.min(spare, 4), atk0 = spare - def0;
    def[0] += def0;
    if (atk0 > 0) atks.push(A(tgt.id, 0, atk0));
  } else if (kind === 'CounterSwitcher') {
    // Mengubah target serangan & pertahanan berdasarkan petak NPC terakhir yang terlihat di battle sebelumnya
    const atkB = Math.floor(spare * 0.48), defB = spare - atkB;
    const weakNpcTile = mem.seenWeakNpc != null ? mem.seenWeakNpc : (s.round % T);
    if (atkB >= 2) atks.push(A(tgt.id, weakNpcTile, Math.ceil(atkB * 0.6)), A(tgt.id, (weakNpcTile + 2) % T, Math.floor(atkB * 0.4)));
    const safeLoc = mem.lastHit != null ? (mem.lastHit + 1) % T : 2;
    def[safeLoc] += Math.ceil(defB * 0.55); def[(safeLoc + 2) % T] += Math.floor(defB * 0.45);
  }
  return { def, atks: atks.filter((a) => a.amount > 0) };
}

function agentCards(s, pid, rng) {
  const pl = s.players[pid], avail = pl.cards.filter((c) => c.status === 'AVAILABLE').map((c) => HC.Cards.get(c.id));
  if (!avail.length || rng() > 0.85) return;
  const opps = HC.State.active(s).filter((x) => x.id !== pid), T = s.cfg.territories;
  for (const c of avail) {
    const p = { player: opps[0].id, player2: (opps[1] || opps[0]).id, loc: Math.floor(rng() * T), loc2: (Math.floor(rng() * T) + 1) % T };
    if (p.player === p.player2 && p.loc === p.loc2) p.loc2 = (p.loc + 1) % T;
    if (HC.Cards.use(s, pid, c.id, p).ok) break;
  }
}

function runScenario(label, k, mode, kind, hardOpts, nGames) {
  const rng = mulberry32(SEED * 997 + label.length * 17 + k * 7 + mode.length);
  const store = {};
  const mockStorage = { getItem: (x) => (x in store ? store[x] : null), setItem: (x, v) => { store[x] = String(v); }, removeItem: (x) => { delete store[x]; } };
  const M = {
    games: 0, hardWin: 0, oppWin: 0, hardCoins: 0, oppCoins: 0,
    atkWins: 0, atkTotal: 0, atkLostCoins: 0, defWins: 0, defTotal: 0,
    highRisk: 0, highRiskWins: 0, highRiskRounds: 0, switches: 0, crowns: 0,
    comebacks: 0, comebackOpps: 0, errSum: 0, accHits: 0, accTot: 0,
    defSameMode: 0, defModeChecks: 0, atkSameTgt: 0, atkTgtChecks: 0, concSingle: 0, roundCnt: 0,
  };

  for (let i = 0; i < nGames; i++) {
    const hardId = i % k;
    const seats = Array.from({ length: k }, (_, idx) => (idx === hardId ? 'hard' : 'human'));
    const names = seats.map((t, idx) => (idx === hardId ? 'Rook (NPC)' : kind + idx));
    const R = [12, 15, 20][i % 3];
    const s = HC.Setup.start(names, { maxRounds: R, mode }, rng);
    const opts = Object.assign({ storage: mockStorage, profileId: 'eval_' + kind }, hardOpts || {});
    HC.NPC.attach(s, seats, rng, opts);
    const agMem = {};
    let prevStyle = null, prevDefMode = null, prevAtkSet = new Set(), midBehind = false, g = 0;

    while (s.phase !== 'over' && g++ < 1500) {
      if (s.phase === 'card') {
        s.cardPhase.order.forEach((id) => {
          if (id === hardId) HC.NPC.playCards(s, id, rng);
          else agentCards(s, id, rng);
        });
        HC.Round.finishCardPhase(s, rng);
      } else if (s.phase === 'allocation') {
        let roundHR = false;
        s.allocOrder.forEach((id) => {
          if (id === hardId) {
            HC.NPC.act(s, id, rng);
            M.roundCnt++;
            const dg = HC.NPC.diagnostics(s, id);
            if (dg.riskTier === 'HIGH') { M.highRisk++; roundHR = true; }
            if (prevStyle && prevStyle !== dg.style) M.switches++;
            prevStyle = dg.style;
            const dm = dg.antiRep.defModes[dg.antiRep.defModes.length - 1];
            if (prevDefMode) { M.defModeChecks++; if (prevDefMode === dm) M.defSameMode++; }
            prevDefMode = dm;
            const dArr = s.decisions[id].defense;
            if (Math.max(...dArr) - 1 >= 0.7 * Math.max(1, HC.Allocation.sum(dArr) - 5)) M.concSingle++;
            const curSet = new Set(s.decisions[id].attacks.map((a) => a.targetId + ':' + a.territory));
            if (prevAtkSet.size && curSet.size) {
              M.atkTgtChecks++;
              if ([...curSet].some((x) => prevAtkSet.has(x))) M.atkSameTgt++;
            }
            prevAtkSet = curSet;
          } else {
            const m = agMem[id] || (agMem[id] = {});
            const mv = agentMove(s, id, kind, rng, m);
            s.decisions[id].defense = mv.def; s.decisions[id].attacks = mv.atks;
            if (!HC.State.check(s, id).valid) { s.decisions[id].defense = Array(s.cfg.territories).fill(s.cfg.minDefense); s.decisions[id].attacks = []; }
            HC.State.lock(s, id);
          }
        });
        if (s.round === Math.floor(R / 2)) {
          const maxO = Math.max(...s.players.filter((p) => p.id !== hardId).map((p) => p.coins));
          if (s.players[hardId].coins < maxO) { midBehind = true; M.comebackOpps++; }
        }
        HC.Round.resolve(s, rng);
        HC.NPC.observe(s);
        let hrWon = false;
        s.result.battles.forEach((b) => {
          const hp = b.participants.find((x) => x.playerId === hardId);
          if (hp && hp.role === 'attack') {
            M.atkTotal++;
            if (hp.won) { M.atkWins++; hrWon = true; } else M.atkLostCoins += hp.lostCoins;
          } else if (hp && hp.role === 'defense') {
            M.defTotal++;
            if (hp.won) M.defWins++;
          }
          if (b.defenderId === hardId) {
            const defP = b.participants.find((x) => x.role === 'defense');
            Object.values(agMem).forEach((m) => { if (defP && defP.base <= 2) m.seenWeakNpc = b.territory; });
          } else if (agMem[b.defenderId]) agMem[b.defenderId].lastHit = b.territory;
          b.participants.forEach((p) => { if (p.role === 'attack' && agMem[p.playerId] && !p.won) { if (b.territory === 0) agMem[p.playerId].fail0 = (agMem[p.playerId].fail0 || 0) + 1; if (b.territory === 1) agMem[p.playerId].fail1 = (agMem[p.playerId].fail1 || 0) + 1; } });
        });
        if (roundHR) { M.highRiskRounds++; if (hrWon) M.highRiskWins++; }
        if (s.result.quests) M.crowns += s.result.quests.awards.filter((a) => a.quest === 'crown' && a.playerId === hardId).length;
        HC.Economy.check(s);
        s.phase = 'summary'; HC.Round.next(s, rng);
      }
    }
    HC.NPC.finishMatch(s);
    const w = HC.State.winners(s);
    const shareH = w.some((x) => x.id === hardId) ? 1 / w.length : 0;
    M.games++; M.hardWin += shareH; M.oppWin += (1 - shareH) / (k - 1);
    M.hardCoins += s.players[hardId].coins;
    M.oppCoins += avg(s.players.filter((p) => p.id !== hardId).map((p) => p.coins));
    if (midBehind && shareH > 0) M.comebacks++;
    const dg = HC.NPC.diagnostics(s, hardId);
    M.accHits += dg.eval.hits; M.accTot += dg.eval.total; M.errSum += dg.eval.avgErr;
  }
  return M;
}

console.log('=== A. UJI 12 ARKETIPE LAWAN (2p / 3p / 4p, Normal & Complex Mode, ' + GAMES + ' game per baris) ===');
console.log('| Skenario | K | Mode | Win Hard | Chip Hard | Atk Win | Def Win | Pred Acc | FailCost | SameDefMode | SameAtkTgt | Conc1Tile | Switch |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
const ARCHS = ['Aggressive', 'Defensive', 'Balanced', 'ConcentratedDef', 'DistributedDef', 'Baiting', 'Adaptive', 'Random', 'MidSwitcher', 'Exploiter', 'Repeater', 'CounterSwitcher'];
ARCHS.forEach((kind) => {
  ['normal', 'complex'].forEach((mode) => {
    const M = runScenario(kind, 2, mode, kind, { persistent: true }, GAMES);
    console.log(`| ${kind} | 2 | ${mode} | ${pc(M.hardWin / M.games)} | ${f2(M.hardCoins / M.games)} | ${pc(M.atkWins / Math.max(1, M.atkTotal))} | ${pc(M.defWins / Math.max(1, M.defTotal))} | ${pc(M.accHits / Math.max(1, M.accTot))} | ${f2(M.atkLostCoins / M.games)} | ${pc(M.defSameMode / Math.max(1, M.defModeChecks))} | ${pc(M.atkSameTgt / Math.max(1, M.atkTgtChecks))} | ${pc(M.concSingle / Math.max(1, M.roundCnt))} | ${f2(M.switches / M.games)} |`);
  });
});
[3, 4].forEach((k) => {
  ['normal', 'complex'].forEach((mode) => {
    const M = runScenario('Mix-' + k + 'p', k, mode, 'Adaptive', { persistent: true }, GAMES);
    console.log(`| Adaptive (${k}p) | ${k} | ${mode} | ${pc(M.hardWin / M.games)} | ${f2(M.hardCoins / M.games)} | ${pc(M.atkWins / Math.max(1, M.atkTotal))} | ${pc(M.defWins / Math.max(1, M.defTotal))} | ${pc(M.accHits / Math.max(1, M.accTot))} | ${f2(M.atkLostCoins / M.games)} | ${pc(M.defSameMode / Math.max(1, M.defModeChecks))} | ${pc(M.atkSameTgt / Math.max(1, M.atkTgtChecks))} | ${pc(M.concSingle / Math.max(1, M.roundCnt))} | ${f2(M.switches / M.games)} |`);
  });
});

console.log('\n=== B. UJI KERAGAMAN MULTI-NPC HARD (1 Human Adaptive vs 3 NPC Hard, ' + GAMES + ' game) ===');
{
  const rng = mulberry32(SEED * 313);
  const diffSigs = [], diffModes = [], personalities = [new Set(), new Set(), new Set()];
  let sharedUsed = 0, totalRounds = 0;
  for (let i = 0; i < GAMES; i++) {
    const s = HC.Setup.start(['Human', 'Rook (NPC)', 'Bishop (NPC)', 'Knight (NPC)'], { maxRounds: 12, mode: i % 2 ? 'complex' : 'normal' }, rng);
    HC.NPC.attach(s, ['human', 'hard', 'hard', 'hard'], rng);
    [1, 2, 3].forEach((id, j) => personalities[j].add(HC.NPC.diagnostics(s, id).personality));
    const agMem = {}; let g = 0;
    while (s.phase !== 'over' && g++ < 300) {
      if (s.phase === 'card') { s.cardPhase.order.forEach((id) => { if (id > 0) HC.NPC.playCards(s, id, rng); else agentCards(s, id, rng); }); HC.Round.finishCardPhase(s, rng); }
      else if (s.phase === 'allocation') {
        s.allocOrder.forEach((id) => {
          if (id > 0) HC.NPC.act(s, id, rng);
          else { const mv = agentMove(s, id, 'Adaptive', rng, agMem); s.decisions[id].defense = mv.def; s.decisions[id].attacks = mv.atks; HC.State.lock(s, id); }
        });
        totalRounds++;
        const activeNpcs = HC.State.active(s).filter((p) => p.id > 0);
        if (activeNpcs.length >= 2) {
          const sigs = activeNpcs.map((p) => s.decisions[p.id].defense.join(','));
          diffSigs.push(new Set(sigs).size / activeNpcs.length);
          const modes = activeNpcs.map((p) => { const dm = HC.NPC.diagnostics(s, p.id).antiRep.defModes; return dm[dm.length - 1]; });
          diffModes.push(new Set(modes).size / activeNpcs.length);
        }
        HC.Round.resolve(s, rng); HC.NPC.observe(s);
        if (s.npcShared && Object.keys(s.npcShared.oppPublic).length > 0) sharedUsed++;
        s.phase = 'summary'; HC.Round.next(s, rng);
      }
    }
  }
  console.log(`Kepribadian Rook: ${[...personalities[0]].join(', ')} | Bishop: ${[...personalities[1]].join(', ')} | Knight: ${[...personalities[2]].join(', ')}`);
  console.log(`Rasio distribusi pertahanan unik per ronde: ${pc(avg(diffSigs))} | Rasio mode pertahanan unik per ronde: ${pc(avg(diffModes))} | Ronde aktif Collective Shared Intel: ${pc(sharedUsed / Math.max(1, totalRounds))}`);
}

console.log('\n=== C. UJI ABLASI 6 VERSI (seed identik, 2p Complex Mode) ===');
const ABLATIONS = [
  ['1. Baseline Minimal', { persistent: false, ablation: { personality: false, exploration: false, analyzer: false, changeDetector: false, psychology: false, adaptiveStrategy: false, highRisk: false, antiExploit: false, antiRepetition: false, failureAdapt: false, collective: false } }],
  ['2. + Personality System', { persistent: false, ablation: { personality: true, exploration: true, analyzer: false, changeDetector: false, psychology: false, adaptiveStrategy: false, highRisk: false, antiExploit: false, antiRepetition: false, failureAdapt: false, collective: false } }],
  ['3. + Anti-Repetition', { persistent: false, ablation: { personality: true, exploration: true, analyzer: false, changeDetector: false, psychology: false, adaptiveStrategy: true, highRisk: true, antiExploit: false, antiRepetition: true, failureAdapt: false, collective: false } }],
  ['4. + Failure-Based Adaptation', { persistent: false, ablation: { personality: true, exploration: true, analyzer: true, changeDetector: true, psychology: true, adaptiveStrategy: true, highRisk: true, antiExploit: true, antiRepetition: true, failureAdapt: true, collective: false } }],
  ['5. + Collective Learning', { persistent: false, ablation: { personality: true, exploration: true, analyzer: true, changeDetector: true, psychology: true, adaptiveStrategy: true, highRisk: true, antiExploit: true, antiRepetition: true, failureAdapt: true, collective: true } }],
  ['6. Full System (+ Persistent)', { persistent: true, ablation: { personality: true, exploration: true, analyzer: true, changeDetector: true, psychology: true, adaptiveStrategy: true, highRisk: true, antiExploit: true, antiRepetition: true, failureAdapt: true, collective: true } }],
];
console.log('| Versi | vs Baiting | vs MidSwitcher | vs CounterSwitcher | vs Adaptive | Rata-rata Win Rate | Rata-rata Chip |');
console.log('|---|---|---|---|---|---|---|');
ABLATIONS.forEach(([name, opts]) => {
  const b = runScenario('ab-bait', 2, 'complex', 'Baiting', opts, GAMES);
  const m = runScenario('ab-mid', 2, 'complex', 'MidSwitcher', opts, GAMES);
  const c = runScenario('ab-cnt', 2, 'complex', 'CounterSwitcher', opts, GAMES);
  const a = runScenario('ab-adp', 2, 'complex', 'Adaptive', opts, GAMES);
  const avgW = (b.hardWin + m.hardWin + c.hardWin + a.hardWin) / (4 * GAMES);
  const avgC = (b.hardCoins + m.hardCoins + c.hardCoins + a.hardCoins) / (4 * GAMES);
  console.log(`| ${name} | ${pc(b.hardWin / b.games)} | ${pc(m.hardWin / m.games)} | ${pc(c.hardWin / c.games)} | ${pc(a.hardWin / a.games)} | ${pc(avgW)} | ${f2(avgC)} |`);
});
