globalThis.HC = globalThis.HC || {};
// Penyimpanan memori NPC jangka panjang (lintas pertandingan) berbasis Local Storage.
// Aman di lingkungan tanpa DOM/localStorage (mis. simulasi Node) dan tahan terhadap data rusak/usang.
(function (HC) {
  const KEY = 'hc.npc.memory.v1';
  const VERSION = 1;
  const MAX_BYTES = 8192;
  const MAX_PROFILES = 8;
  const PROFILE_TTL_MS = 60 * 24 * 3600 * 1000;   // profil yang 60 hari tidak diperbarui dianggap tidak relevan lagi
  const clamp = (n, lo, hi) => Math.min(Math.max(Number(n) || 0, lo), hi);

  function defaultProfile() {
    return {
      matchesObserved: 0,
      aggression: 0.4,
      avgDefShare: 0.55,
      avgAtkShare: 0.35,
      heavyAttackTendency: 0.25,
      defenseConcentration: 0.5,
      defenseDistribution: 0.5,
      adaptationRate: 0.3,
      crownTargeting: 0.4,
      baitTendency: 0.2,
      predictionAccuracy: 0.5,
      favLocs: [0.2, 0.2, 0.2, 0.2, 0.2],
      attackLocs: [0.2, 0.2, 0.2, 0.2, 0.2],
      npcOutcomes: {},
      lastUpdated: 0,
    };
  }

  function normArr5(rawArr) {
    if (!Array.isArray(rawArr) || rawArr.length !== 5) return [0.2, 0.2, 0.2, 0.2, 0.2];
    const arr = rawArr.map((v) => Math.max(0.01, Number(v) || 0.2));
    const sum = arr.reduce((a, b) => a + b, 0) || 1;
    return arr.map((v) => Number((v / sum).toFixed(4)));
  }

  function sanitizeProfile(raw) {
    const d = defaultProfile();
    if (!raw || typeof raw !== 'object') return d;
    d.matchesObserved = Math.max(0, Math.min(10000, Math.floor(Number(raw.matchesObserved) || 0)));
    d.aggression = clamp(raw.aggression != null ? raw.aggression : d.aggression, 0, 1);
    d.avgDefShare = clamp(raw.avgDefShare != null ? raw.avgDefShare : d.avgDefShare, 0, 1);
    d.avgAtkShare = clamp(raw.avgAtkShare != null ? raw.avgAtkShare : d.avgAtkShare, 0, 1);
    d.heavyAttackTendency = clamp(raw.heavyAttackTendency != null ? raw.heavyAttackTendency : d.heavyAttackTendency, 0, 1);
    d.defenseConcentration = clamp(raw.defenseConcentration != null ? raw.defenseConcentration : d.defenseConcentration, 0, 1);
    d.defenseDistribution = clamp(raw.defenseDistribution != null ? raw.defenseDistribution : d.defenseDistribution, 0, 1);
    d.adaptationRate = clamp(raw.adaptationRate != null ? raw.adaptationRate : d.adaptationRate, 0, 1);
    d.crownTargeting = clamp(raw.crownTargeting != null ? raw.crownTargeting : d.crownTargeting, 0, 1);
    d.baitTendency = clamp(raw.baitTendency != null ? raw.baitTendency : d.baitTendency, 0, 1);
    d.predictionAccuracy = clamp(raw.predictionAccuracy != null ? raw.predictionAccuracy : d.predictionAccuracy, 0, 1);
    d.lastUpdated = Math.max(0, Math.floor(Number(raw.lastUpdated) || 0));
    d.favLocs = normArr5(raw.favLocs);
    d.attackLocs = normArr5(raw.attackLocs);
    if (raw.npcOutcomes && typeof raw.npcOutcomes === 'object') {
      Object.keys(raw.npcOutcomes).slice(0, 8).forEach((k) => {
        const v = raw.npcOutcomes[k];
        if (v && typeof v === 'object') {
          d.npcOutcomes[String(k).slice(0, 24)] = {
            games: Math.max(0, Math.min(10000, Math.floor(Number(v.games) || 0))),
            wins: Math.max(0, Math.min(10000, Math.floor(Number(v.wins) || 0))),
          };
        }
      });
    }
    return d;
  }

  function getStorage(custom) {
    if (custom) return custom;
    try { return globalThis.localStorage || null; } catch (e) { return null; }
  }

  function load(customStorage) {
    const st = getStorage(customStorage);
    const empty = { version: VERSION, players: {} };
    if (!st || typeof st.getItem !== 'function') return empty;
    try {
      const raw = st.getItem(KEY);
      if (!raw || typeof raw !== 'string' || raw.length > MAX_BYTES) return empty;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== VERSION || !parsed.players || typeof parsed.players !== 'object') return empty;
      const out = { version: VERSION, players: {} };
      Object.keys(parsed.players).slice(0, MAX_PROFILES).forEach((k) => {
        out.players[String(k).slice(0, 32)] = sanitizeProfile(parsed.players[k]);
      });
      return out;
    } catch (e) {
      return empty;
    }
  }

  function save(data, customStorage) {
    const st = getStorage(customStorage);
    if (!st || typeof st.setItem !== 'function') return false;
    try {
      const out = { version: VERSION, players: {} };
      const keys = Object.keys((data && data.players) || {})
        .sort((a, b) => ((data.players[b] && data.players[b].lastUpdated) || 0) - ((data.players[a] && data.players[a].lastUpdated) || 0))
        .slice(0, MAX_PROFILES);
      keys.forEach((k) => { out.players[String(k).slice(0, 32)] = sanitizeProfile(data.players[k]); });
      let json = JSON.stringify(out);
      if (json.length > MAX_BYTES) {
        const k0 = keys[0];
        json = JSON.stringify({ version: VERSION, players: k0 ? { [k0]: out.players[k0] } : {} });
      }
      st.setItem(KEY, json);
      return true;
    } catch (e) {
      return false;
    }
  }

  function getProfile(profileId, customStorage) {
    const id = String(profileId || 'localProfile').slice(0, 32);
    const data = load(customStorage);
    return sanitizeProfile(data.players[id]);
  }

  function mixArr5(prevArr, rawArr, alpha) {
    if (!Array.isArray(rawArr) || rawArr.length !== 5) return prevArr.slice();
    const sSum = rawArr.reduce((a, b) => a + Math.max(0, Number(b) || 0), 0);
    if (sSum <= 0) return prevArr.slice();
    const norm = rawArr.map((v) => Math.max(0, Number(v) || 0) / sSum);
    const mixed = prevArr.map((oldV, i) => Math.max(0.01, oldV * (1 - alpha) + norm[i] * alpha));
    const mSum = mixed.reduce((a, b) => a + b, 0);
    return mixed.map((v) => Number((v / mSum).toFixed(4)));
  }

  // Perbarui ringkasan statistik dengan peluruhan data lama (bobot pertandingan terbaru >= 0.28).
  function recordMatch(summary, profileId, customStorage, nowMs) {
    if (!summary || typeof summary !== 'object') return null;
    const id = String(profileId || 'localProfile').slice(0, 32);
    const data = load(customStorage);
    const prev = sanitizeProfile(data.players[id]);
    const n = prev.matchesObserved;
    const alpha = Math.max(0.28, 1 / (n + 1));
    const mix = (oldVal, newVal) => (newVal == null ? oldVal : Number((oldVal * (1 - alpha) + clamp(newVal, 0, 1) * alpha).toFixed(4)));

    const next = {
      matchesObserved: Math.min(10000, n + 1),
      aggression: mix(prev.aggression, summary.aggression),
      avgDefShare: mix(prev.avgDefShare, summary.avgDefShare),
      avgAtkShare: mix(prev.avgAtkShare, summary.avgAtkShare),
      heavyAttackTendency: mix(prev.heavyAttackTendency, summary.heavyAttackTendency),
      defenseConcentration: mix(prev.defenseConcentration, summary.defenseConcentration),
      defenseDistribution: mix(prev.defenseDistribution, summary.defenseDistribution),
      adaptationRate: mix(prev.adaptationRate, summary.adaptationRate),
      crownTargeting: mix(prev.crownTargeting, summary.crownTargeting),
      baitTendency: mix(prev.baitTendency, summary.baitTendency),
      predictionAccuracy: mix(prev.predictionAccuracy, summary.predictionAccuracy),
      favLocs: mixArr5(prev.favLocs, summary.favLocs, alpha),
      attackLocs: mixArr5(prev.attackLocs, summary.attackLocs, alpha),
      npcOutcomes: Object.assign({}, prev.npcOutcomes),
      lastUpdated: nowMs != null ? nowMs : Date.now(),
    };
    if (summary.npcArchetype) {
      const ak = String(summary.npcArchetype).slice(0, 24);
      const cur = next.npcOutcomes[ak] || { games: 0, wins: 0 };
      next.npcOutcomes[ak] = { games: cur.games + 1, wins: cur.wins + (summary.npcWon ? 1 : 0) };
    }
    data.players[id] = next;
    save(data, customStorage);
    return next;
  }

  // Hapus profil pemain yang sudah tidak relevan (lama tidak diperbarui), kecuali id di keepIds (mis. pemain yang masih ada di 5 history terakhir).
  // Mengembalikan jumlah profil yang dihapus.
  function prune(keepIds, customStorage, nowMs) {
    const st = getStorage(customStorage);
    if (!st || typeof st.getItem !== 'function' || typeof st.setItem !== 'function') return 0;
    const data = load(st), keep = new Set(keepIds || []), now = nowMs != null ? nowMs : Date.now();
    let removed = 0;
    Object.keys(data.players).forEach((k) => {
      const p = data.players[k];
      if ((!p.lastUpdated || now - p.lastUpdated > PROFILE_TTL_MS) && !keep.has(k)) { delete data.players[k]; removed++; }
    });
    if (removed) save(data, st);
    return removed;
  }

  function reset(customStorage) {
    const st = getStorage(customStorage);
    if (!st) return false;
    try {
      if (typeof st.removeItem === 'function') st.removeItem(KEY);
      else if (typeof st.setItem === 'function') st.setItem(KEY, JSON.stringify({ version: VERSION, players: {} }));
      return true;
    } catch (e) {
      return false;
    }
  }

  HC.NPCMemory = { KEY, VERSION, MAX_BYTES, PROFILE_TTL_MS, defaultProfile, load, save, getProfile, recordMatch, prune, reset };
})(globalThis.HC);
