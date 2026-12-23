globalThis.HC = globalThis.HC || {};
(function (HC) {
  // Awal ronde: bagikan kartu di ronde yang tercantum di cfg.dealRounds, lalu Card Phase (jika ada kartu) sebelum alokasi.
  function beginRound(s, rng) {
    s.round++;
    Object.keys(s.omniActive).forEach((k) => { if (s.round > s.omniActive[k].until) delete s.omniActive[k]; });   // efek Insider Information berakhir
    s.result = null;
    s.roundStart = {};
    s.players.forEach((p) => (s.roundStart[p.id] = p.coins));
    s.crown = [];
    s.roundCards = []; s.modifiers = []; s.lastAlloc = []; s.intel = {}; s.surveil = []; s.allocOrder = []; s.decisions = {}; s.cardDelta = {};
    const di = s.cfg.dealRounds.indexOf(s.round);
    const dealt = di >= 0 ? HC.Cards.deal(s, di, rng) : {};
    const anyCards = HC.State.active(s).some((p) => p.cards.some((c) => c.status === 'AVAILABLE'));
    if (!anyCards) { s.cardPhase = null; return startAllocation(s, rng); }
    const used = {};
    HC.State.active(s).forEach((p) => (used[p.id] = 0));
    s.cardPhase = { dealt, order: HC.Cards.order(s), used, report: [] };
    s.phase = 'card';
  }

  // Setelah Card Phase: cairkan chip sementara terjadwal, proses efek ekonomi (sebelum alokasi), dan siapkan modifier pertarungan ronde ini.
  // Aman dipanggil dua kali untuk ronde yang sama: efek hanya diproses sekali dan setiap chip sementara hanya cair sekali (status 'scheduled' -> 'active').
  function startAllocation(s, rng) {
    rng = rng || Math.random;
    if (s.allocRound === s.round && s.phase !== 'card') return;
    s.allocRound = s.round;
    HC.Quest.income(s);   // mode Complex: chip gratis per ronde (sebelum kartu ekonomi dan alokasi)
    HC.Economy.activateTemps(s);   // chip sementara terjadwal untuk ronde ini
    // Economic Boom: chip berkurang langsung di ronde berikutnya (sebelum alokasi, supaya saldo yang dipakai sudah turun)
    s.boosts.forEach((b) => { if (b.rounds.includes(s.round) && !b.done.includes(s.round)) { b.done.push(s.round); b.lost[s.round] = HC.Economy.decay(s, b.playerId, b.amount, HC.Cards.get(b.cardId).name + ' (chip berkurang)'); } });
    const eff = s.effects.filter((e) => e.round === s.round);
    s.effects = s.effects.filter((e) => e.round > s.round);
    eff.forEach((e) => {
      const card = HC.Cards.get(e.cardId), p = e.params || {}, rc = { playerId: e.playerId, cardId: e.cardId, text: HC.Cards.describe(s, e), note: '', before: s.players[e.playerId].coins };
      s.roundCards.push(rc);
      if (e.kind === 'boom') {
        rc.gained = HC.Economy.grant(s, e.playerId, e.value, card.name);
        const rounds = Array.from({ length: e.decayRounds }, (_, i) => s.round + 1 + i);
        s.boosts.push({ playerId: e.playerId, cardId: e.cardId, amount: e.decay, rounds, done: [], lost: {} });
        rc.decayRounds = rounds; rc.note = '+' + rc.gained + ' chip; -' + e.decay + ' chip di ronde ' + rounds.join(' dan ');
      }
      else if (e.kind === 'grant') { rc.gained = HC.Economy.grant(s, e.playerId, e.value, card.name); rc.note = '+' + rc.gained + ' chip permanen'; }
      else if (e.kind === 'temp') {
        // Chip sementara cair sekarang. Pengurangan (e.perRound chip per ronde) mulai e.fadeDelay ronde setelah aktivasi; dikurangi setelah semua battle ronde itu selesai.
        const per = e.perRound || e.temp, firstFade = s.round + (e.fadeDelay || 0), parts = Math.ceil(e.temp / per), due = firstFade + parts - 1;
        const temp = HC.Economy.addTemp(s, e.playerId, e.temp, e.cardId, s.round, due, per, firstFade); HC.Economy.activateTemps(s);
        rc.temp = { id: temp.id, amount: temp.amount, lastFade: due, perRound: per, firstFade, parts };
        rc.note = '+' + temp.amount + ' chip (hilang ' + per + ' chip per ronde, setelah battle ronde ' + firstFade + ' sampai ronde ' + due + ')';
      }
      else if (e.kind === 'tax') {
        // Tax Collector: e.value pengundian terpisah. Tiap undian: pilih satu lawan aktif yang masih boleh dicuri (saldo tetap > batas eliminasi), curi 1 chip.
        // Korban yang tidak lagi memenuhi syarat otomatis tidak ada di kolam undian berikutnya (= undi ulang dari lawan lain). Kolam kosong: sisa undian batal, tanpa chip pengganti.
        // Jumlah chip yang dicuri diundi dulu (odds 34/33/33 untuk 1/2/3 chip), lalu tiap chip diundi ke satu lawan.
        const odds = HC.Cards.modeOf(card).odds, roll = rng() * 100;
        let acc = 0, count = odds.length;
        for (let i = 0; i < odds.length; i++) { acc += odds[i]; if (roll < acc) { count = i + 1; break; } }
        const draws = [], stolen = {};
        for (let i = 0; i < count; i++) {
          const pool = HC.State.active(s).map((x) => x.id).filter((id) => id !== e.playerId && HC.Economy.stealable(s, id) >= 1);
          if (!pool.length) break;
          const victim = pool[Math.floor(rng() * pool.length)];
          if (!HC.Economy.transfer(s, victim, e.playerId, 1, card.name)) break;
          draws.push({ n: i + 1, pool: pool.slice(), victim }); stolen[victim] = (stolen[victim] || 0) + 1;
        }
        rc.draws = draws; rc.stolenBy = stolen; rc.attempts = count; rc.gained = draws.length;
        rc.note = '+' + draws.length + ' chip dicuri (undian jumlah: ' + count + ' chip, ' + draws.length + ' berhasil)';
      }
      else if (e.kind === 'recover') {
        // Pulihkan maks. e.value chip dari kerugian bersih ronde lalu; jika berhasil memulihkan e.value chip penuh, ada bonus e.extra chip.
        rc.lost = HC.Cards.lostLast(s, e.playerId); rc.recovered = Math.min(e.value, rc.lost); rc.bonus = rc.recovered >= e.value ? e.extra : 0;
        rc.gained = HC.Economy.grant(s, e.playerId, rc.recovered + rc.bonus, card.name);
        rc.note = '+' + rc.gained + ' chip' + (rc.bonus ? ' (termasuk bonus ' + rc.bonus + ' chip)' : '');
      }
      else if (e.kind === 'omniscience') {
        // Informasi kartu pemain lain selama e.value ronde + chip tambahan e.temp selama 1 ronde (chip sementara: cair sekarang, dikurangi setelah battle ronde ini).
        s.omniActive[e.playerId] = { from: s.round, until: s.round + e.value - 1 };
        const temp = HC.Economy.addTemp(s, e.playerId, e.temp, e.cardId, s.round, s.round, undefined, undefined, 'Chip sementara'); HC.Economy.activateTemps(s);
        rc.temp = { id: temp.id, amount: temp.amount, lastFade: s.round };
        rc.note = 'Aktif sampai ronde ' + s.omniActive[e.playerId].until + '; +' + temp.amount + ' chip selama ronde ini';
      }
      else if (e.kind === 'surveil') { s.intel[e.playerId] = 'defense'; s.surveil.push(e.playerId); rc.note = 'Mengalokasikan paling akhir'; }
      else {
        const ms = HC.Cards.toModifiers(e);
        ms.forEach((m) => s.modifiers.push(Object.assign(m, { rc })));
        if (!ms.length) rc.note = 'Aktif';
      }
      rc.after = s.players[e.playerId].coins;
    });
    s.players.forEach((p) => (s.cardDelta[p.id] = p.coins - s.roundStart[p.id]));
    HC.State.active(s).forEach((p) => (s.decisions[p.id] = HC.Allocation.newDecision(s.cfg)));
    HC.State.active(s).forEach((p) => { if (s.surveil.includes(p.id) && !s.lastAlloc.includes(p.id)) s.lastAlloc.push(p.id); });   // pemakai informasi mengalokasikan paling akhir
    s.allocOrder = HC.Cards.allocOrder(s);
    HC.Quest.begin(s);    // pemegang mahkota ronde ini ditentukan dari chip saat alokasi dimulai
    s.phase = 'allocation';
  }

  // Setelah semua mengunci: hitung pertarungan dari snapshot, pindahkan chip, kurangi chip sementara hilang, lalu cek eliminasi dan invarian.
  // Urutan tetap: battle -> chip sementara hilang -> eliminasi -> (jika game berakhir) penghabisan sisa chip sementara -> eliminasi.
  function resolve(s, rng) {
    if (!HC.State.allLocked(s)) throw new Error('Belum semua pemain mengunci keputusan.');
    if (s.phase !== 'allocation') throw new Error('Ronde ini sudah dihitung.');
    const snap = {};
    Object.keys(s.decisions).forEach((id) => (snap[id] = { defense: s.decisions[id].defense.slice(), attacks: s.decisions[id].attacks.map((a) => Object.assign({}, a)) }));
    const res = HC.Battle.resolveRound(s.players, s.decisions, s.modifiers, rng);
    const afterCards = {};
    s.players.forEach((p) => (afterCards[p.id] = p.coins));
    res.battles.forEach((b) => HC.Economy.applyBattle(s, b));
    HC.Economy.check(s);
    const afterBattle = {};
    s.players.forEach((p) => (afterBattle[p.id] = p.coins));
    const rcs = new Set(s.modifiers.map((m) => m.rc));
    rcs.forEach((rc) => { rc.note = s.modifiers.some((m) => m.rc === rc && m.applied) ? 'Terpakai' : 'Tidak terpakai (tidak ada pertarungan terkait)'; });
    rng = rng || Math.random;
    // Pillager: tiap kemenangan di petak lawan = satu kesempatan (peluang value%) mencuri 1 chip dari lawan itu. Berhenti setelah satu pencurian berhasil.
    // Kemenangan atas lawan yang tidak bisa dicuri (saldo harus tetap di atas batas eliminasi) tidak dihitung sebagai kesempatan.
    s.modifiers.filter((m) => m.kind === 'penetration').forEach((m) => {
      const rc = m.rc, wins = res.battles.filter((b) => b.defenderId !== m.playerId && b.winners.includes(m.playerId));
      Object.assign(rc, { wins: wins.length, tries: [], stolen: 0, target: null, skipped: 0 });
      for (const b of wins) {
        if (HC.Economy.stealable(s, b.defenderId) < 1) { rc.skipped++; continue; }
        const success = rng() * 100 < m.value;
        rc.tries.push({ territory: b.territory, defenderId: b.defenderId, success });
        if (success) { rc.stolen = HC.Economy.transfer(s, b.defenderId, m.playerId, 1, HC.Cards.get(m.cardId).name, true); rc.target = b.defenderId; break; }
      }
      rc.note = rc.stolen ? '+' + rc.stolen + ' chip dicuri' : !wins.length ? 'Tidak terpakai (tidak ada kemenangan di petak lawan)' : 'Tidak ada chip tercuri';
    });
    // Counter Attack: jika petak yang dipilih diserang lebih dari 1 pemain berbeda, pemakai kartu mendapat chip baru (m.coin), apa pun hasil pertarungannya.
    s.modifiers.filter((m) => m.kind === 'counter').forEach((m) => {
      const b = res.battles.find((x) => x.defenderId === m.playerId && x.territory === m.loc), n = b ? b.participants.filter((p) => p.role === 'attack').length : 0;
      m.rc.attackers = n; m.rc.bonus = 0; m.rc.loc = m.loc;
      if (n > 1 && m.coin && !s.players[m.playerId].eliminated) m.rc.bonus = HC.Economy.grant(s, m.playerId, m.coin, HC.Cards.get(m.cardId).name + ' (bonus)', { src: 'post' });
      if (m.rc.bonus) m.rc.note = 'Terpakai; +' + m.rc.bonus + ' chip (diserang ' + n + ' pemain)';
    });
    // Side quest (Crown Hunter, Machine Killer): dihitung dari hasil pertarungan, bonus chip baru dibayar sebelum cek eliminasi.
    const quests = HC.Quest.settle(s, res.battles);
    // Kerugian bersih ronde ini (dasar kartu Recovery): battle + pencurian, tiap transaksi dihitung sekali; chip sementara tidak dihitung.
    const lost = {};
    s.players.forEach((p) => { const l = HC.Economy.netLoss(s, p.id); if (l > 0) lost[p.id] = l; });
    const entry = { round: s.round, decisions: snap, lost };
    s.history.push(entry);
    const eliminated = [];
    const eliminate = () => {
      if (!s.cfg.eliminateBelowMinCoins) return;
      s.players.forEach((p) => { if (!p.eliminated && p.coins <= HC.Economy.minCoins(s)) { p.eliminated = true; eliminated.push(p.id); HC.Economy.closeTempsOf(s, p.id); } });
    };
    const fadeList = HC.Economy.settleFades(s, false);
    eliminate();
    if (isOver(s)) {   // game berakhir: chip sementara yang belum hilang dihabiskan sekarang supaya peringkat akhir tidak memuat chip sementara
      fadeList.push.apply(fadeList, HC.Economy.settleFades(s, true));
      s.temps.forEach((l) => { if (l.status === 'scheduled') l.status = 'cancelled'; });
      eliminate();
    }
    HC.Economy.check(s);
    s.result = { battles: res.battles, deltas: res.deltas, afterCards, afterBattle, fadeList, eliminated, snap, quests };
    s.result.report = HC.Report.all(s);   // penjelasan hasil dicatat sekali di sini; UI hanya menampilkan
    entry.report = s.result.report;
    s.phase = 'battle';
    if (HC.History) { try { HC.History.recordRound(s); } catch (e) { /* pencatatan history tidak boleh mengganggu game */ } }
  }

  const isOver = (s) => s.round >= s.cfg.maxRounds || HC.State.active(s).length <= 1;

  // Dari ringkasan ronde ke ronde berikutnya (atau game over).
  function next(s, rng) {
    if (isOver(s)) s.phase = 'over';
    else beginRound(s, rng);
  }

  const finishCardPhase = (s, rng) => startAllocation(s, rng);

  HC.Round = { beginRound, startAllocation, resolve, next, finishCardPhase, isOver };
})(globalThis.HC);
