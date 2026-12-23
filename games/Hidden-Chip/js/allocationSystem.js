globalThis.HC = globalThis.HC || {};
(function (HC) {
  const sum = (a) => a.reduce((s, n) => s + n, 0);
  const isInt = Number.isInteger;

  const newDecision = (cfg) => ({ defense: Array(cfg.territories).fill(cfg.minDefense), attacks: [], locked: false });

  function validate(player, decision, players, cfg) {
    const errors = [];
    const d = decision.defense;
    if (d.length !== cfg.territories || !d.every((n) => isInt(n) && n >= cfg.minDefense)) errors.push('Setiap lokasi wajib punya minimal 1 chip (bilangan bulat).');
    decision.attacks.forEach((a, i) => {
      const n = i + 1, t = players.find((p) => p.id === a.targetId);
      if (!t || t.eliminated) errors.push('Serangan ' + n + ': pilih target yang masih bermain.');
      else if (t.id === player.id) errors.push('Serangan ' + n + ': tidak boleh menyerang diri sendiri.');
      if (!isInt(a.territory) || a.territory < 0 || a.territory >= cfg.territories) errors.push('Serangan ' + n + ': lokasi tidak valid.');
      if (!isInt(a.amount) || a.amount < 1) errors.push('Serangan ' + n + ': minimal 1 chip.');
    });
    // Satu lokasi lawan hanya boleh diserang satu kali: jumlah chip boleh diubah, tetapi tidak boleh ada serangan kedua di lokasi yang sama.
    const seen = new Map();
    decision.attacks.forEach((a, i) => {
      const key = a.targetId + ':' + a.territory;
      if (seen.has(key)) errors.push('Serangan ' + (i + 1) + ': lokasi yang sama dengan serangan ' + (seen.get(key) + 1) + ' (satu lokasi hanya boleh diserang sekali).');
      else seen.set(key, i);
    });
    const defense = sum(d), attack = sum(decision.attacks.map((a) => a.amount)), used = defense + attack;
    if (used > player.coins) errors.push('Total alokasi (' + used + ') melebihi chip Anda (' + player.coins + ').');
    return { valid: errors.length === 0, errors, defense, attack, used, remaining: player.coins - used };
  }

  // Pasangan (lawan, lokasi) yang sudah dipakai serangan lain (abaikan serangan ke-`except`).
  const isTaken = (decision, targetId, territory, except) => decision.attacks.some((a, i) => i !== except && a.targetId === targetId && a.territory === territory);
  // Petak kosong pertama: lawan urut dari pemain pertama, lokasi urut dari A. `targetIds` = daftar lawan (urut). `onlyTarget` membatasi ke satu lawan.
  function freeSlot(decision, targetIds, cfg, except, onlyTarget) {
    for (const targetId of targetIds) {
      if (onlyTarget != null && targetId !== onlyTarget) continue;
      for (let t = 0; t < cfg.territories; t++) if (!isTaken(decision, targetId, t, except)) return { targetId, territory: t };
    }
    return null;
  }

  HC.Allocation = { newDecision, validate, sum, isTaken, freeSlot };
})(globalThis.HC);
