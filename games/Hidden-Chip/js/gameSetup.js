globalThis.HC = globalThis.HC || {};
(function (HC) {
  // Validasi pemain, buat state, dan mulai ronde 1.
  function start(names, overrides, rng) {
    const cfg = Object.assign({}, HC.Config, overrides || {});
    if (names.length < cfg.minPlayers || names.length > cfg.maxPlayers) throw new Error('Jumlah pemain harus ' + cfg.minPlayers + '-' + cfg.maxPlayers + '.');
    const clean = names.map((n, i) => (String(n).trim() || 'Pemain ' + (i + 1)).slice(0, 16));
    const s = HC.State.create(clean, overrides, rng);
    HC.Round.beginRound(s, rng);
    return s;
  }
  HC.Setup = { start };
})(globalThis.HC);
