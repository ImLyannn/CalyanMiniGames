globalThis.HC = globalThis.HC || {};
// State permainan + operasi keputusan pemain. Tanpa DOM.
(function (HC) {
  function create(names, overrides, rng) {
    const cfg = HC.modeCfg((overrides || {}).mode, overrides);
    rng = rng || Math.random;
    return {
      cfg, round: 0, phase: 'setup', result: null,
      players: names.map((name, id) => ({ id, name, coins: cfg.startCoins, eliminated: false, cards: [] })),
      startTotal: cfg.startCoins * names.length, created: 0, ledger: [], temps: [], unfaded: 0,
      decisions: {}, history: [], boosts: [], effects: [], modifiers: [], roundCards: [],
      roundStart: {}, cardDelta: {}, claimed: [], lastAlloc: [], omniActive: {}, allocOrder: [], cardPhase: null,
      // urutan tier kartu (acak per game, SAMA untuk semua pemain): pembagian ke-1/2/3 memberi tier ini kepada semua pemain
      tierOrder: HC.Battle.shuffle([1, 2, 3], rng),
      intel: {}, surveil: [], crown: [], incomeRound: 0,
    };
  }

  const active = (s) => s.players.filter((p) => !p.eliminated);

  function edit(s, id, fn) {
    const d = s.decisions[id];
    if (s.phase !== 'allocation' || !d || d.locked) throw new Error('Keputusan sudah dikunci.');
    fn(d);
  }
  const setDefense = (s, id, t, v) => edit(s, id, (d) => (d.defense[t] = v));
  const opponentIds = (s, id) => active(s).filter((p) => p.id !== id).map((p) => p.id);
  // Serangan baru mengisi petak kosong pertama: lawan pertama lokasi A, lalu lokasi B, dst., baru lawan berikutnya.
  // Mengembalikan false jika semua petak lawan sudah diserang (tidak ada yang bisa ditambah).
  function addAttack(s, id) {
    const slot = HC.Allocation.freeSlot(s.decisions[id], opponentIds(s, id), s.cfg);
    if (!slot) return false;
    edit(s, id, (d) => d.attacks.push({ targetId: slot.targetId, territory: slot.territory, amount: 1 }));
    return true;
  }
  // Ubah serangan. Jika lawan/lokasi baru sudah dipakai serangan lain, perubahan ditolak (mengembalikan false);
  // ganti lawan otomatis pindah ke lokasi kosong pertama milik lawan itu.
  function updateAttack(s, id, i, patch) {
    let applied = true;
    edit(s, id, (d) => {
      const cur = d.attacks[i], next = Object.assign({}, patch);
      const tid = next.targetId != null ? next.targetId : cur.targetId;
      const terr = next.territory != null ? next.territory : cur.territory;
      if ((next.targetId != null || next.territory != null) && HC.Allocation.isTaken(d, tid, terr, i)) {
        const alt = next.territory == null ? HC.Allocation.freeSlot(d, [tid], s.cfg, i, tid) : null;
        if (!alt) { applied = false; return; }
        next.territory = alt.territory;
      }
      Object.assign(cur, next);
    });
    return applied;
  }
  const removeAttack = (s, id, i) => edit(s, id, (d) => d.attacks.splice(i, 1));
  const check = (s, id) => HC.Allocation.validate(s.players[id], s.decisions[id], s.players, s.cfg);

  function lock(s, id) {
    const v = check(s, id);
    if (v.valid) edit(s, id, (d) => (d.locked = true));
    return v;
  }
  const allLocked = (s) => active(s).every((p) => s.decisions[p.id].locked);

  function ranking(s) { return s.players.slice().sort((a, b) => b.coins - a.coins); }
  function winners(s) { const r = ranking(s); return r.filter((p) => p.coins === r[0].coins); }

  HC.State = { create, active, setDefense, addAttack, updateAttack, removeAttack, check, lock, allLocked, ranking, winners };
})(globalThis.HC);
