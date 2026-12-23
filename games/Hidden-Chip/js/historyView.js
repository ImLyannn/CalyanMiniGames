globalThis.HC = globalThis.HC || {};
// Tampilan History (hanya membuat string HTML, tidak mengubah state game): daftar 5 game terakhir dan detail tiap game.
// Detail memuat seluruh langkah per ronde (semua pemain, bot, kartu, pertarungan) dan analisis kinerja untuk developer.
(function (HC) {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const screen = (inner) => '<main class="screen">' + inner + '</main>';
  const sign = (n) => (n > 0 ? '+' : '') + n;
  const letter = (t) => String.fromCharCode(65 + t);
  const kb = (n) => (n < 1024 ? n + ' B' : (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB');
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-');

  const TRAIT = {
    Aggressive: 'Agresif', Defensive: 'Defensif', Balanced: 'Seimbang', ConcentratedDefender: 'Bertahan terpusat', DistributedDefender: 'Bertahan merata',
    RotatingDefender: 'Bertahan berpindah-pindah', Adaptive: 'Adaptif', Opportunistic: 'Oportunis', Baiting: 'Pemancing (umpan)', Mixed: 'Campuran',
  };

  function fmtDate(ts) {
    try { return new Date(ts).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }
  const modeName = (m) => (HC.Modes && HC.Modes[m] ? HC.Modes[m].name : m);
  function typeLabel(p) {
    if (p.type === 'human') return 'manusia';
    const lv = HC.NPC && HC.NPC.LEVELS && HC.NPC.LEVELS[p.type];
    return 'bot ' + (lv ? lv.name : p.type) + (p.persona && p.persona !== 'Neutral' ? ' / ' + p.persona : '');
  }
  const typeTag = (p) => '<span class="tag ht ' + (p.type === 'human' ? 'hum' : 'bot') + '">' + esc(typeLabel(p)) + '</span>';
  const pname = (g, id) => (g.players[id] ? g.players[id].name : 'Pemain ' + (id + 1));

  // ---------- Daftar ----------
  function history(S) {
    const H = HC.History;
    if (!H) return screen('<h2>History</h2><div class="card"><p class="muted">Fitur history tidak tersedia.</p></div><button class="btn" data-action="menu">Kembali</button>');
    const games = H.list(), b = H.bytes();
    const profiles = HC.NPCMemory ? Object.keys(HC.NPCMemory.load().players || {}).length : 0;
    const cards = games.map((g, i) => {
      const done = g.status === 'done', last = g.rounds.length ? g.rounds[g.rounds.length - 1].r : 0;
      const win = done && g.result && g.result.ranking.length ? g.result.winners.map((id) => esc(pname(g, id))).join(' & ') + ' (' + g.result.ranking[0].coins + ' chip)' : null;
      return '<div class="card hgame"><div class="hg-top"><b>Game #' + (i + 1) + (i === 0 ? ' <span class="tag">terbaru</span>' : '') + '</b><span class="st ' + (done ? 'menang' : 'seri') + '">' + (done ? 'Selesai' : 'Belum selesai') + '</span></div>' +
        '<p class="muted small hg-meta">' + esc(fmtDate(g.startedAt)) + ' &middot; Mode ' + esc(modeName(g.mode)) + ' &middot; ' + last + '/' + g.maxRounds + ' ronde</p>' +
        '<div class="small hg-pl">' + g.players.map((p) => '<div class="hg-p"><span>' + esc(p.name) + '</span>' + typeTag(p) + '</div>').join('') + '</div>' +
        (win ? '<p class="small">Pemenang: <b>' + win + '</b></p>' : '<p class="muted small">Game tidak sampai selesai (data sampai ronde ' + last + ' tetap tersimpan).</p>') +
        '<button class="btn small-btn" data-action="histOpen" data-id="' + esc(g.id) + '">Lihat semua langkah</button></div>';
    }).join('');
    const confirm = S && S.histConfirm
      ? '<div class="card bad"><p class="small">Hapus seluruh history yang tersimpan? Tindakan ini tidak bisa dibatalkan.</p><div class="row"><button class="btn" data-action="histClearNo">Batal</button><button class="btn primary" data-action="histClearYes">Ya, hapus semua</button></div></div>'
      : '<button class="btn small-btn" data-action="histClear"' + (games.length ? '' : ' disabled') + '>Hapus semua history</button>';
    return screen('<div class="top"><h2>History</h2></div>' +
      '<p class="muted small">Menyimpan ' + H.MAX_GAMES + ' game terakhir di perangkat ini. Semua langkah dicatat: alokasi pemain, bot, dan pemakaian kartu. Bot Sulit ikut belajar dari kebiasaan terbaru pemain.</p>' +
      (cards || '<div class="card"><p class="muted">Belum ada game yang tercatat. Mainkan satu game, lalu kembali ke sini.</p></div>') +
      '<div class="card"><h3>Penyimpanan</h3><p class="muted small">History: ' + kb(b.history) + ' &middot; Memori AI: ' + kb(b.memory) + ' (' + profiles + ' profil pemain).</p>' +
      '<p class="muted small">Data pembelajaran yang sudah lama tidak diperbarui (60 hari) dihapus otomatis. Lima history terakhir selalu dipertahankan.</p>' +
      '<div class="row"><button class="btn small-btn" data-action="histExport" data-id="all"' + (games.length ? '' : ' disabled') + '>Unduh semua (JSON)</button><button class="btn small-btn" data-action="histPrune">Bersihkan data usang</button></div>' +
      confirm + (S && S.histMsg ? '<p class="small up">' + esc(S.histMsg) + '</p>' : '') + '</div>' +
      '<button class="btn" data-action="menu">Kembali</button>');
  }

  // ---------- Detail ----------
  function perfTable(g, an) {
    const rows = an.map((a) => {
      const bot = a.type !== 'human', hard = a.type === 'hard';
      const dom = (o) => { const k = Object.keys(o).sort((x, y) => o[y] - o[x])[0]; return k ? k + ' (' + o[k] + 'x)' : '-'; };
      return '<tr><td class="nm">' + esc(a.name) + ' ' + typeTag(a) + '</td>' +
        '<td data-l="Menang serang">' + a.atkWins + '/' + a.atkBattles + ' (' + pct(a.atkWins, a.atkBattles) + ')</td>' +
        '<td data-l="Bertahan">' + a.defHeld + '/' + a.defBattles + ' (' + pct(a.defHeld, a.defBattles) + ')</td>' +
        '<td data-l="Chip serang/ronde">' + (a.rounds ? (a.atkChips / a.rounds).toFixed(1) : '-') + '</td>' +
        '<td data-l="Chip dari battle" class="' + (a.battleNet > 0 ? 'up' : a.battleNet < 0 ? 'down' : '') + '">' + sign(a.battleNet) + '</td>' +
        '<td data-l="Kartu dipakai">' + a.cards + '</td>' +
        '<td data-l="Prediksi tepat">' + (hard && a.predTotal ? a.predHits + '/' + a.predTotal + ' (' + pct(a.predHits, a.predTotal) + '), selisih rata-rata ' + (a.predErr / a.predTotal).toFixed(2) : bot ? '-' : '-') + '</td>' +
        '<td data-l="Gaya / risiko">' + (bot ? esc(dom(a.styles)) + (hard ? ' / ' + esc(dom(a.risks)) : '') : '-') + '</td></tr>';
    }).join('');
    return '<h3>Analisis kinerja</h3><div class="card"><div class="scroll"><table class="sum"><thead><tr><th>Pemain</th><th>Menang serang</th><th>Bertahan</th><th>Chip serang/ronde</th><th>Chip dari battle</th><th>Kartu</th><th>Prediksi tepat</th><th>Gaya / risiko</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted small">Prediksi bot dianggap tepat jika selisih dengan pertahanan sebenarnya &le; ' + HC.History.HIT_ERR + ' chip. Hanya dihitung untuk petak yang diserang bot.</p></div>';
  }

  function learnCard(g) {
    const ids = Object.keys(g.learn || {});
    const bots = g.bots || {};
    if (!ids.length && !Object.keys(bots).length) return '';
    const start = ids.map((k) => {
      const l = g.learn[k];
      return '<p class="small"><b>' + esc(pname(g, Number(k))) + '</b> memulai ' + (l
        ? 'dengan bekal dari ' + l.matches + ' game' + (l.recentGames ? ' (termasuk ' + l.recentGames + ' history terbaru)' : '') + ': agresivitas lawan ' + l.aggression + ', porsi serangan ' + l.avgAtkShare + ', serangan besar ' + l.heavyAttack + '.'
        : 'tanpa data pemain ini (belum ada pembelajaran tersimpan).') + '</p>';
    }).join('');
    const after = Object.keys(bots).filter((k) => bots[k].level === 'hard').map((k) => {
      const b = bots[k], opp = Object.keys(b.opponents || {}).map((oid) => {
        const o = b.opponents[oid], top = Object.keys(o.traits || {}).sort((x, y) => o.traits[y] - o.traits[x]).slice(0, 3).map((t) => (TRAIT[t] || t) + ' ' + o.traits[t]).join(', ');
        return '<li>' + esc(pname(g, Number(oid))) + ': ' + (top || 'belum ada data') + ' <span class="muted">(dilihat ' + o.roundsSeen + ' ronde, keyakinan ' + o.confidence + ')</span></li>';
      }).join('');
      return '<p class="small"><b>' + esc(pname(g, Number(k))) + '</b> di akhir game: akurasi prediksi internal ' + b.eval.hits + '/' + b.eval.total + ', laju eksplorasi ' + b.explorationRate + ', pembukaan ' + esc(b.openingPattern || '-') + '. Hasil pengamatan lawan:</p>' + (opp ? '<ul class="fx">' + opp + '</ul>' : '');
    }).join('');
    return '<h3>Pembelajaran bot</h3><div class="card prose">' + start + after + '</div>';
  }

  function roundHtml(g, rd) {
    const T = g.territories || 5;
    const chips = g.players.map((p) => {
      const c = rd.chips, i = p.id, cardD = c.afterCards[i] - c.start[i], other = c.end[i] - c.afterBattle[i];
      const out = rd.out.includes(p.id) ? ' <small class="bad-t">tereliminasi</small>' : '';
      return '<div class="pc"><span>' + esc(p.name) + out + '</span><b>' + c.start[i] + ' &rarr; ' + c.end[i] + '</b></div>' +
        '<div class="hd muted small">kartu ' + sign(cardD) + ' &middot; battle ' + sign(c.battle[i]) + ' &middot; lain ' + sign(other) + '</div>';
    }).join('');
    const moves = g.players.filter((p) => rd.moves[p.id]).map((p) => {
      const m = rd.moves[p.id], tot = m.def.reduce((a, b) => a + b, 0), atk = m.atk.reduce((a, b) => a + b.amt, 0);
      const def = m.def.map((v, t) => '<span class="dv" title="Lokasi ' + letter(t) + '"><i>' + letter(t) + '</i><b>' + v + '</b></span>').join('');
      const atks = m.atk.length ? m.atk.map((a) => '<span class="chip">&rarr; ' + esc(pname(g, a.to)) + ' &middot; ' + letter(a.loc) + ' &middot; ' + a.amt + ' chip</span>').join('') : '<span class="muted small">Tidak menyerang</span>';
      return '<div class="hp"><div class="hp-top"><b>' + esc(p.name) + '</b>' + typeTag(p) + '<span class="muted small">bertahan ' + tot + ' &middot; serang ' + atk + '</span></div><div class="hp-def">' + def + '</div><div class="calc">' + atks + '</div></div>';
    }).join('');
    const cardRows = [];
    rd.dealt.forEach((d) => cardRows.push('<li>' + esc(pname(g, d.p)) + ' menerima <b>' + esc(d.name) + '</b> (Tier ' + d.tier + ')</li>'));
    rd.cards.forEach((c) => cardRows.push('<li>' + esc(pname(g, c.p)) + ' memakai <b>' + esc(c.name) + '</b> (Tier ' + c.tier + '): ' + esc(c.text) + (c.note ? ' <span class="muted">&mdash; ' + esc(c.note) + '</span>' : '') + '</li>'));
    const cards = cardRows.length ? '<h4>Kartu</h4><ul class="fx">' + cardRows.join('') + '</ul>' : '<h4>Kartu</h4><p class="muted small">Tidak ada kartu yang dibagikan atau dipakai.</p>';
    const battles = rd.battles.length ? rd.battles.map((b) => {
      const rows = b.rows.map((x) => '<span class="chip ' + (x.won ? 'up' : 'down') + '">' + esc(pname(g, x.p)) + ' ' + (x.role === 'D' ? 'bertahan' : 'menyerang') + ' ' + x.base + (x.pow !== x.base ? '&rarr;' + x.pow : '') + ' &middot; ' + (x.won ? (b.winners.length > 1 ? 'seri' : 'menang') : 'kalah') + ' ' + sign(x.d) + '</span>').join('');
      return '<div class="hb"><div class="hb-top"><b>Lokasi ' + letter(b.loc) + '</b> <span class="muted small">milik ' + esc(pname(g, b.def)) + '</span></div><div class="calc">' + rows + '</div>' +
        (b.headline ? '<p class="small">' + esc(b.headline) + '</p>' : '') + (b.fx && b.fx.length ? '<ul class="fx small">' + b.fx.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') + '</div>';
    }).join('') : '<p class="muted small">Tidak ada serangan di ronde ini.</p>';
    const botIds = Object.keys(rd.bots || {});
    const bots = botIds.length ? '<h4>Bot</h4>' + botIds.map((k) => {
      const b = rd.bots[k];
      const preds = (b.preds || []).map((pr) => {
        const mv = rd.moves[pr.p], actual = mv ? mv.def[pr.loc] : null;
        if (actual == null) return '';
        const err = Math.abs(actual - pr.pred), hit = err <= HC.History.HIT_ERR;
        return '<span class="chip ' + (hit ? 'up' : 'down') + '">tebak ' + esc(pname(g, pr.p)) + ' ' + letter(pr.loc) + ': ' + pr.pred + ' &rarr; asli ' + actual + '</span>';
      }).join('');
      return '<p class="small"><b>' + esc(pname(g, Number(k))) + '</b>: gaya ' + esc(b.style || '-') + (b.risk ? ', risiko ' + esc(b.risk) : '') + '</p>' + (preds ? '<div class="calc">' + preds + '</div>' : '');
    }).join('') : '';
    const quest = rd.quest && rd.quest.length ? '<h4>Side quest</h4><ul class="fx">' + rd.quest.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '';
    return '<h4>Chip (awal &rarr; akhir ronde)</h4><div class="hchips">' + chips + '</div>' + '<h4>Langkah semua pemain</h4>' + moves + cards + '<h4>Pertarungan</h4>' + battles + bots + quest;
  }

  function historyGame(S) {
    const H = HC.History, g = H && S ? H.get(S.histSel) : null;
    if (!g) return screen('<h2>History</h2><div class="card"><p class="muted">Game ini tidak ditemukan (mungkin sudah tergeser oleh game yang lebih baru).</p></div><button class="btn" data-action="histBack">Kembali</button>');
    const an = H.analyze(g), idx = H.list().findIndex((x) => x.id === g.id), done = g.status === 'done';
    const players = g.players.map((p) => '<div class="hplayer"><span>' + esc(p.name) + '</span>' + typeTag(p) + '</div>').join('');
    const rank = done && g.result ? '<h3>Hasil akhir</h3>' + g.result.ranking.map((r, i) => '<div class="card rank hr-rank' + (g.result.winners.includes(r.id) ? ' champ' : '') + '"><span><i class="place">' + (i + 1) + '</i>' + esc(pname(g, r.id)) + (r.out ? ' (tereliminasi)' : '') + '</span><b>' + r.coins + ' chip</b></div>').join('') : '';
    const rounds = g.rounds.map((rd) => {
      const ends = g.players.map((p) => esc(p.name) + ' ' + rd.chips.end[p.id]).join(' &middot; ');
      return '<details class="fold hr"><summary><span><b>Ronde ' + rd.r + '</b></span><span class="muted small">' + ends + '</span></summary><div class="hr-in">' + roundHtml(g, rd) + '</div></details>';
    }).join('');
    return screen('<div class="top"><button class="btn small-btn" data-action="histBack">&larr; Daftar</button></div>' +
      '<h2>Game #' + (idx + 1) + ' &middot; Mode ' + esc(modeName(g.mode)) + '</h2>' +
      '<p class="muted small">' + esc(fmtDate(g.startedAt)) + ' &middot; ' + g.rounds.length + '/' + g.maxRounds + ' ronde tercatat &middot; ' + (done ? 'selesai' : 'belum selesai') + (g.slim ? ' &middot; versi ringan (teks efek kartu dibuang karena penyimpanan penuh)' : '') + '</p>' +
      '<div class="hplayers">' + players + '</div>' + rank + perfTable(g, an) + learnCard(g) +
      '<h3>Semua ronde</h3><p class="muted small">Ketuk ronde untuk membuka alokasi, kartu, pertarungan, dan prediksi bot.</p>' + (rounds || '<div class="card"><p class="muted">Belum ada ronde yang selesai.</p></div>') +
      '<div class="row"><button class="btn small-btn" data-action="histExport" data-id="' + esc(g.id) + '">Unduh game ini (JSON)</button></div>' +
      (S.histMsg ? '<p class="small up">' + esc(S.histMsg) + '</p>' : '') +
      '<button class="btn" data-action="histBack">Kembali ke daftar</button>');
  }

  HC.UI = HC.UI || {};
  HC.UI.history = history;
  HC.UI.historyGame = historyGame;
})(globalThis.HC);
