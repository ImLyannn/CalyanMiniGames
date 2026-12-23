globalThis.HC = globalThis.HC || {};
// Hanya rendering HTML (string). Tidak mengubah state game.
(function (HC) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const screen = (inner) => '<main class="screen">' + inner + '</main>';
  const L = HC.locName;
  const opt = (v, label, sel) => '<option value="' + v + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>';
  const nm = (s, id) => esc(s.players[id].name);
  const sign = (n) => (n > 0 ? '+' : '') + n;
  const modeId = (S) => (S && S.mode) || HC.Config.mode;
  const cfgOf = (S) => HC.modeCfg(modeId(S));   // pengaturan mode yang dipilih (menu) - dipakai di aturan dan setup

  const board = (s) => '<div class="board">' + s.players.map((p) => '<div class="pc' + (p.eliminated ? ' out' : '') + '"><span>' + esc(p.name) + '</span><b>' + p.coins + '</b></div>').join('') + '</div>';
  const pill = (t) => '<div class="pill">' + t + '</div>';
  const roundTag = (s, label) => pill(label + ' - Ronde ' + s.round + '/' + s.cfg.maxRounds);

  // Tumpukan chip (hanya hiasan). kind: def (gading), atk (merah), rsv (kuningan). Maksimal 9 keping terlihat.
  const pile = (n, kind) => '<span class="pile pk-' + kind + '" aria-hidden="true">' + '<i class="disc"></i>'.repeat(Math.max(0, Math.min(n, 9))) + '</span>';
  const ICON_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  const ICON_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  const muted = () => !!(HC.FX && HC.FX.isMuted && HC.FX.isMuted());
  const soundBtn = () => '<button class="btn sq ghost snd" data-action="sfx" aria-label="Suara dan getar" aria-pressed="' + (muted() ? 'false' : 'true') + '">' + (muted() ? ICON_OFF : ICON_ON) + '</button>';
  const helpBtn = () => '<button class="btn sq ghost help-btn" data-action="openHelp" aria-label="Info ronde dan panduan">?</button>';
  const topActs = (withHelp) => '<div class="top-acts">' + (withHelp ? helpBtn() : '') + soundBtn() + '</div>';
  // Tombol yang harus ditahan: data-action dipakai papan ketik (Enter/Spasi), data-hc dipakai sentuhan/mouse (ditahan data-ms milidetik).
  const holdBtn = (action, ms, label, extra) => '<button class="btn primary hold" data-action="' + action + '" data-hc="' + action + '" data-ms="' + ms + '"' + (extra || '') + '><i class="fill" aria-hidden="true"></i><span class="lbl">' + label + '</span></button>';
  // Tekanan 0..1: seberapa banyak chip yang dipertaruhkan dari yang bisa dipertaruhkan (semua dialokasikan = 1).
  function tension(s, pid) {
    const v = HC.State.check(s, pid), floor = s.cfg.territories * s.cfg.minDefense, room = s.players[pid].coins - floor;
    return room <= 0 ? 0 : Math.min(1, Math.max(0, (v.used - floor) / room));
  }


  const menu = () => screen('<div class="top end">' + soundBtn() + '</div><div class="hero"><div class="hero-pile" aria-hidden="true">' + pile(3, 'rsv') + pile(5, 'def') + pile(4, 'atk') + '</div>' +
    '<h1 class="logo">Hidden Chip</h1><p class="muted center tagline">Bagi chip secara rahasia, serang, bertahan, dan tebak langkah lawan.</p></div>' +
    '<div class="stack"><button class="btn primary" data-action="setup">Play</button><button class="btn" data-action="rules">How to Play</button><button class="btn" data-action="history">History</button><button class="btn" data-action="settings">Settings</button><a class="btn" href="../../index.html">Exit</a></div>');

  const TARGET = { none: 'Tanpa target', opp: 'Target: 1 lawan', opp2: 'Target: 2 lawan berbeda', enemyLoc: 'Target: lokasi lawan', enemyLoc2: 'Target: 2 lokasi lawan berbeda', ownLoc: 'Target: lokasimu', ownLoc2: 'Target: 2 lokasimu berbeda' };
  // Deskripsi kartu: kartu dengan dua efek menampilkan keduanya (teks dari definisi kartu, sama dengan nilai yang dihitung).
  const descHtml = (c) => esc(c.desc);
  const TIER = { 1: 'Tier 1 - Basic Strategy', 2: 'Tier 2 - Advanced Strategy', 3: 'Tier 3 - Elite Strategy' };
  function cardGuide(S) {
    const tiers = [1, 2, 3].map((t) => '<h3>' + TIER[t] + '</h3><div class="gcards">' + HC.Cards.CARDS.filter((c) => c.tier === t).map((c) =>
      '<div class="gcard t' + t + '"><div class="gtop"><b>' + esc(c.name) + '</b><span class="tag">Tier ' + t + '</span></div><div class="muted small">' + c.category + ' - ' + TARGET[c.target] + '</div><p>' + descHtml(c) + '</p></div>').join('') + '</div>').join('');
    const dr = (cfgOf(S).dealRounds.length ? cfgOf(S).dealRounds : HC.Modes.card.cfg.dealRounds).join(', ');
    return '<h2>Panduan Kartu</h2><div class="card prose"><p><b>Cara dapat kartu.</b> Kartu hanya ada di Card Mode dan Complex Mode. Kartu dibagikan di ronde ' + dr + '. Urutan tier diacak tiap game dan sama untuk semua pemain: di tiap pembagian semua pemain mendapat satu kartu dari tier yang sama, jadi tidak ada yang punya dua kartu bertier sama. Satu jenis kartu hanya dimiliki satu pemain selama game.</p>' +
      '<p><b>Privasi.</b> Kepemilikan dan pemakaian kartu bersifat rahasia. Di layar hasil pertarungan, kartu yang benar-benar memengaruhi kekuatan atau perpindahan chip diungkap beserta efeknya; kartu yang tidak berpengaruh tetap rahasia. Isi kartu informasi (Insider Information dan Last Calculation) hanya terlihat oleh pemakainya. Khusus Last Calculation, pemain lain mendapat peringatan anonim di layar alokasi bahwa ada yang memakainya ronde itu (tanpa nama pemakai). Pemakai Last Calculation mengalokasikan paling akhir.</p>' +
      '<p><b>Cara pakai.</b> Di Card Phase tiap ronde (jika ada kartu), pilih Use Card, tentukan target, lalu Konfirmasi. Maksimal satu kartu per ronde, tiap kartu sekali pakai (status USED), dan keputusan tidak bisa dibatalkan. Kartu bisa disimpan dan dipakai di ronde mana pun sebelum alokasi.</p>' +
      '<p><b>Waktu efek.</b> Economy (chip tambahan, curi, pulihkan) diproses sebelum alokasi. Chip tambahan dari Payday langsung bisa dipakai untuk alokasi, lalu hilang 1 chip per ronde mulai ronde berikutnya (berkurang setelah semua battle ronde itu selesai). Pillager dihitung setelah battle: tiap kemenanganmu di petak lawan memberi peluang 70% mencuri 1 chip. Jika saldo setelah chip berkurang 5 atau kurang, pemain tereliminasi (saldo ditahan di 5). Chip tambahan yang belum habis saat game berakhir dihilangkan lebih dulu sebelum peringkat akhir. Defense, Attack, dan Manipulation menambah atau mengurangi kekuatan saat pertarungan, tanpa mengubah chip yang dipertaruhkan: yang berpindah tetap chip dasar. Information hanya terlihat olehmu.</p>' +
      '<p><b>Catatan.</b> Precision dan Double Strike hanya berlaku jika kamu menyerang lokasi yang dipilih (Precision butuh dua lokasi lawan berbeda, bonus dihitung terpisah per lokasi). Sabotage juga mengurangi serangan semua penyerang lain di lokasi target, bukan seranganmu. Counter Attack memberi +4 pertahanan ditambah +3 per pemain penyerang (maks. +13 dengan 3 penyerang), dan +1 chip jika petak itu diserang lebih dari 1 pemain. Absolute Defense menjamin satu lokasimu menang jika diserang (bukan bonus angka). Penetration mengurangi 2 kekuatan penyerang lain dan pihak bertahan di setiap lokasi yang kamu serang (kekuatanmu tidak terkena). Time Manipulation melindungi chip dasar yang kamu pertaruhkan jika kalah, tanpa mengubah siapa yang menang. Last Calculation membuatmu mengalokasikan paling akhir dan melihat pertahanan semua lawan per petak (tanpa penyerang dan jumlah serangan). Insider Information, selama 4 ronde (dihitung dari ronde pemakaian), menunjukkan seluruh kartu pemain lain (nama, tier, status AVAILABLE/USED) dan memberi 5 chip tambahan yang hanya bertahan 1 ronde dan hilang setelah battle ronde itu. Pencurian tidak bisa membuat korban turun ke 5 chip atau kurang.</p></div>' + tiers;
  }

  const npcRules = () => '<h3>Melawan NPC</h3><div class="card prose">' +
    '<p>Di Game Setup, tiap kursi bisa diisi <b>Manusia</b> atau <b>NPC</b>. Minimal satu kursi harus manusia. NPC bermain dengan aturan yang sama denganmu dan tidak bisa mengintip: keputusan dan kartu yang belum terungkap tidak pernah dibaca NPC (satu-satunya pengecualian adalah efek kartu yang memang dimilikinya, yaitu Last Calculation).</p>' +
    Object.keys(HC.NPC.LEVELS).map((k) => '<p><b>NPC ' + HC.NPC.LEVELS[k].name + '.</b> ' + esc(HC.NPC.LEVELS[k].short) + '</p>').join('') +
    '<p class="muted small">Jika semua pemain manusia tereliminasi, sisa game dimainkan otomatis oleh NPC dan kamu langsung melihat hasil akhir.</p></div>';

  const modeRules = () => '<h3>Mode Permainan</h3><div class="card prose">' +
    '<p><b>Normal Mode.</b> Tanpa kartu dan tanpa side quest. Hanya alokasi chip dan pertarungan.</p>' +
    '<p><b>Card Mode.</b> Kartu dibagikan di ronde ' + HC.Modes.card.cfg.dealRounds.join(', ') + ' (aturan kartu di bawah). Tanpa side quest.</p>' +
    '<p><b>Complex Mode.</b> Kartu seperti Card Mode, ditambah side quest dan pendapatan chip. Setiap pemain aktif mendapat ' + HC.Modes.complex.cfg.roundIncome + ' chip di awal tiap ronde (juga ronde 1), bisa langsung dialokasikan.</p>' +
    '<p><b>Crown Hunter.</b> Pemegang mahkota adalah pemain dengan chip terbanyak saat alokasi ronde itu dimulai (jika beberapa pemain seri di puncak, semuanya pemegang mahkota; jika semua pemain aktif seri, tidak ada mahkota). Setiap kali kamu memenangkan pertarungan (bertahan maupun menyerang) yang dikalahkan pemegang mahkota, kamu mendapat +' + HC.Config.crownBonus + ' chip per pertarungan, maksimal ' + HC.Config.crownMax + ' chip per pemain per ronde.</p>' +
    '<p><b>Machine Killer.</b> Menangkan ' + HC.Config.machineWins + ' pertarungan (bertahan maupun menyerang) dalam satu ronde untuk mendapat +' + HC.Config.machineBonus + ' chip, sekali per ronde.</p>' +
    '<p class="muted small">Chip bonus adalah chip baru (bukan dicuri dari lawan), dibayar setelah battle dan sebelum cek eliminasi.</p></div>';

  const rules = (S) => screen('<h2>How to Play</h2><div class="card prose">' +
    '<p>Setiap pemain mulai dengan 20 chip dan 5 lokasi. Tiap ronde, semua pemain membagi chip secara rahasia untuk bertahan dan menyerang. Menyerang tidak wajib.</p>' +
    '<p><b>Alokasi.</b> Tiap lokasi minimal 1 chip. Total alokasi tidak boleh melebihi chipmu. Chip yang tidak dialokasikan tetap aman.</p>' +
    '<p><b>Pertarungan.</b> Nilai individual tertinggi menang (serangan tidak dijumlahkan, kecuali dari pemain yang sama ke lokasi yang sama). Nilai tertinggi yang sama menang bersama. Chip pihak yang kalah menjadi hadiah untuk pemenang; sisa pembagian diundi. Chip pemenang tetap miliknya. Layar hasil menjelaskan kekuatan tiap pihak, efek kartu, alasan menang atau kalah, dan perubahan chip.</p>' +
    '<p><b>Kartu.</b> Setiap ronde diawali Card Phase, saat kartu yang kamu miliki bisa dipakai. Di Card Mode dan Complex Mode, kartu dibagikan di ronde ' + HC.Modes.card.cfg.dealRounds.join(', ') + ': semua pemain mendapat kartu dari tier yang sama (urutan tier acak tiap game), dan tidak ada yang punya dua kartu bertier sama. Kepemilikan dan pemakaian kartu bersifat rahasia sampai kartu itu memengaruhi hasil: di layar hasil pertarungan, kartu yang berpengaruh diungkap beserta efeknya (isi kartu informasi Insider Information dan Last Calculation tidak pernah diungkap). Tiap kartu sekali pakai dan efeknya berlaku di ronde itu. Card Phase dilewati jika tidak ada yang punya kartu (selalu begitu di Normal Mode).</p>' +
    '<p><b>Akhir.</b> Setelah ronde terakhir, chip terbanyak menang. Pemain dengan chip 5 atau kurang langsung tereliminasi.</p></div>' + modeRules() + npcRules() + cardGuide(S) + '<button class="btn" data-action="menu">Kembali</button>');

  const settings = (S) => {
    const memData = HC.NPCMemory ? HC.NPCMemory.load() : null;
    const totalMatches = memData ? Object.values(memData.players || {}).reduce((n, p) => n + (p.matchesObserved || 0), 0) : 0;
    const memBox = HC.NPCMemory ? '<div class="card"><h3>Memori AI (NPC Sulit)</h3><p class="muted small">' +
      (totalMatches > 0 ? 'Sudah mempelajari ' + totalMatches + ' pertandingan lokal di perangkat ini.' : 'Belum ada data pertandingan tersimpan.') +
      '</p><button class="btn small-btn" data-action="resetNpcMem">Reset Memori AI</button>' +
      (S && S.memResetMsg ? '<p class="small up">' + esc(S.memResetMsg) + '</p>' : '') + '</div>' : '';
    return screen('<h2>Settings</h2><div class="card"><label class="field">Panjang game<select data-change="rounds">' +
      HC.Config.roundOptions.map((n) => opt(n, n + ' ronde', S.rounds === n)).join('') + '</select></label>' +
      '<p class="muted">Di Card Mode dan Complex Mode, kartu dibagikan di ronde ' + HC.Modes.card.cfg.dealRounds.join(', ') + '. Semakin panjang game, semakin lama kartu bisa dipakai. Mode dipilih di Game Setup.</p></div>' +
      memBox + '<button class="btn" data-action="menu">Kembali</button>');
  };

  const setup = (S) => {
    const lv = HC.NPC.LEVELS, types = [['human', 'Manusia']].concat(Object.keys(lv).map((k) => [k, 'NPC ' + lv[k].name]));
    const taken = Object.values((S && S.botNames) || {});
    let npcN = 0;
    const seats = Array.from({ length: S.count }, (_, i) => {
      const ty = (S.seats && S.seats[i]) || 'human', isHuman = ty === 'human';
      let bName = '';
      if (!isHuman) {
        bName = (S.botNames && S.botNames[i]) || (HC.NPC.pickBotName ? HC.NPC.pickBotName(taken) : HC.NPC.NAMES[npcN++]);
        if (S.botNames && !S.botNames[i]) { S.botNames[i] = bName; taken.push(bName); }
      }
      const head = isHuman ? '<label class="field">Nama pemain ' + (i + 1) + '<input type="text" maxlength="16" value="' + esc(S.names[i]) + '" data-input="name" data-i="' + i + '"></label>'
        : '<p class="seat-name"><b>' + esc(bName) + ' (bot)</b> <span class="muted small">Pemain ' + (i + 1) + '. ' + esc(lv[ty].short) + '</span></p>';
      const segs = types.map(([k, l]) => '<button class="btn seg' + (ty === k ? ' on' : '') + '" data-action="seat" data-i="' + i + '" data-type="' + k + '">' + l + '</button>').join('');
      return '<div class="seat">' + head + '<div class="row">' + segs + '</div></div>';
    }).join('');
    const counts = [2, 3, 4].map((n) => '<button class="btn seg' + (S.count === n ? ' on' : '') + '" data-action="count" data-n="' + n + '">' + n + ' pemain</button>').join('');
    const modes = Object.keys(HC.Modes).map((k) => '<button class="btn seg' + (modeId(S) === k ? ' on' : '') + '" data-action="mode" data-mode="' + k + '">' + esc(HC.Modes[k].name) + '</button>').join('');
    return screen('<h2>Game Setup</h2><div class="card"><div class="row">' + counts + '</div>' + seats + '<h3>Mode</h3><div class="row">' + modes + '</div><p class="muted">' + esc(HC.Modes[modeId(S)].name) + ': ' + esc(HC.Modes[modeId(S)].short) + '</p><p class="muted">Panjang game: ' + S.rounds + ' ronde (ubah di Settings)</p>' + (S.setupErr ? '<p class="bad-t">' + esc(S.setupErr) + '</p>' : '') + '</div>' +
      '<button class="btn primary" data-action="start">Start Game</button><button class="btn" data-action="menu">Kembali</button>');
  };

  const handoff = (s, S) => {
    const p = s.players[S.queue[S.idx]], card = S.kind === 'card';
    const head = card ? roundTag(s, 'Card Phase') : roundTag(s, 'Fase alokasi');
    const dc = card && s.cardPhase.dealt && s.cardPhase.dealt[p.id], dealt = dc ? '<p class="center">Kamu menerima kartu baru (Tier ' + HC.Cards.get(dc).tier + ') di ronde ini.</p>' : '';
    const solo = s.npc && HC.NPC.humans(s).length === 1;   // satu manusia lawan NPC: tidak perlu serah-terima perangkat
    const sub = solo ? (card ? 'Saatnya memilih kartu atau melewatinya.' : (S.idx ? S.idx + ' NPC sudah mengunci keputusan.' : 'Semua NPC masih menunggu keputusanmu.'))
      : 'Pemain ' + (S.idx + 1) + ' dari ' + S.queue.length + '. ' + (S.idx === 0 ? 'Belum ada yang mengunci.' : S.idx + ' pemain sudah mengunci keputusan. Menunggu pemain lain.');
    return screen('<div class="top">' + head + topActs(true) + '</div><div class="lockscene"><div class="padlock" aria-hidden="true"><i></i></div>' +
      '<h2 class="center">' + (solo ? 'Giliranmu, ' + esc(p.name) : 'Serahkan perangkat ke ' + esc(p.name)) + '</h2>' + dealt +
      '<p class="muted center">' + sub + '</p></div>' +
      board(s) + holdBtn('ready', 700, solo ? 'Tahan untuk mulai' : 'Saya ' + esc(p.name) + ': tahan untuk mulai') + '<p class="muted small center">' + (solo ? 'Tahan tombol untuk membuka layar keputusanmu.' : 'Tahan tombol agar layar tidak terbuka tanpa sengaja.') + '</p>' + helpModal(s, null, S));
  };

  function cardView(c, extra) {
    const d = HC.Cards.get(c.id);
    return '<div class="gcard t' + d.tier + (c.status === 'USED' ? ' used' : '') + '"><div class="gtop"><b>' + esc(d.name) + '</b><span class="tag">Tier ' + d.tier + '</span></div>' +
      '<div class="muted small">' + d.category + ' - ' + d.duration + '</div><p>' + descHtml(d) + '</p><div class="gfoot"><span class="status ' + c.status.toLowerCase() + '">' + c.status + '</span>' + (extra || '') + '</div></div>';
  }

  // Panel Insider Information: seluruh kartu pemain lain (nama, tier, status), dibaca dari inventaris saat render. Hanya untuk pemilik efek.
  function omniPanel(s, pid) {
    const rows = HC.Cards.omniCards(s, pid), a = HC.Cards.omniActive(s, pid), rem = a ? Math.min(a.remaining, s.cfg.maxRounds - s.round) : 0;
    if (!rows) return '';
    return '<h3>Insider Information: kartu pemain lain</h3><div class=\"card prose\"><p class=\"small\"><b>Sisa durasi: ' + (rem > 0 ? rem + ' ronde setelah ronde ini' : 'ronde terakhir') + '</b></p>' +
      rows.map((r) => '<p class=\"small\"><b>' + esc(r.name) + '</b>' + (r.eliminated ? ' <small class=\"bad-t\">tereliminasi</small>' : '') + '</p>' + (r.cards.length ? '<ul class=\"fx\">' + r.cards.map((c) => '<li>' + esc(c.name) + ' - Tier ' + c.tier + ' - <span class=\"status ' + c.status.toLowerCase() + '\">' + c.status + '</span></li>').join('') + '</ul>' : '<p class=\"muted small\">Belum punya kartu.</p>')).join('') +
      '<p class=\"muted small\">AVAILABLE = kartu masih tersedia (belum digunakan). USED = kartu sudah/sedang digunakan. Informasi ini hanya untukmu.</p></div>';
  }

  // Chip sementara milik pemain (hanya dirender untuk pemiliknya): total chip sementara dan kapan chip itu hilang.
  function tempPanel(s, pid) {
    const b = HC.Economy.balances(s, pid);
    if (!b.temps.length) return '';
    return '<h3>Chip Sementara</h3><div class="card prose"><p class="small">Saldo ' + b.total + ' chip, termasuk ' + b.tempTotal + ' chip sementara.' + (b.nextFade != null ? ' Chip sementara berikutnya hilang setelah battle ronde ' + b.nextFade + '.' : '') + '</p>' +
      b.temps.map((l) => '<p class="small">' + esc(HC.Cards.get(l.cardId).name) + ': ' + l.amount + ' chip, ' + (l.status === 'scheduled' ? 'masuk di ronde ' + l.startRound : 'aktif, tersisa ' + l.left + ' chip') + (l.perRound < l.amount ? ', hilang ' + l.perRound + ' chip per ronde sampai ronde ' + l.lastFade : ', hilang setelah battle ronde ' + l.lastFade) + '.</p>').join('') +
      '<p class="muted small">Jika saldo setelah chip berkurang anda tersisa 5 atau kurang, anda tereliminasi.</p></div>';
  }

  // Panel side quest (Complex Mode): siapa pemegang mahkota ronde ini dan target bonus. Isinya informasi publik (chip semua pemain memang terlihat).
  function questPanel(s, pid) {
    if (!s.cfg.quests) return '';
    const cfg = s.cfg, crown = s.crown || [], me = pid != null && crown.includes(pid);
    const holders = crown.map((id) => esc(s.players[id].name) + ' (' + s.players[id].coins + ' chip)').join(' & ');
    const ch = !crown.length ? 'Belum ada pemegang mahkota ronde ini (semua chip sama).'
      : me ? 'Kamu pemegang mahkota ronde ini. Lawan yang mengalahkanmu di sebuah pertarungan mendapat +' + cfg.crownBonus + ' chip (maks ' + cfg.crownMax + ' per ronde).'
      : 'Target yang harus diincar: ' + holders + '. Menangkan pertarungan melawan pemegang mahkota (bertahan atau menyerang): +' + cfg.crownBonus + ' chip per pertarungan, maksimal ' + cfg.crownMax + ' chip.';
    return '<h3>Side Quest</h3><div class="card prose"><p class="small"><b>Crown Hunter.</b> ' + ch + '</p>' +
      '<p class="small"><b>Machine Killer.</b> Menangkan ' + cfg.machineWins + ' pertarungan di ronde ini: +' + cfg.machineBonus + ' chip.</p>' +
      (cfg.roundIncome ? '<p class="muted small">Pendapatan ronde +' + cfg.roundIncome + ' chip untuk setiap pemain aktif.</p>' : '') + '</div>';
  }

  // Modal tombol ? : ringkasan ronde (chip tiap pemain, target Crown Hunter, Side Quest, & fungsi seluruh kartu tanpa membocorkan kartu lawan).
  function helpModal(s, pid, S) {
    if (!s || !S || !S.help) return '';
    const crown = s.cfg.quests ? (s.crown || []) : [];
    const modeObj = HC.Modes[s.cfg.mode] || HC.Modes.card;
    const playerBoard = '<div class="board">' + s.players.map((p) => {
      const isCrown = crown.includes(p.id);
      const badge = isCrown ? '<span class="crown-tag">' + (pid === p.id ? 'Mahkota (Kamu)' : 'Target Mahkota') + '</span>' : '';
      return '<div class="pc' + (p.eliminated ? ' out' : '') + '"><span>' + esc(p.name) + badge + '</span><b>' + p.coins + '</b></div>';
    }).join('') + '</div>';
    const cardList = [1, 2, 3].map((t) => '<h4>' + TIER[t] + '</h4><div class="gcards">' + HC.Cards.CARDS.filter((c) => c.tier === t).map((c) =>
      '<div class="gcard t' + t + '"><div class="gtop"><b>' + esc(c.name) + '</b><span class="tag">Tier ' + t + '</span></div><div class="muted small">' + c.category + ' - ' + TARGET[c.target] + '</div><p class="small">' + descHtml(c) + '</p></div>').join('') + '</div>').join('');
    const cardNote = s.cfg.dealRounds.length ? '' : '<p class="muted small">Mode Normal tidak memakai kartu.</p>';
    return '<div class="modal-bg" data-action="closeHelpBg" role="dialog" aria-modal="true" aria-label="Info Ronde">' +
      '<div class="modal"><div class="modal-head"><div><b>Info Ronde ' + s.round + '/' + s.cfg.maxRounds + '</b> <span class="tag">Mode ' + esc(modeObj.name) + '</span></div>' +
      '<button class="btn sq ghost" data-action="closeHelp" aria-label="Tutup">&times;</button></div>' +
      '<div class="modal-body"><h3>Chip Pemain Ronde Ini</h3>' + playerBoard +
      questPanel(s, pid) +
      '<h3>Fungsi Keseluruhan Kartu</h3>' + cardNote + '<p class="muted small">Daftar fungsi semua kartu dalam game (tidak menampilkan kartu milik pemain lain).</p>' + cardList +
      '</div></div></div>';
  }

  // Peringatan untuk pemain lain: ada yang memakai Last Calculation ronde ini. Pemakainya tidak disebut; pemakai sendiri tidak melihat card ini.
  function surveilWarn(s, pid) {
    if (!s.surveil || !s.surveil.length || s.surveil.includes(pid)) return '';
    return '<div class="card warn-card" role="alert"><b>Peringatan</b><p class="small">Ada pemain lain yang memakai <b>Last Calculation</b> ronde ini. Dia mengalokasikan paling akhir dan bisa melihat pertahanan setiap petakmu. Identitasnya tidak diketahui.</p></div>';
  }

  function allocation(s, pid, S) {
    const p = s.players[pid], d = s.decisions[pid], v = HC.State.check(s, pid), T = s.cfg.territories;
    const others = HC.State.active(s).filter((x) => x.id !== pid);
    // Lima "file" seperti kolom papan catur: + di atas, tumpukan chip di tengah, angka, - di bawah.
    const terr = d.defense.map((val, t) => '<div class="file" data-key="def-' + t + '" data-val="' + val + '"><button class="btn sq-hit add" data-hold data-t="' + t + '" data-d="1" aria-label="Tambah chip di ' + L(t) + '"' + (v.remaining < 1 ? ' disabled' : '') + '>+</button>' +
      '<div class="cell ' + (t % 2 ? 'dk' : 'lt') + '"><span class="fl">' + L(t).replace('Lokasi ', '') + '</span>' + pile(val, 'def') + '</div>' +
      '<input type="number" inputmode="numeric" pattern="[0-9]*" min="1" step="1" value="' + val + '" data-change="def" data-t="' + t + '" aria-label="Pertahanan ' + L(t) + '">' +
      '<button class="btn sq-hit sub" data-hold data-t="' + t + '" data-d="-1" aria-label="Kurangi chip di ' + L(t) + '"' + (val <= s.cfg.minDefense ? ' disabled' : '') + '>&minus;</button></div>').join('');
    // Satu lokasi lawan hanya boleh diserang sekali: lokasi yang sudah dipakai serangan lain dinonaktifkan; lawan yang semua lokasinya terpakai juga.
    const optD = (v, label, sel, dis) => '<option value="' + v + '"' + (sel ? ' selected' : '') + (dis ? ' disabled' : '') + '>' + esc(label) + '</option>';
    const locOpts = (a, i) => Array.from({ length: T }, (_, t) => optD(t, L(t), t === a.territory, t !== a.territory && HC.Allocation.isTaken(d, a.targetId, t, i))).join('');
    const tgtOpts = (a, i) => others.map((o) => optD(o.id, o.name, o.id === a.targetId, o.id !== a.targetId && !HC.Allocation.freeSlot(d, [o.id], s.cfg, i, o.id))).join('');
    const canAdd = !!HC.Allocation.freeSlot(d, others.map((o) => o.id), s.cfg);
    const atk = d.attacks.map((a, i) => '<div class="atk" data-key="atk-' + i + '" data-val="' + a.amount + '"><label class="f-t"><span>Lawan</span><select data-change="atkTarget" data-i="' + i + '" aria-label="Target">' + tgtOpts(a, i) + '</select></label>' +
      '<label class="f-l"><span>Lokasi</span><select data-change="atkTerr" data-i="' + i + '" aria-label="Lokasi target">' + locOpts(a, i) + '</select></label>' +
      '<div class="f-a"><span>Chip</span><div class="step"><button class="btn sq" data-hold data-kind="atk" data-i="' + i + '" data-d="-1" aria-label="Kurangi serangan"' + (a.amount <= 1 ? ' disabled' : '') + '>&minus;</button>' +
      '<input type="number" inputmode="numeric" pattern="[0-9]*" min="1" step="1" value="' + a.amount + '" data-change="atkAmt" data-i="' + i + '" aria-label="Chip serangan">' +
      '<button class="btn sq" data-hold data-kind="atk" data-i="' + i + '" data-d="1" aria-label="Tambah serangan"' + (v.remaining < 1 ? ' disabled' : '') + '>+</button></div></div>' +
      '<button class="btn sq f-x" data-action="atkDel" data-i="' + i + '" aria-label="Hapus serangan">&times;</button></div>').join('');
    const mine = s.roundCards.filter((rc) => rc.playerId === pid);
    const keepNote = (rc) => rc.cardId === 'omniscience' || rc.cardId === 'surveillance';
    const cards = mine.length ? '<h3>Kartu aktif ronde ini</h3><div class="card">' + mine.map((rc) => '<div class="cl"><span>' + esc(rc.text) + '</span>' + (keepNote(rc) && rc.note ? '<span class="muted">' + esc(rc.note) + '</span>' : '') + '</div>').join('') + '</div>' : '';
    const lv = s.intel[pid], il = lv ? HC.Cards.intelLines(s, pid) : [];
    const gi = lv ? '<h3>Last Calculation: pertahanan lawan</h3><div class="card prose">' +
      (il.length ? il.map((l) => '<p class="small">' + esc(l) + '</p>').join('') : '<p class="muted small">Belum ada lawan yang mengunci keputusan.</p>') + '<p class="muted small">Penyerang dan jumlah serangan tidak terlihat. Informasi ini hanya untukmu.</p></div>' : '';
    return screen('<div class="top">' + roundTag(s, 'Fase alokasi') + '<div class="who">' + esc(p.name) + '</div>' + topActs(true) + '</div>' +
      '<div class="hud"><div class="stats"><div class="card"><span class="muted">Chip</span><b>' + p.coins + '</b></div><div class="card"><span class="muted">Bertahan</span><b>' + v.defense + '</b></div>' +
      '<div class="card"><span class="muted">Serang</span><b>' + v.attack + '</b></div><div class="card' + (v.remaining < 0 ? ' bad' : '') + '"><span class="muted">Sisa</span><b>' + v.remaining + '</b></div></div></div>' +
      '<details class="fold"><summary>Chip semua pemain</summary>' + board(s) + '</details>' +
      surveilWarn(s, pid) +
      omniPanel(s, pid) + tempPanel(s, pid) + gi + cards +
      '<section class="zone def"><h3>Pertahanan <small class="muted">tiap lokasi minimal ' + s.cfg.minDefense + ' chip</small></h3><div class="files">' + terr + '</div></section>' +
      '<section class="zone att"><h3>Serangan <small class="muted">tidak wajib</small></h3><div class="card">' + (atk || '<p class="muted">Belum ada serangan. Menyerang tidak wajib.</p>') + '<button class="btn wide" data-action="atkAdd"' + (v.remaining < 1 || !canAdd ? ' disabled' : '') + '>+ Tambah serangan</button>' + (others.length && !canAdd ? '<p class="muted small">Semua lokasi lawan sudah kamu serang. Ubah jumlah chip atau hapus serangan.</p>' : '<p class="muted small">Satu lokasi lawan hanya bisa diserang sekali; tambah atau kurangi chip untuk mengubah kekuatannya.</p>') + '</div></section>' +
      '<div class="dock">' + (v.errors.length ? '<ul class="errors">' + v.errors.map((e) => '<li>' + esc(e) + '</li>').join('') + '</ul>' : '') +
      '<div class="tray"><div class="rsv-box" title="Chip yang tidak dialokasikan tetap aman">' + pile(v.remaining, 'rsv') + '<div class="rsv-n"><b>' + v.remaining + '</b><span class="muted small">Cadangan</span></div></div>' +
      holdBtn('lock', 1500, 'Tahan untuk kunci', v.valid ? '' : ' disabled') + '</div><p class="muted small center kbd-hint">Atau tekan <kbd>Enter</kbd> untuk mengunci.</p></div>' + helpModal(s, pid, S));
  }

  function cardTurn(s, pid, S) {
    const p = s.players[pid], cp = s.cardPhase, usedUp = (cp.used[pid] || 0) >= s.cfg.cardsUsablePerPhase;
    const opps = HC.State.active(s).filter((x) => x.id !== pid);
    const inv = p.cards.length ? p.cards.map((c) => cardView(c, c.status === 'AVAILABLE' ? '<button class="btn small-btn" data-action="pickCard" data-id="' + c.id + '"' + (usedUp ? ' disabled' : '') + '>Use Card</button>' : '')).join('') : '<p class="muted">Belum punya kartu.</p>';
    let form = '';
    if (S.pick) {
      const card = HC.Cards.get(S.pick), q = S.params, f = [], md = card.modes[0];
      const oppSel = (key, label, sel) => '<label class="field">' + label + '<select data-change="cp" data-k="' + key + '">' + opps.map((o) => opt(o.id, o.name, o.id === sel)).join('') + '</select></label>';
      // pilihan lokasi: opsi yang membuat dua target sama dinonaktifkan (disabled)
      const locSel = (key, label, sel, taken) => '<label class="field">' + label + '<select data-change="cp" data-k="' + key + '">' + Array.from({ length: s.cfg.territories }, (_, t) => '<option value="' + t + '"' + (t === sel ? ' selected' : '') + (taken && taken(t) ? ' disabled' : '') + '>' + L(t) + '</option>').join('') + '</select></label>';
      if (md) {
        if (md.target === 'opp') f.push(oppSel('player', 'Lawan', q.player));
        if (md.target === 'opp2') { f.push(oppSel('player', 'Lawan pertama', q.player)); if (opps.length > 1) f.push(oppSel('player2', 'Lawan kedua', q.player2)); }
        if (md.target === 'enemyLoc') { f.push(oppSel('player', 'Lawan', q.player)); f.push(locSel('loc', 'Lokasi', q.loc)); }
        if (md.target === 'enemyLoc2') {
          f.push(oppSel('player', 'Lawan (lokasi 1)', q.player)); f.push(locSel('loc', 'Lokasi 1', q.loc));
          f.push(oppSel('player2', 'Lawan (lokasi 2)', q.player2)); f.push(locSel('loc2', 'Lokasi 2', q.loc2, (t) => q.player === q.player2 && t === q.loc));
        }
        if (md.target === 'ownLoc') f.push(locSel('loc', 'Lokasi', q.loc));
        if (md.target === 'ownLoc2') { f.push(locSel('loc', 'Lokasi 1', q.loc)); f.push(locSel('loc2', 'Lokasi 2', q.loc2, (t) => t === q.loc)); }
      }
      const verr = md ? HC.Cards.validateUse(s, pid, card.id, q) : null;
      form = '<div class="card"><h3>Gunakan ' + esc(card.name) + '</h3>' + (md ? (f.join('') || '<p class="muted">Tidak perlu target.</p>') + (md.desc ? '<p class="muted small">' + esc(md.desc) + '</p>' : '') : '') +
        (verr ? '<p class="bad-t">' + esc(verr) + '</p>' : '') + (S.err ? '<p class="bad-t">' + esc(S.err) + '</p>' : '') +
        '<div class="row"><button class="btn primary" data-action="useCard"' + (!md || verr ? ' disabled' : '') + '>Konfirmasi</button><button class="btn" data-action="cancelPick">Batal</button></div></div>';
    }
    return screen('<div class="top">' + roundTag(s, 'Card Phase') + '<div class="who">' + esc(p.name) + '</div>' + topActs(true) + '</div>' + omniPanel(s, pid) + tempPanel(s, pid) +
      '<p class="muted">Pilih satu kartu untuk dipakai sekarang (efeknya berlaku di ronde ini), atau simpan. Keputusan tidak bisa dibatalkan setelah dikonfirmasi.</p><div class="gcards">' + inv + '</div>' + form +
      (S.pick ? '' : '<button class="btn" data-action="skipCard">' + (usedUp ? 'Lanjut' : 'Simpan kartu & lanjut') + '</button>') + helpModal(s, pid, S));
  }

  const cardResult = (S, s, pid) => screen('<div class="top">' + (s ? roundTag(s, 'Informasi kartu') : '') + topActs(!!s) + '</div><h2>Informasi kartu</h2><div class="card prose">' + S.cardMsg.map((l) => '<p>' + esc(l) + '</p>').join('') + '</div><p class="muted">Informasi ini hanya untukmu. Jangan tunjukkan ke pemain lain.</p><button class="btn primary" data-action="cardNext">Lanjut</button>' + helpModal(s, pid, S));

  const STATUS = { menang: 'Menang', kalah: 'Kalah', seri: 'Seri' };
  const KIND = { defense: 'Pertahanan berhasil', attack: 'Lokasi direbut', draw: 'Seri' };
  const dimOf = (x) => (x.role === 'defense' ? 'Pertahanan' : 'Serangan');
  // Dua kekuatan tertinggi selisih 0 atau 1: reveal diperlambat supaya terasa tegang.
  const isClose = (rows) => { const p = rows.map((x) => x.power).sort((m, n) => n - m); return p.length > 1 && p[0] - p[1] <= 1; };
  // Layar hasil: semua teks berasal dari s.result.report (dicatat di Round.resolve), bukan dihitung ulang di sini.
  // Tanpa JavaScript animasi, kartu tampil sudah terbuka; main.js menutupnya lalu membukanya satu per satu.
  function battle(s, S) {
    const cards = s.result.report.battles.map((b) => {
      const max = Math.max(...b.rows.map((x) => x.power), 1);
      const tiles = b.rows.map((x) => '<div class="tile ' + x.role + ' ' + (x.won ? 'win' : 'lose') + '" data-to="' + x.power + '"><span class="tn">' + esc(x.name) + '</span><small class="tr">' + (x.role === 'defense' ? 'bertahan' : 'menyerang') + '</small>' +
        '<div class="medal"><b class="pw">' + x.power + '</b></div><span class="ts ' + x.status + '">' + STATUS[x.status] + '</span>' +
        '<span class="td ' + (x.delta > 0 ? 'up' : x.delta < 0 ? 'down' : '') + '">' + (x.delta ? sign(x.delta) + ' chip' : '&nbsp;') + '</span></div>').join('');
      const rows = b.rows.map((x) => {
        const calc = '<span class="chip">Dasar ' + x.base + '</span>' + x.steps.map((st) => '<span class="chip ' + (st.value > 0 ? 'up' : 'down') + '">' + sign(st.value) + ' ' + esc(st.name) + '</span>').join('') + '<span class="chip eq">= ' + x.power + (x.clamped ? ' (minimal 0)' : '') + '</span>';
        return '<div class="pr ' + (x.won ? 'win' : 'lose') + '"><div class="pr-top"><span class="pr-n">' + esc(x.name) + ' <small class="muted">' + (x.role === 'defense' ? 'bertahan' : 'menyerang') + '</small></span><span class="st ' + x.status + '">' + STATUS[x.status] + '</span></div>' +
          '<div class="part"><span class="muted small">' + dimOf(x) + '</span><div class="bar"><i style="width:' + Math.round((x.power / max) * 100) + '%"></i></div><b>' + x.power + '</b></div>' +
          '<div class="calc">' + calc + '</div><p class="coin ' + (x.delta > 0 ? 'up' : x.delta < 0 ? 'down' : '') + '">' + esc(x.coin) + '</p></div>';
      }).join('');
      const fx = b.effects.length ? '<h4>Efek kartu</h4><ul class="fx">' + b.effects.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '';
      return '<div class="card battle reveal bt-' + b.kind + '" data-kind="' + b.kind + '" data-close="' + (isClose(b.rows) ? 1 : 0) + '"><div class="bt-head"><h3>' + esc(b.title) + ' <small class="muted">milik ' + esc(b.defenderName) + '</small></h3><span class="badge ' + b.kind + '">' + KIND[b.kind] + '</span></div>' +
        '<div class="duel">' + tiles + '</div><p class="bt-line"><b>' + esc(b.headline) + '</b></p>' +
        '<details class="fold more"><summary>Lihat rincian</summary><div class="more-in">' + rows + '<div class="reason"><b>Alasan.</b> ' + esc(b.reason) + (b.note ? '<br><span class="muted small">' + esc(b.note) + '</span>' : '') + '</div>' + fx + '</div></details></div>';
    }).join('');
    return screen('<div class="top">' + roundTag(s, 'Fase pertarungan') + topActs(true) + '</div><h2>Hasil pertarungan</h2>' +
      (cards ? '<div class="rv-bar"><button class="btn ghost small-btn" data-action="skipReveal">Lewati animasi</button></div>' + cards : '<div class="card"><p class="muted">Tidak ada serangan di ronde ini, jadi tidak ada chip yang berpindah.</p></div>') +
      '<button class="btn primary" data-action="summary">Round Summary</button>' + helpModal(s, null, S));
  }


  // Rincian chip per pemain: chip awal -> kartu ekonomi -> chip sebelum battle -> tiap lokasi -> chip akhir.
  function coinBreakdown(c) {
    const net = c.end - c.start, row = (t, v, cls) => '<div class="cl"><span>' + t + '</span><b class="' + (cls || '') + '">' + v + '</b></div>';
    return '<details class="fold bd"><summary><span>' + esc(c.name) + (c.eliminated ? ' <small class="bad-t">tereliminasi</small>' : '') + '</span><b class="' + (net > 0 ? 'up' : net < 0 ? 'down' : '') + '">' + sign(net) + ' chip</b></summary><div class="bdc">' +
      row('Chip awal ronde', c.start) +
      c.cardLines.map((l) => row(esc(l.text), sign(l.amount), l.amount > 0 ? 'up' : 'down')).join('') +
      (c.cardLines.length ? row('Chip sebelum battle', c.afterCards) : '') +
      (c.battleLines.length ? c.battleLines.map((l) => row(esc(l.text), sign(l.delta), l.delta > 0 ? 'up' : l.delta < 0 ? 'down' : '')).join('') : row('Tidak terlibat battle di ronde ini', '0')) +
      row('Total perubahan dari battle', sign(c.battleTotal), c.battleTotal > 0 ? 'up' : c.battleTotal < 0 ? 'down' : '') +
      (c.fadeLines.length ? row('Chip setelah battle', c.afterBattle) + c.fadeLines.map((l) => row(esc(l.text), l.amount ? sign(l.amount) : '0', l.amount < 0 ? 'down' : '')).join('') : '') +
      row('<b>Chip akhir</b>', c.end) + '</div></details>';
  }

  // Penjelasan efek kartu ekonomi dan chip sementara (hanya scope public; penjelasan kartu informasi tidak ditampilkan di layar bersama).
  const cardNotesView = (cards) => { const pub = cards.filter((c) => c.scope === 'public'); return pub.length ? '<h3>Efek kartu ronde ini</h3><div class="card"><ul class="fx">' + pub.map((c) => '<li>' + esc(c.text) + '</li>').join('') + '</ul></div>' : ''; };

  // Hasil side quest ronde ini (publik: perubahan chip-nya terlihat semua pemain).
  function questView(s, q) {
    if (!s.cfg.quests || !q) return '';
    const head = q.crown.length ? 'Pemegang mahkota ronde ini: ' + q.crownNames.map(esc).join(' & ') + '.' : 'Tidak ada pemegang mahkota di ronde ini.';
    return '<h3>Side Quest ronde ini</h3><div class="card"><p class="small muted">' + head + '</p>' +
      (q.notes.length ? '<ul class="fx">' + q.notes.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '<p class="muted small">Tidak ada bonus side quest yang didapat.</p>') + '</div>';
  }

  function summary(s, S) {
    const r = s.result;
    const rows = s.players.map((p) => {
      const dec = r.snap[p.id], d = r.deltas[p.id];
      const def = dec ? HC.Allocation.sum(dec.defense) : '-', atk = dec ? HC.Allocation.sum(dec.attacks.map((a) => a.amount)) : '-';
      return '<tr><td class="nm">' + esc(p.name) + (r.eliminated.includes(p.id) ? ' <small class="bad-t">tereliminasi</small>' : '') + '</td><td data-l="Awal">' + r.afterCards[p.id] + '</td><td data-l="Bertahan">' + def + '</td><td data-l="Serang">' + atk + '</td><td data-l="Battle" class="' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + sign(d) + '</td><td data-l="Akhir"><b>' + p.coins + '</b></td></tr>';
    }).join('');
    const last = HC.Round.isOver(s);
    return screen('<div class="top">' + roundTag(s, 'Ringkasan') + topActs(true) + '</div><h2>Perubahan chip</h2><div class="card scroll"><table class="sum"><thead><tr><th>Pemain</th><th>Awal</th><th>Bertahan</th><th>Serang</th><th>Battle</th><th>Akhir</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      cardNotesView(r.report.cards) + questView(s, r.quests) + '<h3>Rincian chip per pemain</h3>' + r.report.coins.map(coinBreakdown).join('') + '<button class="btn primary" data-action="next">' + (last ? 'Lihat hasil akhir' : 'Next Round') + '</button>' + helpModal(s, null, S));
  }

  function over(s, S) {
    const rank = HC.State.ranking(s), w = HC.State.winners(s), top = rank[0].coins;
    const head = w.length > 1 ? 'Seri: ' + w.map((p) => esc(p.name)).join(' & ') : esc(w[0].name) + ' menang';
    return screen('<div class="top end">' + soundBtn() + '</div><div class="hero small"><div class="hero-pile" aria-hidden="true">' + pile(Math.min(9, top), 'rsv') + '</div><h2 class="center">Game selesai</h2><p class="center">' + head + ' dengan ' + top + ' chip.</p>' + (S && S.autoEnded ? '<p class="muted small center">Semua pemain manusia tereliminasi. Sisa game dimainkan otomatis oleh NPC.</p>' : '') + '</div>' +
      rank.map((p, i) => '<div class="card rank' + (p.coins === top ? ' champ' : '') + '" style="animation-delay:' + (0.15 + i * 0.12) + 's"><span><i class="place">' + (i + 1) + '</i>' + esc(p.name) + (p.eliminated ? ' (tereliminasi)' : '') + '</span><b>' + p.coins + ' chip</b></div>').join('') +
      '<button class="btn primary" data-action="menu">Kembali ke menu</button>');
  }


  HC.UI = { menu, rules, settings, setup, handoff, allocation, cardTurn, cardResult, battle, summary, over, helpModal, tension, soundIcon: (m) => (m ? ICON_OFF : ICON_ON) };
})(globalThis.HC);
