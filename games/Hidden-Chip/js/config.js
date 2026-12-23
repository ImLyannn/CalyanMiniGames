globalThis.HC = globalThis.HC || {};
// Semua aturan yang bisa diubah ada di sini. State game menyalin config ini (bisa di-override per game).
HC.Config = Object.freeze({
  minPlayers: 2, maxPlayers: 4,
  startCoins: 20, territories: 5, minDefense: 1,
  maxRounds: 12, roundOptions: [12, 15, 20],
  dealRounds: [2, 6, 10],                // kartu dibagikan di ronde ini; tiap pemain dapat 1 kartu dari tiap tier (urutan tier acak per pemain)
  inventoryLimit: 3, cardsUsablePerPhase: 1,
  eliminateBelowMinCoins: true,          // chip <= territories*minDefense (5) -> tereliminasi
  winCondition: 'mostCoins',
  // Mode permainan (nilai bawaan = card, sama seperti game sebelum ada mode). Pengaturan tiap mode ada di HC.Modes.
  mode: 'card',
  quests: false,                          // side quest (Crown Hunter, Machine Killer) aktif?
  roundIncome: 0,                         // chip gratis untuk tiap pemain aktif di awal tiap ronde
  crownBonus: 3, crownMax: 6,             // Crown Hunter: +3 chip per pertarungan yang dimenangkan melawan pemegang mahkota, maks 6 chip per pemain per ronde
  machineWins: 5, machineBonus: 3,        // Machine Killer: menang 5 pertarungan dalam satu ronde -> +3 chip (sekali per ronde)
});
// Tiap mode menimpa nilai HC.Config. Urutan prioritas: HC.Config < mode < override saat HC.Setup.start(names, overrides).
HC.Modes = Object.freeze({
  normal: Object.freeze({ id: 'normal', name: 'Normal', short: 'Tanpa kartu, tanpa side quest.', cfg: Object.freeze({ dealRounds: [], quests: false, roundIncome: 0 }) }),
  card: Object.freeze({ id: 'card', name: 'Card', short: 'Kartu dibagikan di ronde 2, 6, 10. Tanpa side quest.', cfg: Object.freeze({ dealRounds: [2, 6, 10], quests: false, roundIncome: 0 }) }),
  complex: Object.freeze({ id: 'complex', name: 'Complex', short: 'Kartu + Crown Hunter + Machine Killer + 1 chip tiap ronde.', cfg: Object.freeze({ dealRounds: [2, 6, 10], quests: true, roundIncome: 1 }) }),
});
HC.modeCfg = (mode, overrides) => Object.assign({}, HC.Config, (HC.Modes[mode || HC.Config.mode] || HC.Modes[HC.Config.mode]).cfg, overrides || {});
HC.locName = (t) => 'Lokasi ' + String.fromCharCode(65 + t);
