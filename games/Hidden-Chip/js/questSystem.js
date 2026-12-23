globalThis.HC = globalThis.HC || {};
// Side quest dan pendapatan ronde (Complex Mode). Semua chip bonus adalah chip baru (Economy.grant), bukan dicuri dari pemain lain.
//   Pendapatan ronde : cfg.roundIncome chip untuk tiap pemain aktif di awal ronde (sekali per ronde).
//   Crown Hunter     : pemegang mahkota = pemain aktif dengan chip terbanyak saat alokasi dimulai (seri teratas: semuanya; semua pemain seri: tidak ada).
//                      Tiap pertarungan yang dimenangkan (bertahan maupun menyerang) melawan pemegang mahkota yang kalah di pertarungan itu = +cfg.crownBonus chip, maks cfg.crownMax per pemain per ronde.
//   Machine Killer   : menang cfg.machineWins pertarungan dalam satu ronde = +cfg.machineBonus chip (sekali per ronde).
(function (HC) {
  const nm = (s, id) => s.players[id].name;

  function crownIds(s) {
    const act = HC.State.active(s);
    if (act.length < 2) return [];
    const max = Math.max(...act.map((p) => p.coins)), tops = act.filter((p) => p.coins === max);
    return tops.length === act.length ? [] : tops.map((p) => p.id);
  }

  // Awal alokasi: tentukan pemegang mahkota ronde ini.
  function begin(s) { s.crown = s.cfg.quests ? crownIds(s) : []; }

  // Awal ronde: chip gratis untuk pemain aktif. Aman dipanggil dua kali di ronde yang sama.
  function income(s) {
    if (!s.cfg.roundIncome || s.incomeRound === s.round) return;
    s.incomeRound = s.round;
    HC.State.active(s).forEach((p) => HC.Economy.grant(s, p.id, s.cfg.roundIncome, 'Pendapatan ronde', { src: 'income' }));
  }

  // Setelah battle: hitung dan bayar bonus. Mengembalikan catatan untuk laporan (null jika side quest nonaktif).
  function settle(s, battles) {
    if (!s.cfg.quests) return null;
    const cfg = s.cfg, crown = s.crown.slice(), crownWins = {}, wins = {}, notes = [], awards = [];
    battles.forEach((b) => {
      const where = HC.locName(b.territory) + ' milik ' + nm(s, b.defenderId);
      b.winners.forEach((w) => {
        wins[w] = (wins[w] || 0) + 1;
        b.losers.filter((l) => crown.includes(l) && l !== w).forEach((l) => { (crownWins[w] = crownWins[w] || []).push({ where, crownId: l }); });
      });
    });
    Object.keys(crownWins).map(Number).sort((a, b) => a - b).forEach((pid) => {
      const list = crownWins[pid], amount = Math.min(cfg.crownMax, list.length * cfg.crownBonus);
      const got = HC.Economy.grant(s, pid, amount, 'Crown Hunter', { src: 'quest', quest: 'crown' });
      awards.push({ quest: 'crown', playerId: pid, amount: got, wins: list.length });
      notes.push(nm(s, pid) + ' mengalahkan pemegang mahkota di ' + list.map((x) => x.where + ' (melawan ' + nm(s, x.crownId) + ')').join(', ') + ': Crown Hunter +' + got + ' chip' + (list.length * cfg.crownBonus > cfg.crownMax ? ' (dibatasi maksimal ' + cfg.crownMax + ' chip per ronde)' : '') + '.');
    });
    Object.keys(wins).map(Number).sort((a, b) => a - b).forEach((pid) => {
      if (wins[pid] < cfg.machineWins) return;
      const got = HC.Economy.grant(s, pid, cfg.machineBonus, 'Machine Killer', { src: 'quest', quest: 'machine' });
      awards.push({ quest: 'machine', playerId: pid, amount: got, wins: wins[pid] });
      notes.push(nm(s, pid) + ' memenangkan ' + wins[pid] + ' pertarungan dalam satu ronde: Machine Killer +' + got + ' chip.');
    });
    return { crown, crownNames: crown.map((id) => nm(s, id)), wins, awards, notes };
  }

  HC.Quest = { crownIds, begin, income, settle };
})(globalThis.HC);
