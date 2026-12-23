globalThis.HC = globalThis.HC || {};
// Semua perubahan chip lewat sini dan tercatat di state.ledger.
// Jenis entri ledger: grant (chip baru permanen), decay (bonus kapasitas berkurang), transfer (curi), battle, temp (chip sementara diterima), fade (chip sementara dikurangi), fadecut (sisa chip sementara dihapus).
(function (HC) {
  const log = (s, e) => s.ledger.push(Object.assign({ round: s.round }, e));
  const total = (s) => s.players.reduce((n, p) => n + p.coins, 0);
  const minCoins = (s) => s.cfg.territories * s.cfg.minDefense;

  // Chip baru permanen dari kartu (Economic Boom, Recovery). Dicatat di state.created.
  function grant(s, pid, amount, reason, extra) {
    amount = Math.max(0, Math.floor(amount));
    if (!amount) return 0;
    s.players[pid].coins += amount;
    s.created += amount;
    log(s, Object.assign({ type: 'grant', playerId: pid, amount, reason }, extra || {}));   // extra: { src: 'income' | 'quest', quest }
    return amount;
  }

  // Pengurangan bonus kapasitas (Economic Boom): chip hilang dari saldo, tidak pernah menurunkan saldo ke batas eliminasi atau kurang.
  // created ikut berkurang sebesar yang dikurangi, jadi total chip tetap = startTotal + created.
  function decay(s, pid, amount, reason) {
    const p = s.players[pid], amt = Math.max(0, Math.min(amount, p.eliminated ? 0 : p.coins - minCoins(s) - 1));
    if (!amt) return 0;
    p.coins -= amt; s.created -= amt;
    log(s, { type: 'decay', playerId: pid, amount: amt, reason });
    return amt;
  }

  // Chip yang masih boleh dicuri dari pemain ini: korban tidak boleh turun ke batas eliminasi (minCoins) atau kurang.
  const stealable = (s, pid) => { const p = s.players[pid]; return p.eliminated ? 0 : Math.max(0, p.coins - minCoins(s) - 1); };

  // Curi chip; korban tidak boleh turun ke batas eliminasi (minCoins) atau kurang.
  // post = true: pencurian terjadi setelah battle (Pillager), jadi laporan menampilkannya setelah "Chip setelah battle".
  function transfer(s, from, to, amount, reason, post) {
    const amt = Math.max(0, Math.min(amount, stealable(s, from)));
    if (!amt) return 0;
    s.players[from].coins -= amt;
    s.players[to].coins += amt;
    log(s, Object.assign({ type: 'transfer', playerId: to, fromId: from, amount: amt, reason }, post ? { post: true } : {}));
    return amt;
  }

  function applyBattle(s, b) {
    Object.entries(b.deltas).forEach(([id, d]) => {
      if (!d) return;
      s.players[id].coins += d;
      log(s, { type: 'battle', playerId: Number(id), amount: d, reason: HC.locName(b.territory) + ' milik ' + s.players[b.defenderId].name });
    });
  }

  // ---------- Chip sementara ----------
  // Chip sementara dicatat terpisah di s.temps (satu entri = satu chip sementara = satu kali diterima dan satu kali dikurangi):
  //   { id, playerId, cardId, amount, startRound, lastFade, status, removed, unfaded }
  //   status: scheduled (belum cair) -> active (sudah cair, belum dikurangi) -> faded | cut | cancelled
  // startRound = ronde chip sementara mulai bisa dipakai; lastFade = ronde terakhir chip sementara dipakai (dikurangi setelah semua battle ronde itu selesai).
  // label = nama netral di ledger/laporan (kartu informasi tidak boleh terungkap lewat nama chip sementara).
  const tempName = (l) => l.label || HC.Cards.get(l.cardId).name;
  // perRound = chip yang dikurangi per ronde mulai ronde firstFade (default: seluruh chip sementara sekaligus di lastFade).
  //   Payday: cair di ronde aktivasi, dikurangi 1 chip per ronde mulai ronde berikutnya sampai habis.
  function addTemp(s, pid, amount, cardId, startRound, lastFade, perRound, firstFade, label) {
    const temp = { id: s.temps.length + 1, playerId: pid, cardId, amount, startRound, lastFade, firstFade: firstFade != null ? firstFade : lastFade, perRound: perRound || amount, status: 'scheduled', removed: 0, unfaded: 0, fades: 0, lastFadeRound: 0, label: label || null };
    s.temps.push(temp);
    return temp;
  }

  // Cairkan semua chip sementara yang jadwal mulainya = ronde ini. Aman dipanggil berulang: hanya status 'scheduled' yang diproses.
  function activateTemps(s) {
    const out = [];
    s.temps.filter((l) => l.status === 'scheduled' && l.startRound <= s.round).forEach((l) => {
      const p = s.players[l.playerId];
      if (p.eliminated || l.startRound < s.round) { l.status = 'cancelled'; return; }   // tereliminasi tidak menerima bonus; jadwal yang terlewat tidak dicairkan
      l.status = 'active';
      p.coins += l.amount;
      s.created += l.amount;
      log(s, { type: 'temp', playerId: l.playerId, amount: l.amount, tempId: l.id, reason: tempName(l) });
      out.push(l);
    });
    return out;
  }

  // Kurangi satu kali (atau seluruh sisa jika full = true, mis. game berakhir). Chip yang dikurangi tidak pernah menurunkan saldo di bawah batas eliminasi (minCoins):
  // jika pengurangan tidak bisa dikurangi penuh, sisa chip sementara dihapus (unfaded). Total chip tetap = startTotal + created karena created ikut berkurang sebesar yang dikurangi.
  const remaining = (l) => l.amount - l.removed - l.unfaded;
  function fade(s, l, reason, full) {
    const p = s.players[l.playerId], before = p.coins, left = remaining(l);
    const want = full ? left : Math.min(l.perRound, left);
    const pay = Math.max(0, Math.min(want, p.coins - minCoins(s)));
    p.coins -= pay; s.created -= pay;
    l.removed += pay; l.fades++; l.lastFadeRound = s.round;
    const unfadedNow = pay < want ? left - pay : 0;
    l.unfaded += unfadedNow; s.unfaded += unfadedNow;
    l.status = l.removed + l.unfaded >= l.amount ? (l.unfaded ? 'cut' : 'faded') : 'active';
    const parts = Math.ceil(l.amount / l.perRound), name = tempName(l);
    const label = full ? ' (sisa chip sementara hilang)' : parts > 1 ? ' (chip hilang ' + l.fades + '/' + parts + ')' : ' (chip hilang)';
    const e = { type: 'fade', playerId: l.playerId, amount: pay, unfaded: unfadedNow, tempId: l.id, before, after: p.coins, nth: l.fades, of: parts, left: remaining(l), reason: (l.label && !full ? name + ' (hilang)' : name + label) + (reason ? ' - ' + reason : '') };
    log(s, e);
    return e;
  }

  // Kurangi pengurangan chip sementara aktif yang hilang di ronde ini (mulai firstFade, tepat sekali per ronde), atau seluruh sisa chip sementara aktif jika all = true (game berakhir).
  function settleFades(s, all) {
    return s.temps.filter((l) => l.status === 'active' && (all || (l.firstFade <= s.round && l.lastFadeRound !== s.round))).sort((a, b) => a.id - b.id).map((l) => fade(s, l, all ? 'game berakhir' : '', all));
  }

  // Pemain tereliminasi: chip sementara yang masih aktif tidak dikurangi lagi (saldonya sudah di batas), dicatat sebagai dihapus. Jadwal yang belum cair dibatalkan.
  function closeTempsOf(s, pid) {
    s.temps.filter((l) => l.playerId === pid && (l.status === 'active' || l.status === 'scheduled')).forEach((l) => {
      if (l.status === 'scheduled') { l.status = 'cancelled'; return; }
      const left = remaining(l); l.unfaded += left; s.unfaded += left; l.status = 'cut';
      log(s, { type: 'fadecut', playerId: pid, amount: 0, unfaded: left, tempId: l.id, reason: tempName(l) + ' (sisa chip sementara tidak dihitung karena tereliminasi)' });
    });
  }

  // Rincian saldo satu pemain: total, bagian yang berasal dari chip sementara aktif, chip yang akan hilang, dan hilang terdekat.
  function balances(s, pid) {
    const act = s.temps.filter((l) => l.playerId === pid && l.status === 'active'), sch = s.temps.filter((l) => l.playerId === pid && l.status === 'scheduled');
    const tempTotal = act.reduce((n, l) => n + remaining(l), 0);
    const next = (l) => (l.lastFadeRound === s.round ? s.round + 1 : Math.max(l.firstFade, s.round));
    return { total: s.players[pid].coins, tempTotal, own: s.players[pid].coins - tempTotal, fading: tempTotal, scheduled: sch.reduce((n, l) => n + l.amount, 0),
      temps: act.concat(sch).map((l) => ({ id: l.id, cardId: l.cardId, amount: l.amount, left: l.status === 'active' ? remaining(l) : l.amount, perRound: l.perRound, status: l.status, startRound: l.startRound, lastFade: l.lastFade, firstFade: l.firstFade })),
      nextFade: act.length ? Math.min(...act.map(next)) : null };
  }

  // Kerugian bersih satu pemain di ronde ini dari battle dan pencurian (transfer). Grant, chip sementara, dan pengurangan chip sementara tidak dihitung.
  // Setiap transaksi dihitung tepat sekali (satu entri ledger = satu transaksi): untung dan rugi di ronde yang sama saling mengurangi.
  function netLoss(s, pid) {
    const net = s.ledger.filter((e) => e.round === s.round).reduce((n, e) => {
      if (e.type === 'battle' && e.playerId === pid) return n + e.amount;
      if (e.type === 'transfer') return n + (e.playerId === pid ? e.amount : 0) - (e.fromId === pid ? e.amount : 0);
      return n;
    }, 0);
    return Math.max(0, -net);
  }

  function check(s) {
    if (total(s) !== s.startTotal + s.created) throw new Error('Total chip tidak konsisten.');
    if (!s.players.every((p) => Number.isInteger(p.coins) && p.coins >= 0)) throw new Error('Chip tidak valid.');
    const dup = new Set(); s.temps.forEach((l) => { const k = l.playerId + ':' + l.cardId; if (dup.has(k)) throw new Error('Chip sementara ganda: ' + k); dup.add(k); });
    const net = s.ledger.filter((e) => e.type === 'temp').reduce((n, e) => n + e.amount, 0) - s.ledger.filter((e) => e.type === 'fade').reduce((n, e) => n + e.amount, 0);
    const act = s.temps.filter((l) => l.status === 'active').reduce((n, l) => n + l.amount - l.removed, 0) + s.temps.filter((l) => l.status === 'cut' || l.status === 'faded').reduce((n, l) => n + l.unfaded, 0);
    if (net !== act) throw new Error('Ledger chip sementara tidak cocok dengan catatannya.');
  }

  HC.Economy = { decay, grant, transfer, stealable, applyBattle, addTemp, activateTemps, settleFades, closeTempsOf, balances, netLoss, check, total, minCoins };
})(globalThis.HC);
