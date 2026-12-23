globalThis.HC = globalThis.HC || {};
// Lawan NPC. Tanpa DOM. NPC bermain lewat API yang sama dengan pemain manusia (HC.State, HC.Cards, HC.Round).
// Aturan fair play: NPC tidak pernah membaca keputusan atau kartu lawan yang belum terkunci/terungkap.
// Satu-satunya "intip" yang boleh adalah efek kartu resmi miliknya (Last Calculation -> intelRows, Insider Information -> omniCards).
// Tingkat Sulit menggunakan Adaptive AI: Strategic Personality, Collective Intelligence (publik),
// Multi-Hypothesis Prediction, Anti-Repetition, Failure-Based Adaptation, Dynamic Risk, dan Persistent Memory.
(function (HC) {
  const LEVELS = Object.freeze({
    easy: Object.freeze({ id: 'easy', name: 'Mudah', short: 'Alokasi acak dan jarang memakai kartu.' }),
    normal: Object.freeze({ id: 'normal', name: 'Normal', short: 'Gaya tetap (agresif, bertahan, atau seimbang) dan rutin memakai kartu.' }),
    hard: Object.freeze({ id: 'hard', name: 'Sulit', short: 'AI adaptif berkepribadian: anti-pola, belajar dari kegagalan & info publik NPC lain, serta memori lintas game.' }),
  });
  const NAMES = Object.freeze([
    'Sam', 'Charlie', 'Taylor', 'Jordan', 'Jamie', 'Morgan', 'Robin', 'Casey',
    'Chloe', 'Emma', 'Grace', 'Lily', 'Maya', 'Olivia', 'Hannah', 'Mia',
    'Sarah', 'Bella', 'Liam', 'Noah', 'Oliver', 'Jack', 'Leo', 'Ethan',
    'Lucas', 'Ryan', 'Mason', 'Dylan',
  ]);
  const USED_NAMES_KEY = 'hc.npc.usedNames.v1';
  let memUsedNames = [];
  function readUsedNames() {
    try {
      const st = globalThis.localStorage;
      if (!st || typeof st.getItem !== 'function') return memUsedNames.slice();
      const raw = st.getItem(USED_NAMES_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((n) => NAMES.includes(n)) : [];
    } catch (e) { return memUsedNames.slice(); }
  }
  function writeUsedNames(arr) {
    const clean = Array.from(new Set((arr || []).filter((n) => NAMES.includes(n))));
    memUsedNames = clean;
    try {
      const st = globalThis.localStorage;
      if (st && typeof st.setItem === 'function') st.setItem(USED_NAMES_KEY, JSON.stringify(clean));
    } catch (e) {}
    return clean;
  }
  function pickBotName(exclude, rng) {
    const r = rng || Math.random;
    const ex = new Set((exclude || []).map((x) => String(x || '').replace(/\s*\((?:NPC|bot)\)$/i, '').trim()));
    const used = new Set(readUsedNames());
    let pool = NAMES.filter((n) => !used.has(n) && !ex.has(n));
    if (!pool.length) {
      pool = NAMES.filter((n) => !ex.has(n));
      if (pool.length) writeUsedNames([]);
      else pool = NAMES.slice();
    }
    return pool[Math.floor(r() * pool.length)];
  }
  function markNamesUsed(names) {
    const next = readUsedNames();
    (names || []).forEach((raw) => {
      const base = String(raw || '').replace(/\s*\((?:NPC|bot)\)$/i, '').trim();
      if (NAMES.includes(base) && !next.includes(base)) next.push(base);
    });
    return writeUsedNames(next);
  }
  function resetUsedNames() { return writeUsedNames([]); }
  const PREF = {
    Aggressive: { Attack: 3, Manipulation: 3, Economy: 2, Defense: 1, Information: 2, Reaction: 1 },
    Defensive: { Defense: 3, Reaction: 2, Manipulation: 2, Economy: 2, Information: 2, Attack: 1 },
    Balanced: { Attack: 2, Manipulation: 2, Economy: 2, Defense: 2, Information: 2, Reaction: 2 },
    Random: {},
  };

  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const A = (targetId, territory, amount) => ({ targetId, territory, amount });
  const catOf = (c) => c.category.split(' ')[0];
  function shuffled(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const rich = (s, pid, prof) => HC.State.active(s).filter((x) => x.id !== pid)
    .sort((a, b) => (b.coins + 2.5 * ((prof && prof.mem.by[b.id]) || 0)) - (a.coins + 2.5 * ((prof && prof.mem.by[a.id]) || 0)) || a.id - b.id);

  function spread(total, w) {
    if (total <= 0) return w.map(() => 0);
    const sw = w.reduce((a, b) => a + b, 0);
    if (sw <= 0) return w.map((_, i) => (i === 0 ? total : 0));
    const out = w.map((x) => Math.floor((total * x) / sw));
    out[w.indexOf(Math.max(...w))] += total - out.reduce((a, b) => a + b, 0);
    return out;
  }

  // Pilih salah satu kandidat teratas yang skornya berdekatan (controlled randomization via rng)
  function pickTopControlled(items, scoreKey, band, rng) {
    if (!items.length) return null;
    const sorted = items.slice().sort((a, b) => b[scoreKey] - a[scoreKey]);
    const topScore = sorted[0][scoreKey];
    const pool = sorted.filter((x) => topScore - x[scoreKey] <= band).slice(0, 3);
    if (pool.length <= 1) return sorted[0];
    const weights = pool.map((x) => Math.exp((x[scoreKey] - topScore) * 1.4));
    const sum = weights.reduce((a, b) => a + b, 0);
    let r = rng() * sum;
    for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) return pool[i]; }
    return pool[0];
  }

  // =====================================================================
  // 1. STRATEGIC PERSONALITY SYSTEM (5 arketipe berbeda per NPC Hard)
  // =====================================================================
  const PERSONALITIES = Object.freeze({
    AggressiveStrategist: Object.freeze({
      id: 'AggressiveStrategist',
      atkBias: 0.08, concAtkBias: 0.22, riskBias: 0.16, adaptSpeed: 1.0, targetPref: 'richest',
      initStyleWeights: { Aggressive: 0.52, Balanced: 0.32, Defensive: 0.16 },
      defModePref: { Concentrated: 1.25, Rotating: 1.15, Mixed: 1.15, ThreatBased: 1.0, Adaptive: 0.95, Deceptive: 1.1, Distributed: 0.85 },
      cardBias: { Attack: 1.22, Manipulation: 1.15, Economy: 1.05, Defense: 0.88, Information: 1.05, Reaction: 1.0 },
    }),
    DefensiveStrategist: Object.freeze({
      id: 'DefensiveStrategist',
      atkBias: -0.07, concAtkBias: -0.10, riskBias: -0.16, adaptSpeed: 0.95, targetPref: 'threat',
      initStyleWeights: { Defensive: 0.48, Balanced: 0.36, Aggressive: 0.16 },
      defModePref: { Distributed: 1.32, ThreatBased: 1.28, Adaptive: 1.18, Mixed: 1.1, Rotating: 1.05, Concentrated: 0.9, Deceptive: 0.95 },
      cardBias: { Defense: 1.25, Reaction: 1.15, Economy: 1.08, Manipulation: 0.95, Information: 1.05, Attack: 0.9 },
    }),
    AdaptiveStrategist: Object.freeze({
      id: 'AdaptiveStrategist',
      atkBias: 0.0, concAtkBias: 0.0, riskBias: 0.0, adaptSpeed: 1.38, targetPref: 'shift',
      initStyleWeights: { Balanced: 0.45, Aggressive: 0.28, Defensive: 0.27 },
      defModePref: { Adaptive: 1.38, Rotating: 1.28, Distributed: 1.12, Mixed: 1.12, ThreatBased: 1.05, Deceptive: 1.1, Concentrated: 0.92 },
      cardBias: { Information: 1.22, Economy: 1.12, Manipulation: 1.1, Defense: 1.05, Attack: 1.05, Reaction: 1.05 },
    }),
    OpportunisticStrategist: Object.freeze({
      id: 'OpportunisticStrategist',
      atkBias: 0.04, concAtkBias: 0.14, riskBias: 0.10, adaptSpeed: 1.15, targetPref: 'weakest',
      initStyleWeights: { Balanced: 0.38, Aggressive: 0.38, Defensive: 0.24 },
      defModePref: { Deceptive: 1.32, Mixed: 1.25, Rotating: 1.18, Concentrated: 1.12, Adaptive: 1.05, ThreatBased: 0.95, Distributed: 0.9 },
      cardBias: { Manipulation: 1.20, Economy: 1.16, Attack: 1.12, Information: 1.10, Reaction: 1.02, Defense: 0.92 },
    }),
    MasterStrategist: Object.freeze({
      id: 'MasterStrategist',
      atkBias: 0.02, concAtkBias: 0.08, riskBias: 0.04, adaptSpeed: 1.28, targetPref: 'ev',
      initStyleWeights: { Balanced: 0.42, Aggressive: 0.31, Defensive: 0.27 },
      defModePref: { Adaptive: 1.26, Deceptive: 1.22, ThreatBased: 1.20, Rotating: 1.18, Mixed: 1.16, Distributed: 1.08, Concentrated: 1.02 },
      cardBias: { Information: 1.24, Manipulation: 1.18, Economy: 1.14, Attack: 1.08, Defense: 1.08, Reaction: 1.08 },
    }),
    Neutral: Object.freeze({
      id: 'Neutral',
      atkBias: 0, concAtkBias: 0, riskBias: 0, adaptSpeed: 1.0, targetPref: 'ev',
      initStyleWeights: { Balanced: 0.40, Aggressive: 0.30, Defensive: 0.30 },
      defModePref: { Concentrated: 1, Distributed: 1, Rotating: 1, ThreatBased: 1, Adaptive: 1, Mixed: 1, Deceptive: 1 },
      cardBias: { Information: 1, Manipulation: 1, Economy: 1, Attack: 1, Defense: 1, Reaction: 1 },
    }),
  });
  const ARCHETYPE_LIST = ['AggressiveStrategist', 'DefensiveStrategist', 'AdaptiveStrategist', 'OpportunisticStrategist', 'MasterStrategist'];
  const NAME_AFFINITY = { Rook: 'AggressiveStrategist', Bishop: 'DefensiveStrategist', Knight: 'AdaptiveStrategist', Queen: 'OpportunisticStrategist' };

  const PersonalitySystem = {
    assign(s, pid, usedSet, rng, opts) {
      if (opts && opts.ablation && opts.ablation.personality === false) return PERSONALITIES.Neutral;
      if (opts && opts.personality && PERSONALITIES[opts.personality]) return PERSONALITIES[opts.personality];
      const name = String((s.players[pid] && s.players[pid].name) || '').replace(/\s*\((?:NPC|bot)\)$/i, '');
      const aff = NAME_AFFINITY[name];
      // Jika hanya 1 Hard atau nama cocok & belum dipakai, beri variasi terkontrol antara afinitas nama dan Master/lainnya
      let pool = ARCHETYPE_LIST.filter((id) => !usedSet.has(id));
      if (!pool.length) pool = ARCHETYPE_LIST.slice();
      let chosen;
      if (aff && pool.includes(aff) && rng() < 0.72) chosen = aff;
      else if (pool.includes('MasterStrategist') && rng() < 0.35) chosen = 'MasterStrategist';
      else chosen = pool[Math.floor(rng() * pool.length)];
      usedSet.add(chosen);
      return PERSONALITIES[chosen];
    },
  };

  // =====================================================================
  // 2. PERSISTENT MEMORY ADAPTER (jembatan aman ke HC.NPCMemory)
  // =====================================================================
  const PersistentMemory = {
    loadPrior(opts) {
      if (!opts || !opts.persistent) return null;
      const adapter = HC.NPCMemory;
      if (!adapter || typeof adapter.getProfile !== 'function') return null;
      try {
        const id = opts.profileId || 'localProfile';
        let p = adapter.getProfile(id, opts.storage);
        // Campur dengan bentuk terbaru dari History (hanya data terungkap dari game sebelumnya), supaya bot mengikuti kebiasaan pemain yang terkini.
        if (HC.History && typeof HC.History.blendPrior === 'function') p = HC.History.blendPrior(p && p.matchesObserved > 0 ? p : null, id, opts.storage);
        return p && p.matchesObserved > 0 ? p : null;
      } catch (e) { return null; }
    },
    // Satu prior per kursi manusia (opts.profileIds: {kursi: profileId}). Tanpa profileIds: null (jalur lama memakai loadPrior).
    loadPriors(opts) {
      if (!opts || !opts.persistent || !opts.profileIds) return null;
      const adapter = HC.NPCMemory;
      if (!adapter || typeof adapter.getProfile !== 'function') return null;
      const out = {};
      Object.keys(opts.profileIds).forEach((seat) => {
        try {
          const id = opts.profileIds[seat];
          let p = adapter.getProfile(id, opts.storage);
          if (HC.History && typeof HC.History.blendPrior === 'function') p = HC.History.blendPrior(p && p.matchesObserved > 0 ? p : null, id, opts.storage);
          if (p && p.matchesObserved > 0) out[Number(seat)] = p;
        } catch (e) { /* profil rusak: abaikan kursi ini */ }
      });
      return out;
    },
    buildMatchSummary(s, pid, prof, onlyOid) {
      const oppIds = Object.keys(prof.mem.opp).map(Number).filter((oid) => s.players[oid] && (!s.npc || !s.npc[oid]));
      const targets = onlyOid != null ? [onlyOid] : (oppIds.length ? oppIds : Object.keys(prof.mem.opp).map(Number));
      if (!targets.length) return null;
      let aggr = 0, defS = 0, atkS = 0, heavy = 0, conc = 0, dist = 0, adapt = 0, crownT = 0, baitT = 0, cnt = 0;
      const fav = [0, 0, 0, 0, 0], atkLocs = [0, 0, 0, 0, 0];
      targets.forEach((oid) => {
        const o = prof.mem.opp[oid];
        if (!o || o.roundsSeen < 1) return;
        cnt++;
        aggr += o.profile.Aggressive;
        defS += o.avgDefShare;
        atkS += o.avgAtkShare;
        heavy += o.heavyAtkRate;
        conc += o.profile.ConcentratedDefender;
        dist += o.profile.DistributedDefender;
        adapt += Math.max(o.profile.Adaptive, clamp(o.shiftEvents / Math.max(1, o.roundsSeen), 0, 1));
        crownT += o.targetCrownRate;
        baitT += o.profile.Baiting;
        o.locHigh.forEach((v, t) => { fav[t] += v + 0.2; });
        o.atkLocFreq.forEach((v, t) => { atkLocs[t] += v + 0.2; });
      });
      if (!cnt) return null;
      const ev = prof.mem.eval;
      const acc = ev.total > 0 ? ev.hits / ev.total : 0.5;
      const winners = HC.State.winners(s);
      return {
        aggression: aggr / cnt,
        avgDefShare: defS / cnt,
        avgAtkShare: atkS / cnt,
        heavyAttackTendency: heavy / cnt,
        defenseConcentration: conc / cnt,
        defenseDistribution: dist / cnt,
        adaptationRate: adapt / cnt,
        crownTargeting: crownT / cnt,
        baitTendency: baitT / cnt,
        predictionAccuracy: acc,
        favLocs: fav,
        attackLocs: atkLocs,
        npcArchetype: prof.personality.id,
        npcWon: winners.some((w) => w.id === pid),
      };
    },
    saveMatch(s, pid, prof, opts) {
      if (!opts || !opts.persistent) return null;
      const adapter = HC.NPCMemory;
      if (!adapter || typeof adapter.recordMatch !== 'function') return null;
      // Beberapa pemain manusia: tiap manusia disimpan di profilnya sendiri (tidak dicampur). Tanpa profileIds: jalur lama (satu profil).
      if (opts.profileIds) {
        let last = null;
        Object.keys(opts.profileIds).forEach((seat) => {
          const oid = Number(seat);
          if (!s.players[oid] || (s.npc && s.npc[oid])) return;
          const sm = PersistentMemory.buildMatchSummary(s, pid, prof, oid);
          if (!sm) return;
          try { last = adapter.recordMatch(sm, opts.profileIds[seat], opts.storage) || last; } catch (e) { /* abaikan */ }
        });
        return last;
      }
      const summary = PersistentMemory.buildMatchSummary(s, pid, prof);
      if (!summary) return null;
      try { return adapter.recordMatch(summary, opts.profileId || 'localProfile', opts.storage); } catch (e) { return null; }
    },
  };

  // =====================================================================
  // 3. COLLECTIVE OPPONENT INTELLIGENCE (shared public memory antar-NPC)
  // =====================================================================
  const CollectiveIntelligence = {
    ensure(s) {
      if (!s.npcShared) s.npcShared = { round: 0, oppPublic: {} };
      return s.npcShared;
    },
    updateShared(s) {
      if (!s.npc || !s.result) return null;
      const sh = CollectiveIntelligence.ensure(s);
      if (sh.round === s.round) return sh;   // hanya diproses sekali per ronde
      sh.round = s.round;
      const T = s.cfg.territories, floor = T * s.cfg.minDefense;
      // Hanya kumpulkan pertarungan publik yang melibatkan minimal satu NPC (aturan fair play)
      const npcBattles = s.result.battles.filter((b) => b.participants.some((x) => isNpc(s, x.playerId)));
      npcBattles.forEach((b) => {
        const dId = b.defenderId, t = b.territory, def = b.participants.find((x) => x.role === 'defense');
        const op = sh.oppPublic[dId] || (sh.oppPublic[dId] = { tiles: {}, atkFrom: {}, totalBattles: 0, lastRound: 0, defCardsSeen: 0, offCardsSeen: 0 });
        const preCoins = s.result.afterCards && s.result.afterCards[dId] != null ? s.result.afterCards[dId] : s.players[dId].coins;
        op.tiles[t] = { base: def.base, round: s.round, oppCoins: Math.max(floor + 1, preCoins), wonByDef: b.winners.includes(dId) };
        op.totalBattles++; op.lastRound = s.round;
        if (def.notes && def.notes.some((n) => n.ownerId === dId)) op.defCardsSeen++;
        if (def.protection) op.defCardsSeen++;
        b.participants.filter((x) => x.role === 'attack').forEach((x) => {
          const ap = sh.oppPublic[x.playerId] || (sh.oppPublic[x.playerId] = { tiles: {}, atkFrom: {}, totalBattles: 0, lastRound: 0, defCardsSeen: 0, offCardsSeen: 0 });
          ap.atkFrom[t] = (ap.atkFrom[t] || 0) + 1;
          if (x.notes && x.notes.some((n) => n.ownerId === x.playerId)) ap.offCardsSeen++;
        });
      });
      return sh;
    },
  };

  // =====================================================================
  // 4. STRATEGIC EXPLORATION SYSTEM (pembukaan teracak terkontrol)
  // =====================================================================
  const StrategicExploration = {
    OPENING_PATTERNS: ['ConcentratedDefense', 'DistributedDefense', 'BalancedAllocation', 'AggressiveOpening', 'DefensiveOpening', 'MixedAllocation'],
    chooseInitialStyle(s, prof, rng) {
      if (!prof.cfg.exploration) return 'Balanced';
      const prior = prof.mem.prior, iw = prof.personality.initStyleWeights;
      const k = s.players.length, quests = !!(s.cfg && s.cfg.quests);
      let wBal = iw.Balanced, wAgg = iw.Aggressive, wDef = iw.Defensive;
      if (k >= 3) { wDef += 0.06; wAgg -= 0.04; }
      if (quests) { wAgg += 0.05; wBal += 0.02; }
      if (prior) {
        const w = Math.min(0.42, prior.matchesObserved * 0.08);
        if (prior.aggression > 0.55) wDef += 0.20 * w;
        if (prior.defenseDistribution > 0.55 || prior.aggression < 0.32) wAgg += 0.20 * w;
        if (prior.defenseConcentration > 0.60) wBal += 0.12 * w;
      }
      const tot = wBal + wAgg + wDef, roll = rng() * tot;
      if (roll < wAgg) return 'Aggressive';
      if (roll < wAgg + wDef) return 'Defensive';
      return 'Balanced';
    },
    pickOpeningPattern(s, prof, style, spare, rng) {
      const k = HC.State.active(s).length, prior = prof.mem.prior;
      const w = { ConcentratedDefense: 1.0, DistributedDefense: 1.0, BalancedAllocation: 1.15, AggressiveOpening: 0.95, DefensiveOpening: 0.95, MixedAllocation: 1.15 };
      if (style === 'Aggressive') { w.AggressiveOpening += 1.3; w.MixedAllocation += 0.4; w.DefensiveOpening *= 0.45; }
      else if (style === 'Defensive') { w.DefensiveOpening += 1.2; w.DistributedDefense += 0.7; w.ConcentratedDefense += 0.7; w.AggressiveOpening *= 0.4; }
      else { w.BalancedAllocation += 0.9; w.MixedAllocation += 0.8; }
      if (k >= 3) { w.DistributedDefense += 0.5; w.ConcentratedDefense += 0.35; }
      if (spare <= 6) { w.DefensiveOpening += 0.8; w.AggressiveOpening *= 0.5; }
      if (prior && prior.matchesObserved > 0) {
        if (prior.aggression > 0.55) w.DistributedDefense += 0.5;
        if (prior.defenseConcentration > 0.6) w.AggressiveOpening += 0.5;
      }
      const keys = Object.keys(w), sum = keys.reduce((a, key) => a + w[key], 0);
      let r = rng() * sum;
      for (const key of keys) { r -= w[key]; if (r <= 0) return key; }
      return 'BalancedAllocation';
    },
    updateExploration(prof) {
      if (!prof.cfg.exploration) { prof.mem.explorationRate = 0; return; }
      const opps = Object.values(prof.mem.opp);
      const obs = opps.reduce((n, o) => n + o.roundsSeen, 0) / Math.max(1, opps.length);
      const conf = opps.length ? avg(opps.map((o) => o.confidence)) : 0.3;
      const base = 0.65 * Math.exp(-0.26 * obs) * (1 - 0.42 * conf);
      prof.mem.explorationRate = clamp(base + prof.mem.explorationBoost, 0.08, 0.85);
      prof.mem.explorationBoost *= 0.55;
    },
  };

  // =====================================================================
  // 5. OPPONENT BEHAVIOR ANALYZER & MULTI-HYPOTHESIS PREDICTOR
  // =====================================================================
  const BehaviorAnalyzer = {
    ensureOpp(prof, oid, T, prior) {
      if (prof.mem.opp[oid]) return prof.mem.opp[oid];
      const hasPrior = !!(prior && prior.matchesObserved > 0);
      const priorW = hasPrior ? Math.min(0.4, prior.matchesObserved * 0.08) : 0;
      const o = {
        roundsSeen: 0, defSamples: 0, lowCount: 0, midCount: 0, highCount: 0,
        defRatio: 0.085, avgDefShare: hasPrior ? prior.avgDefShare : 0.60, avgAtkShare: hasPrior ? prior.avgAtkShare : 0.35,
        atkRounds: 0, atkSum: 0, atkSamples: 0, maxAtkSeen: 0, singleBigAtk: 0, multiSmallAtk: 0,
        heavyAtkRate: hasPrior ? prior.heavyAttackTendency : 0.25,
        targetLeaderHits: 0, targetLeaderTotal: 0, targetCrownHits: 0, targetCrownTotal: 0, targetCrownRate: hasPrior ? prior.crownTargeting : 0.35,
        repeatTargetHits: 0, repeatTargetTotal: 0, lastTargets: [],
        postAttackShifts: 0, postAttackChecks: 0, postLossShifts: 0, postLossChecks: 0, postWinShifts: 0, postWinChecks: 0,
        offCardsSeen: 0, defCardsSeen: 0,
        locHigh: Array(T).fill(0), locLow: Array(T).fill(0),
        atkLocFreq: hasPrior && prior.attackLocs ? prior.attackLocs.slice() : Array(T).fill(0.2),
        history: [], shiftEvents: 0, rotationCount: 0, lastTopObsLoc: -1,
        confidence: 0.28 + priorW * 0.32,
        baitScore: hasPrior ? prior.baitTendency * 0.5 : 0, alternations: 0, lastPatternType: null,
        lastDelta: 0, lastDefShare: null,
        profile: {
          Aggressive: hasPrior ? prior.aggression : 0.35,
          Defensive: hasPrior ? 1 - prior.aggression : 0.35,
          Balanced: 0.45,
          ConcentratedDefender: hasPrior ? prior.defenseConcentration : 0.35,
          DistributedDefender: hasPrior ? prior.defenseDistribution : 0.35,
          RotatingDefender: 0.20,
          Adaptive: hasPrior ? prior.adaptationRate : 0.25,
          Opportunistic: 0.30,
          Baiting: hasPrior ? prior.baitTendency : 0.15,
          Mixed: 0.25,
        },
      };
      prof.mem.opp[oid] = o;
      return o;
    },
    recomputeProfile(o) {
      const n = o.roundsSeen, smooth = Math.min(1, n / 4), ds = Math.max(1, o.defSamples);
      o.heavyAtkRate = o.atkSamples ? clamp(o.singleBigAtk / o.atkSamples, 0, 1) : o.heavyAtkRate;
      const aggrRaw = clamp(o.avgAtkShare * 1.45, 0, 1);
      const defRaw = clamp((o.avgDefShare - 0.15) * 1.25, 0, 1);
      const balRaw = clamp(1 - Math.abs(o.avgAtkShare - 0.38) * 2.4, 0, 1);
      const concRaw = clamp((o.highCount * 1.2 + o.lowCount * 0.55) / ds, 0, 1);
      const distRaw = clamp((o.midCount / ds) * (o.lowCount === 0 ? 1.1 : 0.7), 0, 1);
      const rotRaw = clamp(o.rotationCount / Math.max(1, n - 1), 0, 1);
      const adaptRaw = clamp((o.shiftEvents * 0.35 + (o.postAttackChecks ? o.postAttackShifts / o.postAttackChecks : 0) * 0.5 + (o.postLossChecks ? o.postLossShifts / o.postLossChecks : 0) * 0.4), 0, 1);
      const oppRaw = clamp((o.targetLeaderTotal ? o.targetLeaderHits / o.targetLeaderTotal : 0.4) * 0.5 + o.targetCrownRate * 0.5, 0, 1);
      const baitRaw = clamp(o.baitScore, 0, 1);
      const mixRaw = clamp(1 - Math.abs(concRaw - distRaw), 0, 1) * (o.alternations > 0 || rotRaw > 0.25 ? 0.9 : 0.4);
      const blend = (prev, val) => Number((prev * (1 - smooth * 0.65) + val * (smooth * 0.65)).toFixed(3));
      o.profile.Aggressive = blend(o.profile.Aggressive, aggrRaw);
      o.profile.Defensive = blend(o.profile.Defensive, defRaw);
      o.profile.Balanced = blend(o.profile.Balanced, balRaw);
      o.profile.ConcentratedDefender = blend(o.profile.ConcentratedDefender, concRaw);
      o.profile.DistributedDefender = blend(o.profile.DistributedDefender, distRaw);
      o.profile.RotatingDefender = blend(o.profile.RotatingDefender, rotRaw);
      o.profile.Adaptive = blend(o.profile.Adaptive, adaptRaw);
      o.profile.Opportunistic = blend(o.profile.Opportunistic, oppRaw);
      o.profile.Baiting = blend(o.profile.Baiting, baitRaw);
      o.profile.Mixed = blend(o.profile.Mixed, mixRaw);
    },
  };

  // =====================================================================
  // 6. CHANGE DETECTOR, PSYCHOLOGY MODEL & ANTI-REPETITION / FAILURE ADAPTATION
  // =====================================================================
  const ChangeDetector = {
    detectAndAdapt(s, prof, o, oid, newRec, tileObs) {
      let shiftMag = 0;
      if (o.history.length >= 2) {
        const baseDef = avg(o.history.slice(-5, -1).map((h) => h.defShare));
        const baseAtk = avg(o.history.slice(-5, -1).map((h) => h.atkShare));
        const dDef = Math.abs(newRec.defShare - baseDef), dAtk = Math.abs(newRec.atkShare - baseAtk);
        if (dDef >= 0.18 || dAtk >= 0.18) shiftMag = Math.max(shiftMag, clamp((dDef + dAtk) * 1.4, 0, 1));
      }
      let topT = -1, topVal = -1;
      Object.entries(tileObs).forEach(([tStr, base]) => {
        const t = Number(tStr), meta = prof.mem.defMeta[oid + ':' + t];
        if (base > topVal) { topVal = base; topT = t; }
        if (meta && s.round - meta.round <= 4) {
          const diff = Math.abs(base - meta.base);
          const crossed = (meta.base >= 5 && base <= 2) || (meta.base <= 2 && base >= 5);
          if (diff >= 3 || crossed) shiftMag = Math.max(shiftMag, clamp(diff / 6 + (crossed ? 0.3 : 0), 0, 1));
          if (meta.wasAttackedLastRound && meta.round === s.round - 1) {
            o.postAttackChecks++;
            if (diff >= 2 || crossed) o.postAttackShifts++;
          }
        }
      });
      if (topT >= 0 && topVal >= 3) {
        if (o.lastTopObsLoc >= 0 && o.lastTopObsLoc !== topT) o.rotationCount++;
        o.lastTopObsLoc = topT;
      }
      if (o.lastDefShare != null) {
        if (o.lastDelta < 0) { o.postLossChecks++; if (Math.abs(newRec.defShare - o.lastDefShare) >= 0.14) o.postLossShifts++; }
        else if (o.lastDelta > 0) { o.postWinChecks++; if (Math.abs(newRec.defShare - o.lastDefShare) >= 0.14) o.postWinShifts++; }
      }
      if (shiftMag >= 0.42) {
        o.shiftEvents++;
        o.confidence = clamp(o.confidence - 0.30 * shiftMag, 0.15, 0.92);
        prof.mem.explorationBoost = Math.max(prof.mem.explorationBoost, 0.25 * shiftMag);
        for (let t = 0; t < s.cfg.territories; t++) {
          const m = prof.mem.defMeta[oid + ':' + t];
          if (m && m.round < s.round) m.reliability = (m.reliability != null ? m.reliability : 1) * 0.30;
        }
      } else {
        o.confidence = clamp(o.confidence + 0.08 * (1 - shiftMag), 0.18, 0.95);
      }
      o.lastDefShare = newRec.defShare;
      return shiftMag;
    },
  };

  const PsychologyModel = {
    updateBait(prof, o, oid, tileObs, s) {
      o.baitScore *= 0.88;
      Object.entries(tileObs).forEach(([tStr, base]) => {
        const t = Number(tStr), meta = prof.mem.defMeta[oid + ':' + t];
        if (meta && !meta.won && meta.base >= 5 && base <= 2 && s.round - meta.round <= 2) o.baitScore = clamp(o.baitScore + 0.28, 0, 1);
        if (meta && meta.won && meta.base <= 2 && base >= 5 && s.round - meta.round <= 2) o.baitScore = clamp(o.baitScore + 0.35, 0, 1);
      });
      const vals = Object.values(tileObs);
      if (vals.length) {
        const pat = vals.some((v) => v >= 5) ? 'conc' : vals.every((v) => v >= 2 && v <= 4) ? 'dist' : 'low';
        if (o.lastPatternType && o.lastPatternType !== pat) {
          o.alternations++;
          if (o.alternations >= 2) o.baitScore = clamp(o.baitScore + 0.14, 0, 1);
        }
        o.lastPatternType = pat;
      }
    },
    baitPenalty(prof, o, t, s) {
      if (!prof.cfg.psychology || !o) return 0;
      const meta = prof.mem.defMeta[o.id + ':' + t];
      let pen = 0;
      if (o.profile.Baiting >= 0.45 && meta && meta.base <= 2 && meta.won) pen += 0.8 * o.profile.Baiting;
      if (meta && !meta.won && s.round - meta.round <= 2) pen += 0.6;
      return pen;
    },
  };

  const AntiRepetition = {
    recordDecision(prof, def, atks, defMode, style, riskTier, spare) {
      const ar = prof.mem.antiRep;
      const topLoc = def.indexOf(Math.max(...def));
      const botLoc = def.indexOf(Math.min(...def));
      const sig = def.slice().sort((a, b) => b - a).join('-');
      const atkSum = atks.reduce((n, a) => n + a.amount, 0);
      ar.defModes.push(defMode); if (ar.defModes.length > 6) ar.defModes.shift();
      ar.topDefLocs.push(topLoc); if (ar.topDefLocs.length > 6) ar.topDefLocs.shift();
      ar.botDefLocs.push(botLoc); if (ar.botDefLocs.length > 6) ar.botDefLocs.shift();
      ar.defSigs.push(sig); if (ar.defSigs.length > 6) ar.defSigs.shift();
      ar.atkRatios.push(spare > 0 ? atkSum / spare : 0); if (ar.atkRatios.length > 6) ar.atkRatios.shift();
      ar.atkCounts.push(atks.length); if (ar.atkCounts.length > 6) ar.atkCounts.shift();
      ar.atkTargets.push(atks.map((a) => a.targetId + ':' + a.territory)); if (ar.atkTargets.length > 6) ar.atkTargets.shift();
      ar.riskTiers.push(riskTier); if (ar.riskTiers.length > 6) ar.riskTiers.shift();
      ar.styles.push(style); if (ar.styles.length > 6) ar.styles.shift();
    },
    defModePenalty(prof, mode) {
      if (!prof.cfg.antiRepetition) return 0;
      const dm = prof.mem.antiRep.defModes;
      if (!dm.length) return 0;
      let streak = 0;
      for (let i = dm.length - 1; i >= 0 && dm[i] === mode; i--) streak++;
      const lastRoundOk = prof.mem.adapt.lastDefNet >= 0;
      // Jangan melarang strategi yang baru saja menang bersih, tapi beri penalti jika berulang atau sempat bocor
      return streak >= 2 ? (lastRoundOk ? 0.12 * (streak - 1) : 0.35 * streak) : (streak === 1 && !lastRoundOk ? 0.18 : 0);
    },
    topLocPenalty(prof, t) {
      if (!prof.cfg.antiRepetition) return 0;
      const locs = prof.mem.antiRep.topDefLocs;
      let streak = 0;
      for (let i = locs.length - 1; i >= 0 && locs[i] === t; i--) streak++;
      return streak >= 2 ? (prof.mem.adapt.lastUnusedRate > 0.6 || prof.mem.defLossStreak > 0 ? 0.45 * streak : 0.18 * (streak - 1)) : 0;
    },
    atkTargetPenalty(prof, oid, t) {
      if (!prof.cfg.antiRepetition) return 0;
      const key = oid + ':' + t, hist = prof.mem.antiRep.atkTargets;
      let count = 0;
      hist.slice(-3).forEach((arr) => { if (arr.includes(key)) count++; });
      return count >= 2 ? 0.35 * (count - 1) : 0;
    },
  };

  const FailureAdaptation = {
    evaluateRound(s, prof, id, myBattles) {
      if (!prof.cfg.failureAdapt) return;
      const ad = prof.mem.adapt, sn = s.result.snap && s.result.snap[id];
      const attackedOwnLocs = new Set(myBattles.filter((b) => b.defenderId === id).map((b) => b.territory));
      let unusedDef = 0, totalDefSpare = 0, breachedCoins = 0, breachedCount = 0, defNet = 0;
      if (sn) {
        sn.defense.forEach((v, t) => {
          const extra = Math.max(0, v - s.cfg.minDefense);
          totalDefSpare += extra;
          if (!attackedOwnLocs.has(t)) unusedDef += extra;
        });
      }
      let atkLost = 0, atkWon = 0, atkLossCoins = 0, defWon = 0, defLost = 0;
      myBattles.forEach((b) => {
        const me = b.participants.find((x) => x.playerId === id);
        if (!me) return;
        if (me.role === 'attack') {
          if (me.won) atkWon++;
          else {
            atkLost++; atkLossCoins += me.lostCoins;
            prof.mem.recentFailLocs[b.defenderId + ':' + b.territory] = (prof.mem.recentFailLocs[b.defenderId + ':' + b.territory] || 0) + 1;
          }
        } else {
          defNet += me.delta;
          if (me.won) defWon++;
          else { defLost++; breachedCoins += me.lostCoins; breachedCount++; }
        }
      });

      // Peluruhan alami penalti jika putaran berjalan baik
      ad.concPenalty *= 0.72; ad.distPenalty *= 0.72; ad.atkOverreach *= 0.72;
      if (ad.highRiskCooldown > 0) ad.highRiskCooldown--;

      const lastMode = prof.mem.antiRep.defModes[prof.mem.antiRep.defModes.length - 1];
      ad.lastUnusedRate = totalDefSpare > 0 ? unusedDef / totalDefSpare : 0;
      ad.lastDefNet = defNet;

      // 1) Gagal pertahanan terkonsentrasi (benteng tidak diserang, petak lain ditembus) -> kurangi kecenderungan Concentrated
      if ((lastMode === 'Concentrated' || lastMode === 'ThreatBased') && breachedCoins >= 2 && ad.lastUnusedRate >= 0.5) {
        ad.concPenalty = clamp(ad.concPenalty + 0.38, 0, 1.2);
      }
      // 2) Gagal pertahanan tersebar (lawan menembus >=2 petak) -> dorong ke arah konsentrasi / threat-based
      if (lastMode === 'Distributed' && breachedCount >= 2) {
        ad.distPenalty = clamp(ad.distPenalty + 0.35, 0, 1.2);
      }
      // 3) Serangan gagal berulang / rugi besar -> turunkan agresivitas sementara & cooldown HighRisk
      if (atkLost > 0 && atkWon === 0) prof.mem.atkLossStreak++; else if (atkWon > 0) prof.mem.atkLossStreak = 0;
      if (defLost > 0 && defWon === 0) prof.mem.defLossStreak++; else if (defWon > 0) prof.mem.defLossStreak = 0;
      if (atkLossCoins >= 5 || (atkLost >= 2 && atkWon === 0)) {
        ad.atkOverreach = clamp(ad.atkOverreach + 0.32, 0, 1.0);
        if (prof.mem.lastRiskTier === 'HIGH') ad.highRiskCooldown = 2;
      }
      // 4) Evaluasi kartu ronde ini (jika kartu ronde tercatat tidak terpakai)
      (s.roundCards || []).forEach((rc) => {
        if (rc.playerId === id && /Tidak terpakai/.test(rc.note || '')) ad.cardWasteCount++;
      });
    },
  };

  // =====================================================================
  // 7. MULTI-HYPOTHESIS PREDICTION & ADAPTIVE STRATEGY ENGINE
  // =====================================================================
  function getSharedTile(s, prof, oid, t) {
    if (!prof.cfg.collective || !s.npcShared || !s.npcShared.oppPublic[oid]) return null;
    return s.npcShared.oppPublic[oid].tiles[t] || null;
  }

  // Menggabungkan ingatan individu + observasi publik kolektif (jika lebih baru) dan menghasilkan 4 hipotesis distribusi
  function predictMulti(s, prof, o, t, intel) {
    if (intel && intel[o.id]) {
      const exact = intel[o.id][t];
      return { expected: exact, hypotheses: [{ val: exact, p: 1 }], confidence: 0.95 };
    }
    const T = s.cfg.territories, minDef = s.cfg.minDefense, floor = T * minDef, oSpare = Math.max(0, o.coins - floor);
    const opp = prof.mem.opp[o.id], priorMem = priorFor(prof, o.id);
    const privMeta = prof.mem.defMeta[o.id + ':' + t], shMeta = getSharedTile(s, prof, o.id, t);
    const meta = (!privMeta || (shMeta && shMeta.round > privMeta.round)) ? shMeta : privMeta;

    let ratio = opp && opp.defSamples > 0 ? clamp(opp.defRatio, 0.05, 0.22) : 0.085;
    if (priorMem && (!opp || opp.roundsSeen < 2)) {
      ratio = clamp(ratio + ((priorMem.favLocs[t] || 0.2) - 0.2) * 0.18, 0.03, 0.25);
    }
    const baseEst = minDef + oSpare * ratio;
    const estConc = meta ? (minDef + Math.max(0, meta.base - minDef) * (oSpare / Math.max(1, meta.oppCoins - floor))) : baseEst;
    const estDist = opp && opp.roundsSeen >= 1 ? minDef + (oSpare * opp.avgDefShare) / T : baseEst;
    const estLow = minDef;
    // Hipotesis rotasi/umpan: jika petak pernah tinggi lalu diserang atau sering berpindah, bisa turun; jika selalu 1 bisa naik saat bait
    const wasHigh = meta && meta.base >= 5, wasLow = meta && meta.base <= 2;
    const estRot = wasHigh ? minDef + Math.max(0, (estDist - minDef) * 0.6) : wasLow ? minDef + Math.max(1, (estDist - minDef) * 1.4) : estDist;

    let pConc = opp ? 0.20 + 0.45 * opp.profile.ConcentratedDefender : 0.30;
    let pDist = opp ? 0.15 + 0.45 * opp.profile.DistributedDefender : 0.30;
    let pRot = opp ? 0.10 + 0.40 * Math.max(opp.profile.RotatingDefender, opp.profile.Baiting) : 0.18;
    let pLow = opp ? 0.12 + 0.25 * opp.profile.Aggressive : 0.22;
    if (meta) {
      const age = Math.max(0, s.round - meta.round - 1), rel = meta.reliability != null ? meta.reliability : 1.0;
      const boost = Math.pow(0.70, age) * rel * 0.35;
      if (meta.base <= 2) pLow += boost;
      else if (meta.base >= 5) pConc += boost;
      else pDist += boost;
    }
    const sumP = pConc + pDist + pRot + pLow;
    const hyps = [
      { val: estConc, p: pConc / sumP },
      { val: estDist, p: pDist / sumP },
      { val: estRot, p: pRot / sumP },
      { val: estLow, p: pLow / sumP },
    ];
    const expected = hyps.reduce((n, h) => n + h.val * h.p, 0);
    return { expected, hypotheses: hyps, confidence: opp ? opp.confidence : 0.32 };
  }

  function isSpreader(prof, oid) {
    const opp = prof.mem.opp[oid];
    return !!(opp && (opp.profile.DistributedDefender >= 0.55 || (opp.midCount >= 1 && opp.lowCount === 0 && opp.highCount === 0)));
  }
  function isTower(prof, oid) {
    const opp = prof.mem.opp[oid];
    return !!(opp && (opp.highCount >= 1 || opp.profile.ConcentratedDefender >= 0.62));
  }

  const AdaptiveStrategy = {
    selectStyle(s, pid, prof, fx, rng) {
      if (!prof.cfg.adaptiveStrategy) return 'Balanced';
      const pl = s.players[pid], act = HC.State.active(s), opps = act.filter((x) => x.id !== pid);
      const maxOpp = Math.max(...opps.map((o) => o.coins)), mean = avg(act.map((x) => x.coins));
      const roundsLeft = s.cfg.maxRounds - s.round + 1, isLast = roundsLeft === 1;
      const gap = pl.coins - maxOpp, isQuests = !!s.cfg.quests, amCrown = isQuests && (s.crown || []).includes(pid);
      const pers = prof.personality, ad = prof.mem.adapt;
      const sc = { Aggressive: 50 + pers.atkBias * 90, Defensive: 50 - pers.atkBias * 70, Balanced: 54 };

      if (gap <= -6) sc.Aggressive += 24;
      else if (gap < 0) sc.Aggressive += 12;
      else if (gap >= 8) sc.Defensive += 24;
      else if (gap >= 3) sc.Defensive += 10;

      if (pl.coins < mean - 3) sc.Aggressive += 10;
      if (isLast && gap <= 0) sc.Aggressive += 28;
      if (isLast && gap >= 5) sc.Defensive += 22;
      if (amCrown) sc.Defensive += 14;
      if (isQuests && !amCrown && (s.crown || []).length) sc.Aggressive += 12;
      if (fx.hasReversal || fx.hasGambit || fx.intel || fx.enemySurveil) sc.Aggressive += 26;
      if (fx.defAllBonus >= 2) sc.Aggressive += 10;

      const oppProfiles = opps.map((o) => prof.mem.opp[o.id]).filter(Boolean);
      if (oppProfiles.length) {
        const avgOppAggr = avg(oppProfiles.map((o) => o.profile.Aggressive));
        const avgOppDef = avg(oppProfiles.map((o) => o.profile.Defensive));
        const avgDist = avg(oppProfiles.map((o) => o.profile.DistributedDefender));
        if (avgOppAggr > 0.56) sc.Defensive += 12;
        if (avgOppDef > 0.56 || avgDist > 0.54) sc.Aggressive += 12;
        if (oppProfiles.some((o) => o.confidence < 0.40)) sc.Balanced += 10;
      }
      // Failure-based & Anti-repetition penalti pada gaya
      if (prof.mem.atkLossStreak >= 2 || ad.atkOverreach > 0.35) { sc.Defensive += 14; sc.Aggressive -= 14; }
      if (prof.mem.defLossStreak >= 2) { sc.Balanced += 8; }
      const stHist = prof.mem.antiRep.styles;
      if (prof.cfg.antiRepetition && stHist.length >= 4 && stHist.slice(-4).every((x) => x === prof.mem.styleState.current) && ad.lastDefNet < 0) {
        sc[prof.mem.styleState.current] -= 10;
      }
      ['Aggressive', 'Defensive', 'Balanced'].forEach((st) => { sc[st] += (rng() - 0.5) * 4; });

      const best = ['Aggressive', 'Defensive', 'Balanced'].sort((a, b) => sc[b] - sc[a])[0];
      const st = prof.mem.styleState;
      const urgent = isLast || fx.hasReversal || fx.enemySurveil || fx.intel || gap <= -7 || ad.atkOverreach >= 0.5;
      const threshold = Math.max(6, 11 / pers.adaptSpeed);
      if (best !== st.current) {
        const margin = sc[best] - sc[st.current];
        if (urgent || (margin >= threshold && st.holdRounds >= (pers.adaptSpeed > 1.2 ? 1 : 2))) {
          st.current = best; st.holdRounds = 0; prof.strat = best;
        } else { st.holdRounds++; }
      } else { st.holdRounds++; }
      return st.current;
    },
  };

  // =====================================================================
  // 8. DETEKSI FAIR-PLAY & CARD DECISION INTELLIGENCE
  // =====================================================================
  function tierDealt(s, tier) {
    const dr = (s.cfg && s.cfg.dealRounds) || [], to = s.tierOrder || [];
    return dr.some((r, i) => r <= s.round && to[i] === tier);
  }
  function detectSurveilSuspects(s, pid, omniRows, prof) {
    const suspects = new Set();
    const order = s.allocOrder || [];
    const myIdx = order.indexOf(pid), selfLast = (s.lastAlloc || []).includes(pid);
    let maxSeen = -1;
    order.forEach((id, idx) => {
      if (id === pid) return;
      if (!selfLast && myIdx >= 0 && id < pid && idx > myIdx) suspects.add(id);
      if (id < maxSeen) suspects.add(id);
      if (id > maxSeen) maxSeen = id;
    });
    if (omniRows && prof) {
      omniRows.forEach((r) => {
        const prev = (prof.mem && prof.mem.omniUsed && prof.mem.omniUsed[r.playerId]) || [];
        const usedNow = r.cards.some((c) => c.id === 'surveillance' && c.status === 'USED');
        if (usedNow && !prev.includes('surveillance')) suspects.add(r.playerId);
      });
    }
    return suspects;
  }

  function ownEffects(s, pid, prof) {
    const mods = (s.modifiers || []).filter((m) => m.playerId === pid);
    const fx = {
      hasReversal: false, hasGambit: false, hasPenetration: false, defAllBonus: 0,
      protectLoc: null, counterLoc: null, fortLocs: [], atkMods: {}, fadeDue: 0,
      omni: null, omniNewUsed: {}, intel: null, surveilSuspects: null, enemySurveil: false,
    };
    mods.forEach((m) => {
      if (m.kind === 'reversal') fx.hasReversal = true;
      else if (m.kind === 'gambit') fx.hasGambit = true;
      else if (m.kind === 'penetration') fx.hasPenetration = true;
      else if (m.kind === 'defBonusAll') fx.defAllBonus += m.value;
      else if (m.kind === 'protect') fx.protectLoc = m.loc;
      else if (m.kind === 'counter') fx.counterLoc = m.loc;
      else if (m.kind === 'defBonus') fx.fortLocs.push(m.loc);
      else if (m.kind === 'atkBonus' || m.kind === 'defPenalty' || m.kind === 'defPenaltyIfAttacking') {
        const k = m.targetPlayerId + ':' + m.loc, entry = fx.atkMods[k] || (fx.atkMods[k] = { atk: 0, defPen: 0 });
        if (m.kind === 'atkBonus') entry.atk += m.value; else entry.defPen += m.value;
      }
    });
    const bal = HC.Economy.balances(s, pid);
    fx.fadeDue = bal.temps.filter((l) => l.status === 'active' && l.firstFade <= s.round && l.lastFadeRound !== s.round)
      .reduce((n, l) => n + Math.min(l.perRound, l.left), 0);
    const omniRows = HC.Cards.omniCards(s, pid);
    if (omniRows) {
      fx.omni = {};
      omniRows.forEach((r) => {
        fx.omni[r.playerId] = new Set(r.cards.filter((c) => c.status === 'AVAILABLE').map((c) => c.id));
        const prev = (prof && prof.mem && prof.mem.omniUsed && prof.mem.omniUsed[r.playerId]) || [];
        fx.omniNewUsed[r.playerId] = new Set(r.cards.filter((c) => c.status === 'USED' && !prev.includes(c.id)).map((c) => c.id));
      });
    }
    fx.surveilSuspects = detectSurveilSuspects(s, pid, omniRows, prof);
    fx.enemySurveil = fx.surveilSuspects.size > 0;
    const rows = (s.lastAlloc || []).includes(pid) ? HC.Cards.intelRows(s, pid) : [];
    if (rows.length) {
      fx.intel = {};
      rows.forEach((r) => { if (r.defense) fx.intel[r.playerId] = r.defense; });
    }
    return fx;
  }

  function pickCardHard(s, pid, prof, avail, rng) {
    const T = s.cfg.territories, pl = s.players[pid], floor = T * s.cfg.minDefense, spare = Math.max(0, pl.coins - floor);
    const opps = HC.State.active(s).filter((x) => x.id !== pid);
    if (!opps.length) return null;
    const roundsLeft = s.cfg.maxRounds - s.round + 1, mustPlay = avail.length >= roundsLeft;
    const crownIds = s.cfg.quests ? (s.crown || []) : [], amCrown = crownIds.includes(pid);
    const maxOpp = Math.max(...opps.map((o) => o.coins)), isLeader = pl.coins >= maxOpp;
    const stealableOpps = opps.filter((o) => HC.Economy.stealable(s, o.id) >= 1).length;
    const lost = HC.Cards.lostLast(s, pid), maxThreat = Math.max(0, ...prof.mem.threat);
    const curStyle = prof.mem.styleState.current, pers = prof.personality;
    const omni = HC.Cards.omniCards(s, pid);
    const omniMap = omni ? Object.fromEntries(omni.map((r) => [r.playerId, new Set(r.cards.filter((c) => c.status === 'AVAILABLE').map((c) => c.id))])) : null;
    const omniRem = HC.Cards.omniActive(s, pid);
    const enemyHasSurveilAvail = omniMap && opps.some((o) => omniMap[o.id] && omniMap[o.id].has('surveillance'));
    const avgOppAggr = avg(opps.map((o) => (prof.mem.opp[o.id] ? prof.mem.opp[o.id].profile.Aggressive : 0.4)));
    const avgOppDist = avg(opps.map((o) => (prof.mem.opp[o.id] ? prof.mem.opp[o.id].profile.DistributedDefender : 0.35)));
    const lowConfOpp = opps.some((o) => prof.mem.opp[o.id] && prof.mem.opp[o.id].confidence < 0.45);

    const oppScore = (o) => {
      let sc = o.coins + (crownIds.includes(o.id) ? 14 : 0) + 2.5 * (prof.mem.by[o.id] || 0);
      if (omniMap && omniMap[o.id] && omniMap[o.id].has('protection')) sc -= 6;
      if (omniMap && omniMap[o.id] && omniMap[o.id].has('reversal')) sc -= 4;
      if (o.coins <= floor + 2 && !crownIds.includes(o.id) && opps.length > 1) sc -= 8;
      return sc + rng() * 0.5;
    };
    const rankedOpps = opps.slice().sort((a, b) => oppScore(b) - oppScore(a));
    const bestEnemyLocs = (idealDef) => {
      const list = [];
      rankedOpps.forEach((o, oi) => {
        const oppObj = prof.mem.opp[o.id];
        for (let t = 0; t < T; t++) {
          const pred = predictMulti(s, prof, o, t, null);
          const crown = crownIds.includes(o.id) ? 8 : 0;
          const fit = -Math.abs(pred.expected - idealDef) * 1.4;
          const bait = PsychologyModel.baitPenalty(prof, oppObj ? Object.assign({ id: o.id }, oppObj) : null, t, s);
          const failPen = (prof.mem.recentFailLocs[o.id + ':' + t] || 0) * 1.1;
          list.push({ player: o.id, loc: t, ed: pred.expected, score: crown + (opps.length - oi) * 2 + fit - bait - failPen + rng() * 1.2 });
        }
      });
      return list.sort((a, b) => b.score - a.score);
    };
    const thLocs = Array.from({ length: T }, (_, t) => t).sort((a, b) => prof.mem.threat[b] - prof.mem.threat[a] || rng() - 0.5);

    let best = null;
    avail.forEach((c) => {
      const params = { player: rankedOpps[0].id, player2: (rankedOpps[1] || rankedOpps[0]).id, loc: thLocs[0], loc2: thLocs[1] };
      let score = 50;
      if (c.id === 'omniscience') {
        score = omniRem && omniRem.remaining >= 2 ? (mustPlay ? 48 : 12) : (roundsLeft >= 2 ? 93 : (spare + 5 >= 6 ? 76 : 35));
      } else if (c.id === 'boom') {
        score = roundsLeft <= 1 ? 96 : 86;   // -2 chip di ronde berikutnya: paling untung di ronde terakhir
      } else if (c.id === 'recovery') {
        if (lost < 1) score = -1;
        else if (lost >= 2) score = 95;
        else score = (mustPlay || roundsLeft === 1 || pl.coins <= floor + 3) ? 62 : 8;
      } else if (c.id === 'tax') {
        score = stealableOpps >= 2 ? 84 : stealableOpps === 1 ? (rankedOpps[0].coins >= floor + 4 ? 72 : 56) : 0;
      } else if (c.id === 'surveillance') {
        score = spare >= (s.cfg.quests ? 4 : 6) ? (89 + (lowConfOpp ? 5 : 0)) : spare >= 3 ? 42 : 14;
      } else if (c.id === 'lastgambit') {
        score = spare >= (s.cfg.quests ? 4 : 5) ? (84 + (curStyle === 'Aggressive' ? 5 : 0) + (avgOppDist > 0.5 ? 5 : 0)) : 22;
      } else if (c.id === 'reversal') {
        score = (spare >= 6 && (curStyle === 'Aggressive' || pl.coins < maxOpp)) || (amCrown && pl.coins >= 14) || enemyHasSurveilAvail || avgOppAggr > 0.55 ? 85 : spare >= 3 ? 52 : 25;
      } else if (c.id === 'mass') {
        score = enemyHasSurveilAvail ? 38 : (amCrown || isLeader || avgOppAggr > 0.52 || pl.coins >= 12) ? 81 : 58;
      } else if (c.id === 'doublestrike') {
        const tg = bestEnemyLocs(4.2)[0]; params.player = tg.player; params.loc = tg.loc;
        score = spare >= 3 ? (79 + (curStyle === 'Aggressive' ? 4 : 0)) : 22;
      } else if (c.id === 'precision') {
        const list = bestEnemyLocs(2.5), p1 = list[0], p2 = list.find((x) => !(x.player === p1.player && x.loc === p1.loc)) || list[1];
        params.player = p1.player; params.loc = p1.loc; params.player2 = p2.player; params.loc2 = p2.loc;
        score = spare >= 3 ? 75 : 24;
      } else if (c.id === 'sabotage') {
        const tg = bestEnemyLocs(3.2)[0]; params.player = tg.player; params.loc = tg.loc;
        score = spare >= 2 ? 72 : 28;
      } else if (c.id === 'fortification') {
        score = enemyHasSurveilAvail ? 36 : (amCrown || isLeader || avgOppAggr > 0.50 || pl.coins >= 11) ? 76 : 54;
      } else if (c.id === 'protection') {
        score = (amCrown || isLeader || maxThreat >= 2 || enemyHasSurveilAvail || avgOppAggr > 0.5) ? 78 : 55;
      } else if (c.id === 'counter') {
        score = enemyHasSurveilAvail ? 65 : (maxThreat >= 2 || opps.length >= 2) ? 74 : 52;
      } else if (c.id === 'penetration') {
        score = spare >= 3 && stealableOpps >= 1 ? (74 + (curStyle === 'Aggressive' ? 4 : 0)) : 10;
      } else if (c.id === 'reinforce') {
        score = enemyHasSurveilAvail ? 34 : (curStyle === 'Defensive' ? 70 : 65);
      } else if (c.id === 'stipend') {
        score = (pl.coins >= 8 && roundsLeft >= 2) || pl.coins <= floor + 2 || (roundsLeft === 1 && spare >= 2) ? 74 : 38;
      }
      if (score < 0 || HC.Cards.validateUse(s, pid, c.id, params)) return;
      score *= (pers.cardBias[catOf(c)] || 1.0);
      score += rng() * 2;
      if (!best || score > best.score) best = { c, params, score };
    });
    if (!best || (best.score < 45 && !mustPlay)) return null;
    const r = HC.Cards.use(s, pid, best.c.id, best.params);
    return r.ok ? best.c.id : null;
  }

  function playCards(s, pid, rng) {
    rng = rng || Math.random;
    const prof = s.npc && s.npc[pid], pl = s.players[pid];
    if (!prof || pl.eliminated || s.phase !== 'card') return null;
    let avail = pl.cards.filter((c) => c.status === 'AVAILABLE').map((c) => HC.Cards.get(c.id));
    if (!avail.length) return null;
    if (prof.level === 'hard') return pickCardHard(s, pid, prof, avail, rng);
    if (rng() > (prof.level === 'easy' ? 0.4 : 0.9)) return null;
    const T = s.cfg.territories, pref = PREF[prof.strat];
    const spare = Math.max(0, pl.coins - T * s.cfg.minDefense);
    avail = prof.strat === 'Random' ? shuffled(avail, rng) : avail.sort((a, b) => (pref[catOf(b)] || 0) - (pref[catOf(a)] || 0) || rng() - 0.5);
    const opps = rich(s, pid, null).map((x) => x.id), pick = prof.strat === 'Random' ? shuffled(opps, rng) : opps;
    if (!pick.length) return null;
    for (const c of avail) {
      if (prof.level === 'normal' && spare < 3 && (c.id === 'penetration' || c.id === 'precision' || c.id === 'doublestrike' || c.id === 'lastgambit')) continue;
      const md = HC.Cards.modeOf(c), params = { player: pick[0], player2: pick[1] != null ? pick[1] : pick[0], loc: Math.floor(rng() * T) };
      params.loc2 = (params.loc + 1 + Math.floor(rng() * (T - 1))) % T;
      const r = HC.Cards.use(s, pid, c.id, params);
      if (r.ok) {
        prof.hint = { ownLoc: md.target === 'ownLoc' || md.target === 'ownLoc2' ? params.loc : null, ownLoc2: md.target === 'ownLoc2' ? params.loc2 : null, enemy: md.target === 'enemyLoc' || md.target === 'enemyLoc2' ? { player: params.player, loc: params.loc } : null, enemy2: md.target === 'enemyLoc2' ? { player: params.player2, loc: params.loc2 } : null };
        return c.id;
      }
    }
    return null;
  }

  // ---------- Mudah & Normal ----------
  function planEasy(s, pid, rng, spare, T) {
    const others = HC.State.active(s).filter((x) => x.id !== pid), def = Array(T).fill(s.cfg.minDefense), atks = [];
    let left = spare;
    for (let i = 0; i < 3 && left > 0; i++) { const a = Math.ceil(rng() * left); def[Math.floor(rng() * T)] += a; left -= a; }
    for (let i = 0; i < 3 && left > 0; i++) { const a = Math.ceil(rng() * left); left -= a; atks.push(A(others[Math.floor(rng() * others.length)].id, Math.floor(rng() * T), a)); }
    return { def, atks };
  }

  const NORMAL_STYLE = { Aggressive: { aggr: 0.55, max: 3 }, Balanced: { aggr: 0.38, max: 2 }, Defensive: { aggr: 0.20, max: 1 } };
  function planNormal(s, pid, prof, rng, spare, T) {
    const fx = ownEffects(s, pid, prof), others = rich(s, pid, null), def = Array(T).fill(s.cfg.minDefense), atks = [];
    if (fx.intel) {
      const open = [];
      Object.entries(fx.intel).forEach(([oid, arr]) => arr.forEach((d, t) => open.push({ id: Number(oid), t, d })));
      open.sort((a, b) => a.d - b.d || rng() - 0.5);
      let budget = fx.enemySurveil && !fx.hasReversal ? spare : Math.floor(spare * 0.65);
      open.forEach((o) => { if (atks.length < 4 && o.d + 1 <= budget) { atks.push(A(o.id, o.t, o.d + 1)); budget -= o.d + 1; } });
      if (fx.enemySurveil && !fx.hasReversal && atks.length) { atks[0].amount += budget; return { def, atks }; }
      const defTotal = Math.max(0, spare - atks.reduce((a, x) => a + x.amount, 0));
      const w = Array.from({ length: T }, (_, t) => (fx.protectLoc === t ? 0 : 1));
      spread(defTotal, w).forEach((v, t) => { def[t] += v; });
      return { def, atks };
    }
    const st = NORMAL_STYLE[prof.strat] || NORMAL_STYLE.Balanced;
    const baseAggr = fx.enemySurveil && !fx.hasReversal ? 1.0 : fx.hasReversal ? 0.72 : (fx.hasPenetration || fx.hasGambit ? Math.max(st.aggr, 0.45) : st.aggr);
    const maxAtks = fx.enemySurveil && !fx.hasReversal ? 5 : st.max;
    let budget = Math.floor(spare * baseAggr);
    const est = (o) => 1 + Math.max(0, o.coins - T * s.cfg.minDefense) * 0.085;
    const bidFor = (o, t) => {
      const m = fx.atkMods[o.id + ':' + t], swing = (m ? m.atk + m.defPen : 0) + (fx.hasGambit ? 2 : 0);
      return Math.max(1, Math.round(est(o) + 1 - swing + (rng() < 0.3 ? 1 : 0)));
    };
    const hinted = [prof.hint && prof.hint.enemy, prof.hint && prof.hint.enemy2].filter(Boolean);
    hinted.forEach((h) => {
      const o = s.players[h.player];
      if (!o || o.eliminated || atks.length >= maxAtks || budget < 1) return;
      if (atks.some((a) => a.targetId === o.id && a.territory === h.loc)) return;
      const bid = Math.min(budget, bidFor(o, h.loc));
      if (bid >= 1) { atks.push(A(o.id, h.loc, bid)); budget -= bid; }
    });
    const order = rng() < 0.35 ? shuffled(others, rng) : others;
    for (const o of order) {
      if (atks.length >= maxAtks || budget < 1) break;
      if (atks.some((a) => a.targetId === o.id)) continue;
      const t = Math.floor(rng() * T);
      let bid = bidFor(o, t);
      if (bid > budget) { if (atks.length || budget < 2) continue; bid = budget; }
      atks.push(A(o.id, t, bid)); budget -= bid;
    }
    if (fx.enemySurveil && !fx.hasReversal) {
      let rem = spare - atks.reduce((a, x) => a + x.amount, 0);
      if (!atks.length && rem > 0) { atks.push(A(others[0].id, Math.floor(rng() * T), rem)); rem = 0; }
      for (let i = 0; rem > 0; i++) { atks[i % atks.length].amount += 1; rem--; }
      return { def, atks };
    }
    const defTotal = Math.max(0, spare - atks.reduce((a, x) => a + x.amount, 0));
    const w = Array.from({ length: T }, (_, t) => {
      if (fx.protectLoc === t) return 0;
      if (fx.fortLocs.includes(t) || fx.counterLoc === t) return 0.25;
      return 0.7 + rng();
    });
    spread(defTotal, w).forEach((v, t) => { def[t] += v; });
    return { def, atks };
  }

  // =====================================================================
  // 9. DYNAMIC RISK MANAGER & 7-MODE DEFENSIVE ALLOCATOR (SULIT)
  // =====================================================================
  const RiskManager = {
    selectRiskTier(s, pid, prof, fx, style, opps) {
      const pl = s.players[pid], maxOpp = Math.max(...opps.map((o) => o.coins));
      const roundsLeft = s.cfg.maxRounds - s.round + 1, isLast = roundsLeft === 1;
      const pers = prof.personality, ad = prof.mem.adapt;
      if (!prof.cfg.highRisk) return 'MEDIUM';
      if (fx.hasReversal || fx.enemySurveil || fx.intel || (isLast && pl.coins <= maxOpp)) return 'HIGH';
      if (ad.highRiskCooldown > 0 && !fx.hasReversal) return style === 'Defensive' ? 'LOW' : 'MEDIUM';
      if (roundsLeft <= 3 && pl.coins <= maxOpp - 4) return 'HIGH';
      const avgConf = opps.length ? avg(opps.map((o) => (prof.mem.opp[o.id] ? prof.mem.opp[o.id].confidence : 0.35))) : 0.35;
      if ((style === 'Aggressive' || pers.riskBias >= 0.12) && opps.length === 1 && pl.coins <= maxOpp - 2 && avgConf >= 0.55) return 'HIGH';
      if (style === 'Defensive' && pl.coins >= maxOpp + 4 - pers.riskBias * 10) return 'LOW';
      return 'MEDIUM';
    },
    buildCandidates(s, pid, prof, fx, opps, leader, atkBudget, riskTier, rng) {
      const T = s.cfg.territories, pl = s.players[pid], crownIds = s.cfg.quests ? (s.crown || []) : [];
      const maxOpp = Math.max(...opps.map((o) => o.coins)), isLast = s.round >= s.cfg.maxRounds;
      const tier2Up = tierDealt(s, 2), surveilAlert = fx.enemySurveil && !fx.hasReversal;
      const desperate = isLast && pl.coins <= maxOpp, pers = prof.personality;
      const cands = [];
      opps.forEach((o) => {
        const oppObj = prof.mem.opp[o.id];
        const oOmni = fx.omni && fx.omni[o.id], oNew = fx.omniNewUsed && fx.omniNewUsed[o.id];
        const hasProt = (oOmni && oOmni.has('protection')) || (oNew && oNew.has('protection'));
        const defProt = !!(oNew && oNew.has('protection'));
        const hasRev = (oOmni && oOmni.has('reversal')) || (oNew && oNew.has('reversal'));
        const defRev = !!(oNew && oNew.has('reversal'));
        const hasDefCard = oOmni && (oOmni.has('mass') || oOmni.has('fortification') || oOmni.has('counter') || oOmni.has('reinforce'));
        const isCrown = crownIds.includes(o.id), spreader = isSpreader(prof, o.id), tower = isTower(prof, o.id);
        const unprobed = !oppObj || oppObj.defSamples < 2;
        const trailingOpp = pl.coins < o.coins || desperate;
        const isSurveilUser = fx.surveilSuspects.has(o.id);
        const oppConf = oppObj ? oppObj.confidence : 0.35;
        const isBaiting = !!(oppObj && oppObj.profile.Baiting >= 0.45);

        for (let t = 0; t < T; t++) {
          const pred = predictMulti(s, prof, o, t, fx.intel);
          const estD = pred.expected;
          const mod = fx.atkMods[o.id + ':' + t];
          const atkB = (mod ? mod.atk : 0) + (fx.hasGambit ? 2 : 0), defP = mod ? mod.defPen : 0;
          const cardBoosted = !!(mod && (mod.atk > 0 || mod.defPen > 0));
          const privMeta = prof.mem.defMeta[o.id + ':' + t], shMeta = getSharedTile(s, prof, o.id, t);
          const meta = (!privMeta || (shMeta && shMeta.round > privMeta.round)) ? shMeta : privMeta;
          const knownWeak = !!(meta && meta.base <= 2 && s.round - meta.round <= 3);
          const hasEdge = surveilAlert || fx.intel || cardBoosted || fx.hasGambit || fx.hasReversal || isCrown || (fx.hasPenetration && HC.Economy.stealable(s, o.id) >= 1);
          if (tower && !spreader && !hasEdge && !knownWeak && !trailingOpp) continue;
          if (!surveilAlert && !fx.intel && !cardBoosted && !fx.hasReversal && !desperate && meta && meta.base >= 5 && s.round - meta.round <= 3) continue;

          const margin = fx.intel ? (hasDefCard && estD <= 3 ? 1 : 0) : (estD >= 2.0 && !cardBoosted && !fx.hasGambit ? 0.65 : 0);
          let bid = Math.max(1, Math.round(estD - defP - atkB + 1 + margin));
          if (!fx.intel && !cardBoosted && !fx.hasReversal && !desperate && (isBaiting || (oppConf < 0.40 && tower)) && bid > 3) continue;
          if (mod && mod.defPen > 0 && mod.atk > 0 && atkBudget >= 4 && bid < 2) bid = 2;
          if (bid > Math.max(atkBudget, 1)) continue;

          // Hitung peluang menang berdasarkan Multi-Hypothesis Prediction
          let winP;
          if (fx.intel) {
            winP = defProt ? 0.25 : hasProt ? 0.55 : hasDefCard ? 0.78 : (!fx.omni && tier2Up ? (estD <= 2 ? 0.88 : estD <= 4 ? 0.80 : 0.70) : 0.92);
          } else {
            const effBid = bid + atkB;
            winP = pred.hypotheses.reduce((acc, h) => {
              const effDef = Math.max(0, h.val - defP);
              const pBeat = effBid > effDef + 0.5 ? 0.86 : effBid >= effDef - 0.1 ? 0.54 : 0.14;
              return acc + h.p * pBeat;
            }, 0);
            if (knownWeak) winP = Math.max(winP, isBaiting ? 0.64 : 0.78);
          }
          if (cardBoosted || fx.hasGambit) winP = Math.min(0.92, winP + 0.12);
          if (hasProt && !fx.intel) winP *= defProt ? 0.65 : 0.85;

          const leaderMul = o.id === leader.id ? (pers.targetPref === 'richest' ? 1.25 : 1.15) : 1.0;
          const loot = (defRev ? 0 : hasRev ? 0.25 : 1) * estD * leaderMul;
          const pen = fx.hasPenetration && HC.Economy.stealable(s, o.id) >= 1 ? 0.7 : 0;
          const crownVal = isCrown ? s.cfg.crownBonus : 0;
          const mkVal = s.cfg.quests ? (bid <= 2 ? 0.75 : bid <= 3 ? 0.45 : 0.2) : 0;
          const risk = fx.hasReversal ? 0 : bid;
          let ev = winP * (loot + pen + crownVal + mkVal) - (1 - winP) * risk;
          if (cardBoosted) ev += 8;
          if (isSurveilUser) ev += 1.6;
          if (pers.targetPref === 'weakest' && knownWeak) ev += 0.35;
          if (pers.targetPref === 'shift' && oppObj && oppObj.shiftEvents > 0) ev += 0.3;
          if (unprobed && !hasEdge && t > 0) ev -= 0.35;
          if (hasProt && bid >= 4) ev -= 2.5;
          if (defRev && !isCrown) ev -= 2.0;
          if (prof.cfg.psychology && oppObj) ev -= PsychologyModel.baitPenalty(prof, Object.assign({ id: o.id }, oppObj), t, s);
          if (prof.cfg.antiExploit) ev -= (prof.mem.recentFailLocs[o.id + ':' + t] || 0) * 0.9;
          if (prof.cfg.antiRepetition) ev -= AntiRepetition.atkTargetPenalty(prof, o.id, t);
          cands.push({ o, t, bid, estD, isCrown, cardBoosted, winP, oppConf, tower, ev: ev + rng() * 0.28 });
        }
      });
      return cands.sort((a, b) => b.ev - a.ev);
    },
    maybeHighRiskStrike(s, pid, prof, fx, cands, atkBudget, riskTier, spare, rng) {
      if (!prof.cfg.highRisk || riskTier !== 'HIGH' || fx.intel || fx.hasGambit || atkBudget < 6 || !cands.length) return null;
      const pl = s.players[pid], opps = HC.State.active(s).filter((x) => x.id !== pid);
      const maxOpp = Math.max(...opps.map((o) => o.coins)), roundsLeft = s.cfg.maxRounds - s.round + 1;
      const desperate = fx.hasReversal || (roundsLeft === 1 && pl.coins < maxOpp) || (roundsLeft <= 2 && pl.coins <= maxOpp - 4);
      const pool = cands.filter((c) => !fx.omniNewUsed[c.o.id]?.has('protection') && (desperate || (c.oppConf >= 0.65 && c.estD >= 2.8 && !c.tower)));
      if (!pool.length) return null;
      const triggerP = clamp(0.35 + prof.personality.concAtkBias, 0.15, 0.70);
      if (!desperate && rng() > triggerP) return null;
      const top = pickTopControlled(pool, 'ev', 0.9, rng) || pool[0];
      const heavyAmt = clamp(Math.floor(atkBudget * clamp(0.60 + prof.personality.concAtkBias * 0.4, 0.50, 0.78)), Math.max(4, top.bid), spare);
      if (heavyAmt <= top.bid + 1) return null;
      const crownBonus = top.isCrown ? s.cfg.crownBonus : 0;
      const heavyWinP = clamp(top.winP + 0.20, 0.55, 0.93);
      const heavyEv = heavyWinP * (top.estD + crownBonus) - (1 - heavyWinP) * (fx.hasReversal ? 0 : heavyAmt);
      if (!desperate && heavyEv < 0.8) return null;
      return { primary: A(top.o.id, top.t, heavyAmt), leftBudget: atkBudget - heavyAmt };
    },
  };

  const DefensiveAllocator = {
    MODES: ['Concentrated', 'Distributed', 'Rotating', 'ThreatBased', 'Adaptive', 'Mixed', 'Deceptive'],
    chooseMode(s, pid, prof, fx, defBudget, style, rng) {
      const opps = HC.State.active(s).filter((x) => x.id !== pid);
      const pers = prof.personality, ad = prof.mem.adapt;
      const isQuests = !!s.cfg.quests, amCrown = isQuests && (s.crown || []).includes(pid);
      const maxThreat = Math.max(0, ...prof.mem.threat);
      const avgMultiProbe = opps.some((o) => prof.mem.opp[o.id] && prof.mem.opp[o.id].multiSmallAtk >= 2);
      const avgHeavyAtk = avg(opps.map((o) => (prof.mem.opp[o.id] ? prof.mem.opp[o.id].heavyAtkRate : 0.25)));
      const enemyGambit = fx.omniNewUsed && opps.some((o) => fx.omniNewUsed[o.id] && fx.omniNewUsed[o.id].has('lastgambit'));
      const anyShift = opps.some((o) => prof.mem.opp[o.id] && prof.mem.opp[o.id].shiftEvents > 0);
      const opening = s.round <= 2 ? prof.mem.openingPattern : null;

      const scores = DefensiveAllocator.MODES.map((mode) => {
        let sc = 1.0 * (pers.defModePref[mode] || 1.0);
        if (mode === 'Concentrated') {
          if (maxThreat >= 3.5 || enemyGambit) sc += 0.6;
          if (fx.counterLoc != null) sc += 0.35;
          if (maxThreat < 1.5 && defBudget >= 6) sc -= 0.45;   // cegah konsentrasi berlebihan tanpa alasan kuat
          sc -= ad.concPenalty;
        } else if (mode === 'Distributed') {
          if (defBudget >= 5 && (amCrown || avgMultiProbe || style === 'Defensive')) sc += 0.7;
          if (defBudget < 4) sc -= 0.8;
          sc -= ad.distPenalty;
        } else if (mode === 'Rotating') {
          if (prof.mem.defLossStreak >= 1 || anyShift || s.round >= 3) sc += 0.55;
          if (prof.mem.antiRep.topDefLocs.length >= 2) sc += 0.35;
        } else if (mode === 'ThreatBased') {
          if (maxThreat >= 2.0) sc += 0.65;
          else sc -= 0.3;
        } else if (mode === 'Adaptive') {
          if (prof.mem.defLossStreak >= 1 || ad.concPenalty > 0.25 || ad.distPenalty > 0.25 || anyShift) sc += 0.8;
        } else if (mode === 'Mixed') {
          if (defBudget >= 5) sc += 0.6;
          if (avgHeavyAtk > 0.4) sc += 0.35;
        } else if (mode === 'Deceptive') {
          sc += 0.35 + prof.mem.explorationRate * 0.5;
        }
        if (opening === 'DistributedDefense' && mode === 'Distributed') sc += 0.9;
        if (opening === 'ConcentratedDefense' && mode === 'Concentrated') sc += 0.9;
        sc -= AntiRepetition.defModePenalty(prof, mode);
        sc += (rng() - 0.5) * 0.25;
        return { mode, sc };
      });
      return pickTopControlled(scores, 'sc', 0.45, rng).mode;
    },
    allocate(s, pid, prof, fx, defBudget, style, rng) {
      const T = s.cfg.territories, minDef = s.cfg.minDefense, def = Array(T).fill(minDef);
      if (defBudget <= 0) return { def, mode: 'Minimal' };
      const isQuests = !!s.cfg.quests, amCrown = isQuests && (s.crown || []).includes(pid);
      const opps = HC.State.active(s).filter((x) => x.id !== pid);

      if (amCrown && fx.defAllBonus === 0 && defBudget >= 2) {
        const vul = Array.from({ length: T }, (_, t) => t)
          .filter((t) => fx.protectLoc !== t && !fx.fortLocs.includes(t) && fx.counterLoc !== t)
          .sort((a, b) => prof.mem.threat[b] - prof.mem.threat[a] || rng() - 0.5);
        for (let i = 0; i < Math.min(2, vul.length) && defBudget > 0; i++) { def[vul[i]] += 1; defBudget--; }
      }
      if (defBudget <= 0) return { def, mode: 'CrownGuard' };

      const mode = DefensiveAllocator.chooseMode(s, pid, prof, fx, defBudget, style, rng);
      const eligible = Array.from({ length: T }, (_, t) => t).filter((t) => fx.protectLoc !== t);
      if (!eligible.length) return { def, mode };

      // Skor tiap petak menggabungkan ancaman nyata, prioritas serangan lawan di memori persisten, dan penalti pengulangan
      const tileScore = (t) => {
        const cardPen = fx.fortLocs.includes(t) || fx.counterLoc === t ? -3.5 : 0;
        const priorBias = prof.mem.prior && prof.mem.prior.attackLocs ? (prof.mem.prior.attackLocs[t] - 0.2) * 3.0 : 0;
        const repPen = AntiRepetition.topLocPenalty(prof, t);
        return prof.mem.threat[t] + priorBias + cardPen - repPen;
      };
      let sorted = eligible.slice().sort((a, b) => tileScore(b) - tileScore(a) || rng() - 0.5);

      if (mode === 'Distributed') {
        const w = Array(T).fill(0);
        eligible.forEach((t) => {
          const pen = fx.fortLocs.includes(t) || fx.counterLoc === t ? 0.25 : 1;
          w[t] = (1 + Math.min(prof.mem.threat[t], 6) * 0.18 + rng() * 0.45) * pen;
        });
        spread(defBudget, w).forEach((v, t) => { def[t] += v; });
        return { def, mode };
      }

      if (mode === 'Mixed' && sorted.length >= 3) {
        const w = Array(T).fill(0);
        const pen0 = fx.fortLocs.includes(sorted[0]) || fx.counterLoc === sorted[0] ? 0.25 : 1;
        w[sorted[0]] = 2.6 * pen0;
        w[sorted[1]] = 1.1;
        w[sorted[2]] = 0.9;
        spread(defBudget, w).forEach((v, t) => { def[t] += v; });
        return { def, mode };
      }

      if ((mode === 'Rotating' || mode === 'Adaptive' || mode === 'Deceptive') && sorted.length >= 2) {
        const prevTop = prof.mem.lastDefArr ? prof.mem.lastDefArr.indexOf(Math.max(...prof.mem.lastDefArr)) : -1;
        const t0 = prof.mem.threat[sorted[0]], t1 = prof.mem.threat[sorted[1]];
        const repeatedHitter = opps.some((o) => prof.mem.opp[o.id] && prof.mem.opp[o.id].repeatTargetHits > 0 && prof.mem.opp[o.id].lastTargets.includes(sorted[0]));
        // Jangan kosongkan petak yang terus-menerus digempur lawan; hanya rotasi jika petak kedua punya ancaman nyata atau petak pertama jarang diserang
        if (prevTop === sorted[0] && !repeatedHitter && (t1 >= Math.max(0.8, t0 * 0.40) || prof.mem.adapt.lastUnusedRate >= 0.65)) {
          sorted = [sorted[1], sorted[0]].concat(sorted.slice(2));
        }
      }

      // Evakuasi / Anti-Umpan: jika petak utama terus diserang dengan kekuatan > defBudget + 1 dan tidak bisa ditahan, jangan beri makan chip besar -> biarkan 1 chip!
      const topThreat = prof.mem.threat[sorted[0]];
      const maxOppAtk = Math.max(0, ...opps.map((o) => (prof.mem.opp[o.id] ? prof.mem.opp[o.id].maxAtkSeen : 0)));
      if (sorted.length >= 2 && maxOppAtk >= defBudget + 3 && topThreat >= defBudget + 2 && prof.mem.defLossStreak >= 1) {
        sorted = sorted.slice(1);   // evakuasi petak yang kalah daya tahan agar lawan hanya mencuri 1 chip!
      }

      const w = Array(T).fill(0);
      const count = mode === 'Concentrated' ? (defBudget >= 8 ? 2 : 1) : (defBudget >= 5 ? (mode === 'Adaptive' || mode === 'ThreatBased' ? 3 : 2) : (defBudget >= 3 ? 2 : 1));
      sorted.slice(0, Math.min(count, sorted.length)).forEach((t, idx) => {
        const pen = fx.fortLocs.includes(t) || fx.counterLoc === t ? 0.2 : 1;
        const mult = idx === 0 ? (mode === 'Concentrated' ? 2.5 : 1.75) : idx === 1 ? 1.25 : 0.9;
        w[t] = mult * (1 + Math.min(prof.mem.threat[t], 8) * 0.15) * pen;
      });
      spread(defBudget, w).forEach((v, t) => { def[t] += v; });
      return { def, mode };
    },
  };

  // ---------- Perencana Utama Sulit ----------
  function planHard(s, pid, prof, rng, spare, T) {
    const pl = s.players[pid], minDef = s.cfg.minDefense;
    const fx = ownEffects(s, pid, prof), act = HC.State.active(s), opps = act.filter((x) => x.id !== pid);
    const maxOpp = Math.max(...opps.map((o) => o.coins)), leader = opps.slice().sort((a, b) => b.coins - a.coins)[0];
    const isLast = s.round >= s.cfg.maxRounds, isQuests = !!s.cfg.quests;
    const amCrown = isQuests && (s.crown || []).includes(pid);
    const pers = prof.personality, ad = prof.mem.adapt;

    const style = AdaptiveStrategy.selectStyle(s, pid, prof, fx, rng);
    const riskTier = RiskManager.selectRiskTier(s, pid, prof, fx, style, opps);
    prof.mem.lastRiskTier = riskTier;

    const surveilAlert = fx.enemySurveil && !fx.hasReversal;
    let atkRatio = (style === 'Aggressive' ? 0.55 : style === 'Defensive' ? 0.28 : 0.42) + pers.atkBias - ad.atkOverreach * 0.14;
    if (s.round <= 2 && prof.cfg.exploration && prof.mem.openingPattern) {
      if (prof.mem.openingPattern === 'AggressiveOpening') atkRatio = Math.max(atkRatio, 0.62);
      else if (prof.mem.openingPattern === 'DefensiveOpening') atkRatio = Math.min(atkRatio, 0.24);
      else if (prof.mem.openingPattern === 'ConcentratedDefense') atkRatio = Math.min(atkRatio, 0.32);
      else if (prof.mem.openingPattern === 'DistributedDefense') atkRatio = Math.min(atkRatio, 0.35);
    }
    atkRatio = clamp(atkRatio + (rng() - 0.5) * 0.08, 0.15, 0.72);
    if (surveilAlert) atkRatio = 1.0;
    else if (fx.hasReversal) atkRatio = 0.82;
    else if (fx.intel) atkRatio = 0.76;
    else if (fx.hasGambit) atkRatio = Math.max(atkRatio, 0.62);
    else if (fx.defAllBonus >= 2) atkRatio = Math.max(atkRatio, 0.55);
    else if (isLast) atkRatio = pl.coins > maxOpp ? 0.20 : 0.74;
    else if (riskTier === 'HIGH') atkRatio = Math.max(atkRatio, 0.58);

    let atkBudget = Math.floor(spare * atkRatio);
    if (!surveilAlert && fx.fadeDue > 0 && !isLast) atkBudget = Math.min(spare, atkBudget + Math.min(fx.fadeDue, 3));
    if (fx.hasPenetration && atkBudget < 2 && spare >= 2) atkBudget = Math.min(spare, 3);
    const cardTargetNeed = Object.keys(fx.atkMods).length;
    if (cardTargetNeed && atkBudget < cardTargetNeed * 2) atkBudget = Math.min(spare, cardTargetNeed * 2);

    const cands = RiskManager.buildCandidates(s, pid, prof, fx, opps, leader, atkBudget, riskTier, rng);
    const atks = [];
    let usedBudget = 0, crownWinsPlanned = 0;
    const perOpp = {};

    const heavy = RiskManager.maybeHighRiskStrike(s, pid, prof, fx, cands, atkBudget, riskTier, spare, rng);
    if (heavy) {
      atks.push(heavy.primary);
      usedBudget += heavy.primary.amount;
      perOpp[heavy.primary.targetId] = 1;
    }

    const maxAtks = surveilAlert ? Math.max(5, opps.length * 2) : fx.hasGambit || fx.hasReversal || (isQuests && spare >= 10) || (isLast && pl.coins <= maxOpp) ? 5 : fx.intel ? 4 : style === 'Aggressive' ? 4 : 3;
    const maxPerOpp = surveilAlert || opps.length === 1 || isQuests || fx.hasGambit || fx.intel ? 5 : 2;
    for (let pass = 0; pass < cands.length && atks.length < maxAtks; pass++) {
      // Pilih dari kandidat teratas ber-EV berdekatan agar pilihan target bervariasi
      const remList = cands.filter((c) => !atks.some((a) => a.targetId === c.o.id && a.territory === c.t) && usedBudget + c.bid <= atkBudget && (perOpp[c.o.id] || 0) < maxPerOpp);
      if (!remList.length) break;
      const c = prof.cfg.antiRepetition && remList.length > 1 ? pickTopControlled(remList, 'ev', 0.45, rng) : remList[0];
      let adjEv = c.ev;
      if (c.isCrown && crownWinsPlanned * s.cfg.crownBonus >= s.cfg.crownMax) adjEv -= s.cfg.crownBonus * 0.7;
      if (amCrown && !surveilAlert && !c.cardBoosted && !fx.intel && !fx.hasGambit && !fx.hasReversal && adjEv < 0.7) break;
      const minEv = surveilAlert || (isLast && pl.coins <= maxOpp) || c.cardBoosted ? -1.5 : (fx.hasReversal ? -0.2 : (riskTier === 'HIGH' ? -0.05 : 0.1));
      if (adjEv < minEv) break;
      atks.push(A(c.o.id, c.t, c.bid));
      usedBudget += c.bid;
      perOpp[c.o.id] = (perOpp[c.o.id] || 0) + 1;
      if (c.isCrown) crownWinsPlanned++;
    }

    prof.mem.pendingPreds = {};
    atks.forEach((a) => {
      const m = cands.find((c) => c.o.id === a.targetId && c.t === a.territory);
      if (m) prof.mem.pendingPreds[a.targetId + ':' + a.territory] = m.estD;
    });

    if (surveilAlert) {
      const def = Array(T).fill(minDef);
      let rem = spare - usedBudget;
      if (rem > 0 && atks.length < 5) {
        for (const c of cands) {
          if (atks.length >= 5 || rem <= 0) break;
          if (atks.some((a) => a.targetId === c.o.id && a.territory === c.t)) continue;
          const b = Math.min(rem, Math.max(1, c.bid));
          atks.push(A(c.o.id, c.t, b));
          usedBudget += b; rem -= b;
        }
      }
      if (!atks.length && rem > 0) {
        const tgt = opps.find((o) => fx.surveilSuspects.has(o.id)) || leader;
        atks.push(A(tgt.id, Math.floor(rng() * T), rem)); rem = 0;
      }
      for (let i = 0; rem > 0; i++) { atks[i % atks.length].amount += 1; rem--; }
      prof.mem.lastDefArr = def.slice();
      AntiRepetition.recordDecision(prof, def, atks, 'SurveillanceCounter', style, riskTier, spare);
      return { def, atks };
    }

    let remAtk = atkBudget - usedBudget;
    if (remAtk > 0 && atks.length && !fx.intel && !fx.hasGambit) {
      for (let i = 0; i < atks.length && remAtk > 0; i++) {
        const oppObj = prof.mem.opp[atks[i].targetId];
        const safeTopUp = isSpreader(prof, atks[i].targetId) && (!oppObj || (oppObj.confidence >= 0.48 && oppObj.profile.Baiting < 0.45));
        if (safeTopUp || fx.hasReversal || (isLast && pl.coins <= maxOpp)) {
          atks[i].amount += 1; usedBudget += 1; remAtk -= 1;
        }
      }
    }

    const defBudget = Math.max(0, spare - usedBudget);
    const defRes = DefensiveAllocator.allocate(s, pid, prof, fx, defBudget, style, rng);
    prof.mem.lastDefArr = defRes.def.slice();
    AntiRepetition.recordDecision(prof, defRes.def, atks, defRes.mode, style, riskTier, spare);
    return { def: defRes.def, atks };
  }

  // ---------- Profil per NPC, Attach & Observe ----------
  function profile(level, rng, opts, personality) {
    const strat = level === 'easy' ? 'Random' : level === 'hard' ? 'Balanced' : ['Aggressive', 'Defensive', 'Balanced'][Math.floor(rng() * 3)];
    const ab = (opts && opts.ablation) || {};
    const cfg = {
      personality: ab.personality !== false,
      exploration: ab.exploration !== false,
      analyzer: ab.analyzer !== false,
      changeDetector: ab.changeDetector !== false,
      psychology: ab.psychology !== false,
      adaptiveStrategy: ab.adaptiveStrategy !== false,
      highRisk: ab.highRisk !== false,
      antiExploit: ab.antiExploit !== false,
      antiRepetition: ab.antiRepetition !== false,
      failureAdapt: ab.failureAdapt !== false,
      collective: ab.collective !== false,
      persistent: opts && opts.persistent != null ? !!opts.persistent : false,
    };
    // Prior: satu per kursi manusia bila profileIds tersedia; mem.prior (umum) hanya diisi jika tepat satu manusia punya profil.
    const priors = level === 'hard' && cfg.persistent ? PersistentMemory.loadPriors(opts) : null;
    const prior = priors ? (Object.keys(priors).length === 1 && Object.keys(opts.profileIds).length === 1 ? priors[Object.keys(priors)[0]] : null) : (level === 'hard' && cfg.persistent ? PersistentMemory.loadPrior(opts) : null);
    return {
      level, strat, hint: null, cfg, opts: opts || {},
      personality: personality || PERSONALITIES.Neutral,
      mem: {
        def: {}, defMeta: {}, threat: [], by: {}, opp: {}, omniUsed: {},
        prior, priors, openingPattern: null, explorationRate: 0.65, explorationBoost: 0,
        styleState: { current: 'Balanced', holdRounds: 0 },
        eval: { hits: 0, total: 0, avgErr: 1.5 }, pendingPreds: {},
        atkLossStreak: 0, defLossStreak: 0, recentFailLocs: {}, lastDefArr: null,
        lastRiskTier: 'MEDIUM',
        antiRep: { defModes: [], topDefLocs: [], botDefLocs: [], defSigs: [], atkRatios: [], atkCounts: [], atkTargets: [], riskTiers: [], styles: [] },
        adapt: { concPenalty: 0, distPenalty: 0, atkOverreach: 0, highRiskCooldown: 0, lastUnusedRate: 0, lastDefNet: 0, cardWasteCount: 0 },
      },
    };
  }

  function attach(s, seats, rng, opts) {
    rng = rng || Math.random;
    opts = opts || {};
    const hasHuman = seats.some((t) => t === 'human');
    const effOpts = Object.assign({ persistent: hasHuman && !!HC.NPCMemory }, opts);
    s.npc = {};
    s.npcShared = { round: 0, oppPublic: {} };
    s._npcOpts = effOpts;
    const usedPersonalities = new Set();
    seats.forEach((t, id) => {
      if (LEVELS[t]) {
        const pers = t === 'hard' ? PersonalitySystem.assign(s, id, usedPersonalities, rng, effOpts) : PERSONALITIES.Neutral;
        const prof = profile(t, rng, effOpts, pers);
        prof.mem.threat = Array(s.cfg.territories).fill(0);
        if (t === 'hard') {
          const st0 = StrategicExploration.chooseInitialStyle(s, prof, rng);
          prof.strat = st0;
          prof.mem.styleState.current = st0;
          prof.mem.openingPattern = StrategicExploration.pickOpeningPattern(s, prof, st0, s.players[id].coins - s.cfg.territories * s.cfg.minDefense, rng);
        }
        s.npc[id] = prof;
      }
    });
    return s;
  }
  // Prior untuk satu lawan: dengan profileIds hanya kursi manusia pemilik profil itu yang mendapat prior; tanpa itu, jalur lama (satu prior).
  const priorFor = (prof, oid) => (prof.mem.priors ? (prof.mem.priors[oid] || null) : prof.mem.prior);
  const isNpc = (s, id) => !!(s.npc && s.npc[id]);
  const humans = (s) => HC.State.active(s).filter((p) => !isNpc(s, p.id));
  const levelOf = (s, id) => (isNpc(s, id) ? s.npc[id].level : null);

  function finishMatch(s) {
    if (!s || !s.npc || s._npcSaved) return null;
    s._npcSaved = true;
    let res = null;
    Object.keys(s.npc).forEach((k) => {
      const id = Number(k), prof = s.npc[id];
      if (prof.level === 'hard' && prof.cfg.persistent) {
        const saved = PersistentMemory.saveMatch(s, id, prof, s._npcOpts);
        if (saved) res = saved;
      }
    });
    return res;
  }

  function observe(s) {
    if (!s.npc || !s.result) return;
    CollectiveIntelligence.updateShared(s);
    const floor = s.cfg.territories * s.cfg.minDefense, T = s.cfg.territories;
    const actAtStart = s.players.filter((p) => s.result.afterCards[p.id] != null && (!p.eliminated || (s.result.eliminated || []).includes(p.id)));
    const topCoins = actAtStart.length ? Math.max(...actAtStart.map((p) => s.result.afterCards[p.id] || 0)) : 20;
    const crownSet = new Set(s.crown || []);

    Object.keys(s.npc).forEach((k) => {
      const id = Number(k), prof = s.npc[id];
      if (prof.level !== 'hard') return;
      prof.mem.threat = prof.mem.threat.map((v) => v * 0.55);
      Object.keys(prof.mem.by).forEach((oid) => { prof.mem.by[oid] *= 0.75; });
      Object.keys(prof.mem.recentFailLocs).forEach((fk) => { prof.mem.recentFailLocs[fk] *= 0.5; if (prof.mem.recentFailLocs[fk] < 0.2) delete prof.mem.recentFailLocs[fk]; });

      const omniRows = HC.Cards.omniCards(s, id);
      if (omniRows) {
        omniRows.forEach((r) => {
          prof.mem.omniUsed[r.playerId] = r.cards.filter((c) => c.status === 'USED').map((c) => c.id);
        });
      }

      const tileObsByOpp = {};
      const myBattles = s.result.battles.filter((b) => b.participants.some((x) => x.playerId === id));
      myBattles.forEach((b) => {
        const t = b.territory, def = b.participants.find((x) => x.role === 'defense');
        if (b.defenderId !== id) {
          const dId = b.defenderId, key = dId + ':' + t, old = prof.mem.def[key];
          const preCoins = s.result.afterCards && s.result.afterCards[dId] != null ? s.result.afterCards[dId] : s.players[dId].coins;
          if (prof.cfg.antiExploit && prof.mem.pendingPreds && prof.mem.pendingPreds[key] != null) {
            const err = Math.abs(def.base - prof.mem.pendingPreds[key]);
            prof.mem.eval.total++;
            if (err <= 1.5) prof.mem.eval.hits++;
            prof.mem.eval.avgErr = prof.mem.eval.avgErr * 0.75 + err * 0.25;
            if (err >= 3.5 && prof.mem.opp[dId]) {
              prof.mem.opp[dId].confidence = clamp(prof.mem.opp[dId].confidence - 0.16, 0.15, 0.92);
              prof.mem.explorationBoost = Math.max(prof.mem.explorationBoost, 0.18);
            }
          }
          prof.mem.def[key] = old == null ? def.base : Math.round(old * 0.35 + def.base * 0.65);
          prof.mem.defMeta[key] = { base: def.base, round: s.round, oppCoins: Math.max(floor + 1, preCoins), won: b.winners.includes(id), reliability: 1.0, wasAttackedLastRound: true };
          (tileObsByOpp[dId] = tileObsByOpp[dId] || {})[t] = def.base;
          if (def.notes) def.notes.forEach((n) => { if (n.ownerId === dId && prof.mem.opp[dId]) prof.mem.opp[dId].defCardsSeen++; });
          if (def.protection && prof.mem.opp[dId]) prof.mem.opp[dId].defCardsSeen++;
        } else {
          const atks = b.participants.filter((x) => x.role === 'attack');
          prof.mem.threat[t] += Math.max(0, ...atks.map((x) => x.base));
          atks.forEach((x) => {
            prof.mem.by[x.playerId] = (prof.mem.by[x.playerId] || 0) + 1 + x.base * 0.15;
            const o = BehaviorAnalyzer.ensureOpp(prof, x.playerId, T, priorFor(prof, x.playerId));
            o.atkSum += x.base; o.atkSamples++;
            o.atkLocFreq[t] = (o.atkLocFreq[t] || 0) + 1;
            if (x.base > o.maxAtkSeen) o.maxAtkSeen = x.base;
            if (x.base >= 5) o.singleBigAtk++; else if (x.base <= 2) o.multiSmallAtk++;
            if (x.notes && x.notes.some((n) => n.ownerId === x.playerId)) o.offCardsSeen++;
          });
        }
      });

      // Serap observasi publik dari Collective Intelligence (NPC lain) untuk lawan yang belum terlihat langsung di ronde ini
      if (prof.cfg.collective && s.npcShared) {
        Object.entries(s.npcShared.oppPublic).forEach(([oidStr, pub]) => {
          const oid = Number(oidStr);
          if (oid === id) return;
          Object.entries(pub.tiles).forEach(([tStr, tm]) => {
            const t = Number(tStr);
            if (tm.round === s.round && !(tileObsByOpp[oid] && tileObsByOpp[oid][t] != null)) {
              (tileObsByOpp[oid] = tileObsByOpp[oid] || {})[t] = tm.base;
              prof.mem.def[oid + ':' + t] = tm.base;
            }
          });
        });
      }

      if (prof.cfg.analyzer) {
        s.players.forEach((p) => {
          if (p.id === id) return;
          const sn = s.result.snap && s.result.snap[p.id];
          if (!sn) return;
          const o = BehaviorAnalyzer.ensureOpp(prof, p.id, T, priorFor(prof, p.id));
          const pre = s.result.afterCards[p.id] != null ? s.result.afterCards[p.id] : p.coins;
          const sp = Math.max(1, pre - floor);
          const totDef = HC.Allocation.sum(sn.defense), totAtk = HC.Allocation.sum(sn.attacks.map((a) => a.amount));
          const defShare = clamp((totDef - floor) / sp, 0, 1), atkShare = clamp(totAtk / sp, 0, 1);
          o.roundsSeen++;
          o.avgDefShare = o.avgDefShare * 0.65 + defShare * 0.35;
          o.avgAtkShare = o.avgAtkShare * 0.65 + atkShare * 0.35;
          if (totAtk > 0) o.atkRounds++;

          const myHitByP = myBattles.filter((b) => b.defenderId === id && b.participants.some((x) => x.playerId === p.id && x.role === 'attack'));
          if (myHitByP.length) {
            o.targetLeaderTotal++; if (s.result.afterCards[id] === topCoins) o.targetLeaderHits++;
            o.targetCrownTotal++; if (crownSet.has(id)) { o.targetCrownHits++; o.targetCrownRate = o.targetCrownRate * 0.7 + 0.3; }
            const tgtsNow = myHitByP.map((b) => b.territory);
            if (o.lastTargets.length) {
              o.repeatTargetTotal++;
              if (tgtsNow.some((t) => o.lastTargets.includes(t))) o.repeatTargetHits++;
            }
            o.lastTargets = tgtsNow;
          } else if (totAtk > 0 && crownSet.size && !crownSet.has(p.id)) {
            o.targetCrownTotal++;
            o.targetCrownRate = o.targetCrownRate * 0.85;
          }

          const tObs = tileObsByOpp[p.id] || {};
          Object.entries(tObs).forEach(([tStr, base]) => {
            const t = Number(tStr);
            const ratio = clamp((base - s.cfg.minDefense) / sp, 0, 0.5);
            o.defRatio = o.defSamples ? o.defRatio * 0.6 + ratio * 0.4 : ratio;
            o.defSamples++;
            if (base <= s.cfg.minDefense) { o.lowCount++; o.locLow[t]++; }
            else if (base <= 4) { o.midCount++; if (base >= 3) o.locHigh[t] += 0.5; }
            else { o.highCount++; o.locHigh[t] += 1; }
          });

          const newRec = { round: s.round, defShare, atkShare, spare: sp, tiles: tObs };
          o.history.push(newRec);
          if (o.history.length > 10) o.history.shift();
          if (prof.cfg.changeDetector) ChangeDetector.detectAndAdapt(s, prof, o, p.id, newRec, tObs);
          if (prof.cfg.psychology) PsychologyModel.updateBait(prof, o, p.id, tObs, s);
          o.lastDelta = (s.result.deltas && s.result.deltas[p.id]) || 0;
          BehaviorAnalyzer.recomputeProfile(o);
        });
      }

      FailureAdaptation.evaluateRound(s, prof, id, myBattles);
      StrategicExploration.updateExploration(prof);
      prof.mem.pendingPreds = {};
    });
  }

  function plan(s, pid, rng) {
    const prof = s.npc[pid], T = s.cfg.territories, floor = T * s.cfg.minDefense, spare = s.players[pid].coins - floor;
    const empty = { def: Array(T).fill(s.cfg.minDefense), atks: [] };
    if (spare <= 0 || HC.State.active(s).length < 2) return empty;
    if (prof.level === 'easy') return planEasy(s, pid, rng, spare, T);
    if (prof.level === 'normal') return planNormal(s, pid, prof, rng, spare, T);
    return planHard(s, pid, prof, rng, spare, T);
  }

  function act(s, pid, rng) {
    rng = rng || Math.random;
    const prof = s.npc && s.npc[pid];
    if (!prof) throw new Error('Pemain ' + pid + ' bukan NPC.');
    const d = s.decisions[pid], T = s.cfg.territories, p = plan(s, pid, rng);
    d.defense = p.def;
    // Aturan: satu lokasi lawan hanya boleh diserang sekali -> serangan ke petak yang sama digabung (total chip tetap).
    const merged = new Map();
    p.atks.filter((a) => a.amount > 0).forEach((a) => { const k = a.targetId + ':' + a.territory; if (merged.has(k)) merged.get(k).amount += a.amount; else merged.set(k, Object.assign({}, a)); });
    d.attacks = Array.from(merged.values());
    if (!HC.State.check(s, pid).valid) { d.defense = Array(T).fill(s.cfg.minDefense); d.attacks = []; }
    prof.hint = null;
    return HC.State.lock(s, pid);
  }

  function autoplay(s, rng) {
    rng = rng || Math.random;
    let g = 0;
    while (s.phase !== 'over' && g++ < 2000) {
      if (humans(s).length) throw new Error('Masih ada pemain manusia yang aktif.');
      if (s.phase === 'card') { s.cardPhase.order.forEach((id) => playCards(s, id, rng)); HC.Round.finishCardPhase(s, rng); }
      else if (s.phase === 'allocation') {
        s.allocOrder.forEach((id) => act(s, id, rng));
        HC.Round.resolve(s, rng); observe(s); s.phase = 'summary'; HC.Round.next(s, rng);
      } else { s.phase = 'summary'; HC.Round.next(s, rng); }
    }
    if (s.phase === 'over') finishMatch(s);
    return s;
  }

  function diagnostics(s, pid) {
    const prof = s && s.npc && s.npc[pid];
    if (!prof) return null;
    return {
      level: prof.level,
      personality: prof.personality.id,
      style: prof.mem.styleState.current,
      openingPattern: prof.mem.openingPattern,
      riskTier: prof.mem.lastRiskTier,
      explorationRate: prof.mem.explorationRate,
      eval: Object.assign({}, prof.mem.eval),
      antiRep: Object.assign({}, prof.mem.antiRep),
      adapt: Object.assign({}, prof.mem.adapt),
      sharedCount: s.npcShared ? Object.keys(s.npcShared.oppPublic).length : 0,
      opponents: Object.fromEntries(Object.entries(prof.mem.opp).map(([k, o]) => [k, {
        roundsSeen: o.roundsSeen, confidence: o.confidence, shiftEvents: o.shiftEvents, baitScore: o.baitScore, profile: Object.assign({}, o.profile),
      }])),
      hasPrior: !!prof.mem.prior,
    };
  }

  HC.NPC = { LEVELS, NAMES, PERSONALITIES, attach, isNpc, humans, levelOf, playCards, act, observe, autoplay, finishMatch, diagnostics, pickBotName, markNamesUsed, usedNames: readUsedNames, resetUsedNames };
})(globalThis.HC);
