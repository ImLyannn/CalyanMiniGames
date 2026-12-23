globalThis.HC = globalThis.HC || {};
(function (HC) {
  const TERRITORIES = 5;
  const MIN_DEFENSE = 1;
  const sum = (a) => a.reduce((s, n) => s + n, 0);
  const isInt = Number.isInteger;

  function newDecision() {
    return { defense: Array(TERRITORIES).fill(MIN_DEFENSE), attacks: [], locked: false };
  }

  // Validasi satu keputusan terhadap chip pemain dan daftar pemain.
  function validate(player, decision, players) {
    const errors = [];
    const d = decision.defense;
    if (d.length !== TERRITORIES || !d.every((n) => isInt(n) && n >= MIN_DEFENSE)) {
      errors.push('Setiap tempat wajib punya minimal 1 chip (bilangan bulat).');
    }
    decision.attacks.forEach((a, i) => {
      const n = i + 1;
      const target = players.find((p) => p.id === a.targetId);
      if (!target || target.eliminated) errors.push('Serangan ' + n + ': pilih target yang masih bermain.');
      else if (target.id === player.id) errors.push('Serangan ' + n + ': tidak boleh menyerang diri sendiri.');
      if (!isInt(a.territory) || a.territory < 0 || a.territory >= TERRITORIES) errors.push('Serangan ' + n + ': tempat tidak valid.');
      if (!isInt(a.amount) || a.amount < 1) errors.push('Serangan ' + n + ': minimal 1 chip.');
    });
    const used = sum(d) + sum(decision.attacks.map((a) => a.amount));
    if (used > player.coins) errors.push('Total alokasi (' + used + ') melebihi chip Anda (' + player.coins + ').');
    return { valid: errors.length === 0, errors, used, remaining: player.coins - used };
  }

  HC.Allocation = { TERRITORIES, MIN_DEFENSE, newDecision, validate, sum };
})(globalThis.HC);
