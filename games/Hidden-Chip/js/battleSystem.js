globalThis.HC = globalThis.HC || {};
// Highest Bid Wins. Kekuatan = chip dasar + bonus - penalti. Hanya chip dasar yang berpindah.
(function (HC) {
  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // parts[]: { playerId, base, power, protected (chip dasar tidak hilang jika kalah), guaranteed (pasti menang) }
  function resolveBattle(parts, rng) {
    const forced = parts.find((p) => p.guaranteed);
    const max = Math.max(...parts.map((p) => p.power));
    const winners = forced ? [forced] : parts.filter((p) => p.power === max);
    const losers = parts.filter((p) => !winners.includes(p));
    const prize = losers.reduce((s, p) => s + (p.protected ? 0 : p.base), 0);
    const share = Math.floor(prize / winners.length);
    const remainder = prize % winners.length;
    const extra = shuffle(winners.map((w) => w.playerId), rng).slice(0, remainder); // gacha sisa
    return { winners: winners.map((w) => w.playerId), losers: losers.map((l) => l.playerId), prize, share, extra };
  }

  function resolveRound(players, decisions, mods, rng) {
    rng = rng || Math.random;
    mods = mods || [];
    const groups = {};
    players.filter((p) => !p.eliminated).forEach((att) => {
      decisions[att.id].attacks.forEach((a) => {
        const key = a.targetId + ':' + a.territory;
        if (!groups[key]) groups[key] = { defenderId: a.targetId, territory: a.territory, bids: {} };
        groups[key].bids[att.id] = (groups[key].bids[att.id] || 0) + a.amount; // serangan sama digabung
      });
    });

    const find = (kind, f) => mods.filter((m) => m.kind === kind && f(m));
    const deltas = {};
    players.forEach((p) => (deltas[p.id] = 0));
    const note = (m, value, o) => Object.assign({ name: m.name, value, cardId: m.cardId, ownerId: m.playerId, kind: m.kind }, o); // jejak untuk Battle Report

    const battles = Object.values(groups)
      .sort((a, b) => a.defenderId - b.defenderId || a.territory - b.territory)
      .map((g) => {
        const t = g.territory, def = g.defenderId, bids = g.bids;
        const attackers = Object.keys(bids).map(Number);            // pemain berbeda yang menyerang lokasi ini
        const attacking = (id) => attackers.includes(id);
        const used = [];                                              // modifier yang benar-benar dipakai (setiap modifier tepat sekali per peserta)

        // --- pertahanan: bonus dan penalti
        const bonuses = [].concat(
          find('defBonus', (m) => m.playerId === def && m.loc === t),
          find('defBonusAll', (m) => m.playerId === def),
          find('counter', (m) => m.playerId === def && m.loc === t),
        ).map((m) => {
          if (m.kind !== 'counter') return { m, value: m.value, detail: null };
          const n = Math.min(attackers.length, m.cap || 3);   // Counter Attack: +extra per penyerang (pemain berbeda), maks. cap penyerang
          return { m, value: m.value + (m.extra || 0) * n, detail: { base: m.value, each: m.extra || 0, n, attackers: attackers.length } };
        });
        const penalties = [].concat(
          find('defPenalty', (m) => m.targetPlayerId === def && m.loc === t),
          find('defPenaltyIfAttacking', (m) => m.targetPlayerId === def && m.loc === t && attacking(m.playerId)),
          find('gambit', (m) => m.playerId !== def && attacking(m.playerId)),
        ).map((m) => ({ m, value: m.value }));
        const base = decisions[def].defense[t];
        const bonus = bonuses.reduce((s, b) => s + b.value, 0), penalty = penalties.reduce((s, b) => s + b.value, 0);
        const prot = find('protect', (m) => m.playerId === def && m.loc === t);
        const parts = [{ playerId: def, role: 'defense', base, bonus, penalty, power: Math.max(0, base + bonus - penalty), protected: false, guaranteed: prot.length > 0,
          notes: bonuses.map((b) => note(b.m, b.value, b.detail ? { detail: b.detail } : null)).concat(penalties.map((b) => note(b.m, -b.value))),
          raw: base + bonus - penalty, protection: prot.length ? { cardId: prot[0].cardId, ownerId: prot[0].playerId, name: prot[0].name } : null, reversal: null }];
        bonuses.concat(penalties).forEach((b) => used.push(b.m));
        prot.forEach((m) => used.push(m));

        // --- serangan: bonus dan penalti per penyerang
        attackers.forEach((id) => {
          const ab = find('atkBonus', (m) => m.playerId === id && m.targetPlayerId === def && m.loc === t);
          const ap = [].concat(
            find('atkPenalty', (m) => m.targetPlayerId === def && m.loc === t && m.playerId !== id),   // Sabotage: pengguna tidak terkena
            find('gambit', (m) => m.playerId !== id && attacking(m.playerId)),                          // Penetration: pengguna tidak terkena
          );
          const b = ab.reduce((s, m) => s + m.value, 0), pen = ap.reduce((s, m) => s + m.value, 0);
          ab.concat(ap).forEach((m) => used.push(m));
          parts.push({ playerId: id, role: 'attack', base: bids[id], bonus: b, penalty: pen, power: Math.max(0, bids[id] + b - pen), protected: false, guaranteed: false,
            notes: ab.map((m) => note(m, m.value)).concat(ap.map((m) => note(m, -m.value))), raw: bids[id] + b - pen, protection: null, reversal: null });
        });

        // --- Time Manipulation: chip dasar pemakai tidak hilang jika kalah (menyerang maupun bertahan). Hasil pertarungan tidak berubah.
        find('reversal', (m) => parts.some((p) => p.playerId === m.playerId)).forEach((m) => {
          parts.filter((p) => p.playerId === m.playerId).forEach((p) => { p.protected = true; p.reversal = { cardId: m.cardId, ownerId: m.playerId, name: m.name }; });
          used.push(m);
        });

        const natural = prot.length ? resolveBattle(parts.map((p) => Object.assign({}, p, { guaranteed: false })), () => 0) : null;
        const r = resolveBattle(parts, rng);
        const shielded = parts.filter((p) => p.protected && r.losers.includes(p.playerId)).reduce((s, p) => s + p.base, 0);   // chip yang diselamatkan Time Manipulation
        const decisive = !!natural && !(natural.winners.length === 1 && natural.winners[0] === def);                          // Absolute Defense mengubah hasil
        used.forEach((m) => (m.applied = true));

        const bd = {};
        players.forEach((p) => (bd[p.id] = 0));
        parts.forEach((p) => {
          p.won = r.winners.includes(p.playerId);
          bd[p.playerId] += p.won ? r.share + (r.extra.includes(p.playerId) ? 1 : 0) : (p.protected ? 0 : -p.base);
          p.delta = bd[p.playerId]; p.gachaBonus = p.won && r.extra.includes(p.playerId); p.lostCoins = !p.won && !p.protected ? p.base : 0; p.saved = !p.won && p.protected ? p.base : 0;
        });
        Object.keys(bd).forEach((id) => (deltas[id] += bd[id]));
        return Object.assign({ defenderId: def, territory: t, participants: parts, deltas: bd, guaranteed: prot.length > 0, protectionDecisive: decisive, shielded, naturalWinners: natural ? natural.winners : r.winners.slice() }, r);
      });

    return { battles, deltas };
  }

  HC.Battle = { resolveBattle, resolveRound, shuffle };
})(globalThis.HC);
