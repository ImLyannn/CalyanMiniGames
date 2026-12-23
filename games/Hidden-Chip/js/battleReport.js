globalThis.HC = globalThis.HC || {};
// Battle Report: menerjemahkan catatan Battle System + Economy menjadi penjelasan hasil.
// Murni (tanpa DOM, tidak mengubah state). Semua angka dibaca dari hasil hitung asli, tidak dihitung ulang.
// Penjelasan kartu informasi (Insider Information, Last Calculation) hanya berscope 'private' (untuk pemakai).
(function (HC) {
  const L = (t) => HC.locName(t);
  const sg = (n) => (n > 0 ? '+' : n < 0 ? '-' : '') + Math.abs(n);
  const list = (a) => a.join(' & ');

  // Satu baris penjelasan per efek kartu, dengan nilai sebelum dan sesudah (berurutan sesuai catatan).
  function effectLines(s, row) {
    const dim = row.role === 'defense' ? 'pertahanan' : 'serangan', who = s.players[row.playerId].name;
    let run = row.base;
    return row.notes.map((n) => {
      const before = run; run += n.value;
      const owner = s.players[n.ownerId].name;
      const step = { cardId: n.cardId, name: n.name, ownerId: n.ownerId, value: n.value, before, after: run, kind: n.kind, detail: n.detail || null };
      let t = owner + ' memakai ' + n.name + ': ' + dim + ' ' + who + ' ' + sg(n.value) + '.';
      if (n.detail) t += ' (+' + n.detail.base + ' dasar, +' + n.detail.each + ' x ' + n.detail.n + ' penyerang' + (n.detail.attackers > n.detail.n ? ', maks. ' + n.detail.n + ' penyerang' : '') + ')';
      t += ' ' + dim.charAt(0).toUpperCase() + dim.slice(1) + ' ' + who + ' berubah dari ' + before + ' menjadi ' + run + '.';
      step.text = t;
      return step;
    });
  }

  function coinText(s, b, x) {
    const nm = (id) => s.players[id].name, loc = L(b.territory);
    if (x.won) {
      if (x.delta > 0) {
        const split = b.winners.length > 1 ? ', dibagi ' + b.winners.length + ' pemenang (masing-masing +' + b.share + (b.extra.length ? ', sisa diundi' : '') + ')' : '';
        return sg(x.delta) + ' chip: menerima hadiah ' + b.prize + ' chip dari pihak yang kalah' + split + (x.gachaBonus ? ', termasuk +1 dari undian sisa' : '') + '. Chip dasar ' + x.base + ' miliknya tetap aman.';
      }
      return 'Tidak ada chip berpindah. ' + (b.losers.length ? 'Pihak yang kalah tidak kehilangan chip' + (b.losers.some((l) => b.participants.find((p) => p.playerId === l).protected) ? ' (dilindungi Time Manipulation)' : '') + '.' : 'Tidak ada pihak yang kalah (seri).') + ' Chip dasar ' + x.base + ' miliknya tetap aman.';
    }
    if (x.protected) return 'Seharusnya -' + x.base + ' chip karena kalah, namun Time Manipulation milik ' + nm(x.reversal.ownerId) + ' mencegah pengurangan. Perubahan chip akhir: 0.';
    return (x.role === 'defense' ? 'Pertahanan gagal' : 'Serangan gagal') + ': -' + x.base + ' chip. Chip dasar yang dipertaruhkan di ' + loc + ' hilang dan menjadi hadiah pemenang.';
  }

  function reason(s, b, rows) {
    const D = rows.find((r) => r.role === 'defense'), A = rows.filter((r) => r.role === 'attack');
    const topPow = Math.max(...A.map((r) => r.power)), top = A.filter((r) => r.power === topPow), topNames = list(top.map((r) => r.name));
    const dn = D.name, loc = L(b.territory), win = rows.filter((r) => r.won);
    if (b.guaranteed) {
      if (b.protectionDecisive) return 'Absolute Defense milik ' + dn + ' menjamin ' + dn + ' menang di ' + loc + ' karena lokasi ini diserang, walaupun pertahanannya (' + D.power + ') tidak lebih tinggi dari serangan tertinggi (' + topNames + ' ' + topPow + ').';
      return dn + ' menang secara alami: pertahanan ' + D.power + ' lebih tinggi dari serangan tertinggi (' + topNames + ' ' + topPow + '). Absolute Defense aktif tetapi tidak mengubah hasil.';
    }
    if (win.length === 1 && win[0].role === 'defense') return 'Pertahanan ' + dn + ' (' + D.power + ') lebih tinggi daripada serangan tertinggi: ' + topNames + ' (' + topPow + '), selisih ' + (D.power - topPow) + '.';
    if (win.length > 1) return 'Kekuatan tertinggi seri di ' + win[0].power + ' antara ' + list(win.map((r) => r.name)) + '. Mereka menang bersama.';
    const w = win[0], others = rows.filter((r) => r !== w), oMax = Math.max(...others.map((r) => r.power));
    return 'Serangan ' + w.name + ' (' + w.power + ') lebih tinggi daripada semua pihak lain di ' + loc + ' (tertinggi berikutnya ' + oMax + ').';
  }

  function battle(s, b) {
    const nm = (id) => s.players[id].name, loc = L(b.territory);
    const order = b.participants.slice().sort((a, c) => (a.role === 'defense' ? -1 : c.role === 'defense' ? 1 : c.power - a.power || a.playerId - c.playerId));
    const rows = order.map((x) => {
      const steps = effectLines(s, x);
      return {
        playerId: x.playerId, name: nm(x.playerId), role: x.role, base: x.base, raw: x.raw, power: x.power, clamped: x.raw < 0,
        steps, won: x.won, protected: x.protected, saved: x.saved, reversal: x.reversal, delta: x.delta, gachaBonus: x.gachaBonus,
        status: x.won ? (b.winners.length > 1 ? 'seri' : 'menang') : 'kalah',
        coin: coinText(s, b, x),
      };
    });
    const D = rows.find((r) => r.role === 'defense'), winners = rows.filter((r) => r.won);
    const kind = winners.length === 1 && winners[0].role === 'defense' ? 'defense' : winners.some((r) => r.role === 'defense') ? 'draw' : 'attack';
    const headline = kind === 'defense' ? D.name + ' berhasil mempertahankan ' + loc + '.'
      : kind === 'draw' ? 'Seri di ' + loc + ': ' + list(winners.map((r) => r.name)) + ' menang bersama.'
      : list(winners.map((r) => r.name)) + (winners.length > 1 ? ' berhasil merebut ' : ' berhasil merebut ') + loc + ' milik ' + D.name + '.';
    const effects = [];
    rows.forEach((r) => r.steps.forEach((st) => effects.push(st.text)));
    if (b.guaranteed) {
      const p = b.participants.find((x) => x.role === 'defense').protection;
      effects.push(nm(p.ownerId) + ' memakai Absolute Defense pada ' + loc + ': ' + (b.protectionDecisive ? 'kemenangan dijamin dan mengubah hasil (tanpa Absolute Defense, ' + list(b.naturalWinners.map(nm)) + ' menang).' : 'kemenangan dijamin, tetapi hasil alami sudah sama.'));
    }
    rows.forEach((r) => { if (r.reversal && r.saved > 0) effects.push(nm(r.reversal.ownerId) + ' memakai Time Manipulation: ' + r.name + ' kalah dan seharusnya kehilangan ' + r.saved + ' chip, tetapi pengurangan dicegah. Perubahan chip akhir: 0. Lawan tetap menang.'); });
    const multi = rows.filter((r) => r.role === 'attack').length > 1;
    return {
      territory: b.territory, title: loc, defenderId: b.defenderId, defenderName: D.name, kind, headline, rows,
      reason: reason(s, b, rows), note: multi ? 'Serangan dari pemain berbeda tidak dijumlahkan: masing-masing dibandingkan sendiri.' : '',
      effects, prize: b.prize, winners: b.winners.slice(),
    };
  }

  // Rincian chip satu pemain: chip awal ronde -> efek kartu ekonomi -> chip sebelum battle -> tiap battle -> chip sementara hilang -> chip akhir.
  function coins(s, pid) {
    const r = s.result, nm = (id) => s.players[id].name, min = HC.Economy.minCoins(s);
    const mine = s.ledger.filter((e) => e.round === s.round && (e.playerId === pid || e.fromId === pid));
    const cardLines = [], seen = {};
    mine.forEach((e) => {
      if (e.type === 'grant' && e.src === 'income') cardLines.push({ amount: e.amount, text: 'Pendapatan ronde (Complex Mode): +' + e.amount + ' chip.' });
      else if (e.type === 'grant' && (e.src === 'quest' || e.src === 'post')) return;   // side quest dibayar setelah battle (lihat fadeLines)
      else if (e.type === 'grant') cardLines.push({ amount: e.amount, text: e.reason + ' (kartu milik ' + nm(e.playerId) + '): +' + e.amount + ' chip permanen.' });
      else if (e.type === 'decay') cardLines.push({ amount: -e.amount, text: e.reason + ' (kartu milik ' + nm(e.playerId) + '): -' + e.amount + ' chip.' });
      else if (e.type === 'temp') { const l = s.temps.find((x) => x.id === e.tempId); cardLines.push({ amount: e.amount, text: e.reason + ' (kartu milik ' + nm(e.playerId) + '): +' + e.amount + ' chip. ' + (l && l.perRound < l.amount ? 'Hilang ' + l.perRound + ' chip per ronde mulai ronde ' + l.firstFade + '.' : 'Chip ini hilang setelah semua battle ronde ini selesai.') });}
      else if (e.type === 'transfer' && !e.post) {   // pencurian per chip dijumlahkan per kartu dan pasangan pemain (Tax Collector = beberapa undian)
        const k = e.reason + ':' + e.fromId + ':' + e.playerId;
        if (!seen[k]) { seen[k] = { amount: 0, n: 0, e }; cardLines.push(seen[k]); }
        seen[k].n += e.amount;
      }
    });
    cardLines.forEach((l) => { if (l.e) { const e = l.e; l.amount = e.playerId === pid ? l.n : -l.n; l.text = e.reason + ' (kartu milik ' + nm(e.playerId) + '): ' + (e.playerId === pid ? '+' + l.n + ' chip dari ' + nm(e.fromId) + '.' : '-' + l.n + ' chip diambil oleh ' + nm(e.playerId) + '.'); delete l.e; delete l.n; } });
    const battleLines = [];
    r.battles.forEach((b) => b.participants.forEach((x) => {
      if (x.playerId !== pid) return;
      const loc = L(b.territory) + ' milik ' + nm(b.defenderId), role = x.role === 'defense' ? 'bertahan' : 'menyerang';
      let why;
      if (x.won) why = x.delta > 0 ? 'menang, menerima hadiah ' + sg(x.delta) + ' chip' : 'menang, tidak ada chip berpindah';
      else if (x.protected) why = 'kalah, seharusnya -' + x.base + ' chip tetapi Time Manipulation mencegah pengurangan (perubahan 0)';
      else why = 'kalah, kehilangan ' + x.base + ' chip';
      battleLines.push({ territory: b.territory, defenderId: b.defenderId, role: x.role, base: x.base, delta: x.delta, saved: x.saved, text: loc + ': ' + role + ' dengan ' + x.base + ' chip, ' + why + '.' });
    }));
    const eliminated = r.eliminated.includes(pid);
    const fadeLines = mine.filter((e) => (e.playerId === pid && (e.type === 'fade' || e.type === 'fadecut' || (e.type === 'grant' && (e.src === 'quest' || e.src === 'post')))) || (e.type === 'transfer' && e.post)).map((e) => {
      if (e.type === 'grant' && e.src === 'post') return { amount: e.amount, text: e.reason + ' (kartu milik ' + nm(e.playerId) + '): +' + e.amount + ' chip (setelah battle, petak diserang lebih dari 1 pemain).' };
      if (e.type === 'grant') return { amount: e.amount, text: 'Side quest ' + e.reason + ': +' + e.amount + ' chip (setelah battle).' };
      if (e.type === 'transfer') {   // pencurian setelah battle (Pillager)
        const thief = e.playerId === pid;
        return { amount: thief ? e.amount : -e.amount, text: e.reason + ' (kartu milik ' + nm(e.playerId) + '): ' + (thief ? '+' + e.amount + ' chip dari ' + nm(e.fromId) + ' (pencurian setelah battle).' : '-' + e.amount + ' chip diambil oleh ' + nm(e.playerId) + ' (pencurian setelah battle).') };
      }
      if (e.type === 'fadecut') return { amount: 0, tempId: e.tempId, text: e.reason + ': ' + e.unfaded + ' chip sementara yang tersisa tidak dihitung lagi.' };
      let tx = e.reason + ': -' + e.amount + ' chip (saldo ' + e.before + ' menjadi ' + e.after + ').';
      if (e.unfaded) tx += ' ' + e.unfaded + ' chip tidak bisa dikurangi karena saldo tidak boleh di bawah batas eliminasi ' + min + ', jadi tidak dihitung lagi (tidak ada chip baru dibuat).';
      else if (e.left > 0) tx += ' Masih ada ' + e.left + ' chip sementara yang akan hilang.';
      if (e.after <= min) tx += ' Saldo mencapai batas eliminasi (' + min + '): ' + nm(pid) + ' tereliminasi.';
      return { amount: -e.amount, tempId: e.tempId, text: tx };
    });
    return { playerId: pid, name: nm(pid), start: s.roundStart[pid], cardLines, afterCards: r.afterCards[pid], battleLines, battleTotal: r.deltas[pid], afterBattle: r.afterBattle[pid], fadeLines, end: s.players[pid].coins, eliminated };
  }

  // Penjelasan efek kartu non-pertarungan dari data aktual (rc dicatat oleh Round.startAllocation, pengurangan dari ledger).
  // scope 'public': ikut tampil di ringkasan (perubahan chip-nya memang terlihat semua pemain). scope 'private': hanya untuk pemakai.
  function cardNotes(s) {
    const nm = (id) => s.players[id].name, min = HC.Economy.minCoins(s), out = [];
    const fadeOf = (tempId) => s.ledger.find((e) => e.round === s.round && e.type === 'fade' && e.tempId === tempId);
    const word = (n) => ({ 1: 'satu', 2: 'dua', 3: 'tiga' }[n] || String(n));
    s.roundCards.forEach((rc) => {
      const who = nm(rc.playerId), card = HC.Cards.get(rc.cardId), add = (scope, text) => out.push({ playerId: rc.playerId, cardId: rc.cardId, scope, text });
      switch (rc.cardId) {
        case 'stipend': {
          const L = rc.temp;
          return add('public', who + ' menggunakan Payday dan mendapat ' + L.amount + ' chip tambahan. Saldo meningkat dari ' + rc.before + ' menjadi ' + rc.after + '. Chip tambahan ini hilang ' + L.perRound + ' chip per ronde, setelah battle ronde ' + L.firstFade + (L.lastFade > L.firstFade ? ' sampai ronde ' + L.lastFade : '') + '.');
        }
        case 'boom': return add('public', who + ' menggunakan Economic Boom dan mendapat +' + rc.gained + ' chip secara langsung. Saldo meningkat dari ' + rc.before + ' menjadi ' + rc.after + '. Di ronde ' + rc.decayRounds.join(' dan ') + ' chip-nya berkurang ' + HC.Cards.modeOf(card).decay + ' secara langsung (bonus akhir +' + (rc.gained - HC.Cards.modeOf(card).decay * rc.decayRounds.length) + ' chip).');
        case 'counter': return rc.bonus ? add('public', who + ' menggunakan Counter Attack di ' + HC.locName(rc.loc) + ' yang diserang ' + rc.attackers + ' pemain, sehingga mendapat +' + rc.bonus + ' chip bonus.') : undefined;
        case 'penetration': {
          const pr = HC.Cards.modeOf(card).value, tn = rc.tries.length;
          if (rc.stolen > 0) return add('public', who + ' menggunakan Pillager dan mencuri ' + rc.stolen + ' chip dari ' + nm(rc.target) + ' (peluang ' + pr + '% per kemenangan di petak lawan; berhasil di percobaan ke-' + tn + ' dari ' + rc.wins + ' kemenangan di petak lawan).');
          if (!rc.wins) return add('public', who + ' menggunakan Pillager, tetapi tidak memenangkan pertarungan di petak lawan sehingga tidak ada kesempatan mencuri.');
          return add('public', who + ' menggunakan Pillager dan menang di ' + rc.wins + ' petak lawan, tetapi ' + (tn ? 'pencurian gagal di ' + tn + ' kesempatan (peluang ' + pr + '% tiap kali)' : 'tidak ada kesempatan yang bisa dipakai') + (rc.skipped ? '; ' + rc.skipped + ' kemenangan tidak bisa dicuri karena saldo lawan tidak boleh turun ke ' + min + ' atau kurang' : '') + '. Tidak ada chip berpindah.');
        }
        case 'recovery': return add('public', who + ' menggunakan Recovery dan memulihkan ' + rc.recovered + ' chip dari kerugian bersih ronde lalu (' + rc.lost + ' chip)' + (rc.bonus ? ', ditambah bonus ' + rc.bonus + ' chip karena berhasil memulihkan penuh (total +' + rc.gained + ' chip)' : '') + '. Chip ini baru, bukan dicuri dari lawan.');
        case 'tax': {
          if (!rc.draws.length) return add('public', who + ' menggunakan Tax Collector, tetapi tidak ada lawan yang memenuhi syarat (saldo harus tetap di atas ' + min + ' setelah dicuri). Tidak ada chip tercuri dan tidak ada chip pengganti.');
          const parts = Object.keys(rc.stolenBy).map(Number).sort((a, b) => a - b).map((id) => rc.stolenBy[id] + ' chip dari ' + nm(id));
          let tx = who + ' menggunakan Tax Collector. Undian jumlah pencurian: ' + rc.attempts + ' chip. Berhasil mencuri ' + parts.join(' serta ') + ' melalui ' + word(rc.attempts) + ' pengundian acak.';
          if (rc.draws.length < rc.attempts) tx += ' ' + (rc.attempts - rc.draws.length) + ' pengundian dibatalkan karena tidak ada lawan yang memenuhi syarat (tidak ada chip pengganti).';
          tx += ' Log undian: ' + rc.draws.map((d) => d.n + ') ' + nm(d.victim) + ' dari [' + d.pool.map(nm).join(', ') + ']').join('; ') + '. Total ' + who + ' +' + rc.draws.length + ' chip.';
          return add('public', tx);
        }
        case 'omniscience':
          return add('private', who + ' menggunakan Insider Information: seluruh kartu pemain lain (nama, tier, status) terlihat selama empat ronde (sampai ronde ' + ((s.omniActive[rc.playerId] || {}).until || s.round) + '), dan ' + who + ' mendapat ' + rc.temp.amount + ' chip tambahan yang hanya bertahan selama ronde ini dan hilang setelah battle.');
        case 'surveillance':
          return add('private', who + ' menggunakan Last Calculation dan mengalokasikan paling akhir. Pertahanan semua pemain lain terlihat (tanpa penyerang dan jumlah serangan).');
        default: break;
      }
    });
    // Payday: pengurangan chip sementara dari ronde-ronde sebelumnya (perubahan chip juga terlihat di rincian chip)
    s.ledger.filter((e) => e.round === s.round && e.type === 'fade' && e.of > 1 && !/sisa chip sementara hilang/.test(e.reason)).forEach((e) => out.push({ playerId: e.playerId, cardId: s.temps.find((l) => l.id === e.tempId).cardId, scope: 'public', text: nm(e.playerId) + ' kehilangan chip tambahan dari ' + HC.Cards.get(s.temps.find((l) => l.id === e.tempId).cardId).name + ' (' + e.nth + '/' + e.of + '): -' + e.amount + ' chip' + (e.left > 0 ? ', masih ada ' + e.left + ' chip yang akan hilang' : ', semua chip tambahan sudah hilang') + '.' }));
    // Economic Boom: pengurangan chip di ronde berikutnya (perubahan chip terlihat di rincian chip semua pemain)
    s.ledger.filter((e) => e.round === s.round && e.type === 'decay').forEach((e) => out.push({ playerId: e.playerId, cardId: 'boom', scope: 'public', text: 'Chip ' + nm(e.playerId) + ' berkurang ' + e.amount + ' secara langsung akibat Economic Boom ronde lalu (saldo menjadi ' + s.players[e.playerId].coins + ' sebelum battle).' }));
    return out;
  }

  const all = (s) => ({ battles: s.result.battles.map((b) => battle(s, b)), coins: s.players.map((p) => coins(s, p.id)), cards: cardNotes(s), quests: s.result.quests || null });

  HC.Report = { battle, coins, cardNotes, all };
})(globalThis.HC);
