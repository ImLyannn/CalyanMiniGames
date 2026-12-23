// Tes History: pencatatan, batas 5 game, analisis, pembersihan, pembelajaran dari riwayat. Jalankan: node tests/history-test.js
const path = require('path').join(__dirname, '..', 'js') + '/';
const FILES = ['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'gameHistory', 'npcMemory', 'npc', 'gameSetup'];
FILES.forEach((f) => require(path + f + '.js'));
const HC = globalThis.HC, assert = require('assert'), History = HC.History;
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const makeStorage = (limit) => { const m = {}; return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { if (limit && String(v).length > limit) throw new Error('QuotaExceededError'); m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
let n = 0; const ok = (name, fn) => { fn(); n++; };

// Satu game: kursi 0 = manusia (alokasi acak yang valid), sisanya bot. Mengembalikan state akhir.
function playGame(seed, storage, opts) {
  opts = opts || {};
  const rng = mulberry32(seed), seats = opts.seats || ['human', 'hard', 'normal'], profileId = opts.profileId || 'p_tes';
  const s = HC.Setup.start(seats.map((t, i) => (t === 'human' ? 'Manusia' + i : 'Bot' + i + ' (bot)')), { maxRounds: opts.rounds || 12, mode: opts.mode || 'complex' }, rng);
  HC.NPC.attach(s, seats, rng, { persistent: true, profileId, storage });
  if (!opts.noHistory) History.begin(s, { profileId, profileSeat: seats.indexOf('human'), storage, now: opts.now != null ? opts.now : 1000 + seed });
  let guard = 0;
  const human = (id) => {
    const d = s.decisions[id], T = s.cfg.territories, spare = s.players[id].coins - T * s.cfg.minDefense;
    const extra = Math.floor(rng() * Math.max(0, spare)); d.defense = Array(T).fill(s.cfg.minDefense);
    for (let i = 0; i < extra; i++) d.defense[Math.floor(rng() * T)]++;
    const opp = HC.State.active(s).filter((p) => p.id !== id);
    const left = spare - extra;
    d.attacks = left > 1 && opp.length && rng() < 0.7 ? [{ targetId: opp[Math.floor(rng() * opp.length)].id, territory: Math.floor(rng() * T), amount: 1 + Math.floor(rng() * Math.min(left, 6)) }] : [];
    if (!HC.State.check(s, id).valid) { d.defense = Array(T).fill(s.cfg.minDefense); d.attacks = []; }
    HC.State.lock(s, id);
  };
  while (s.phase !== 'over' && guard++ < 400) {
    if (s.phase === 'card') { s.cardPhase.order.forEach((id) => { if (HC.NPC.isNpc(s, id)) HC.NPC.playCards(s, id, rng); }); HC.Round.finishCardPhase(s, rng); }
    else if (s.phase === 'allocation') {
      s.allocOrder.forEach((id) => (HC.NPC.isNpc(s, id) ? HC.NPC.act(s, id, rng) : human(id)));
      HC.Round.resolve(s, rng); HC.NPC.observe(s); s.phase = 'summary'; HC.Round.next(s, rng);
    } else { s.phase = 'summary'; HC.Round.next(s, rng); }
  }
  assert.strictEqual(s.phase, 'over');
  HC.NPC.finishMatch(s);
  if (!opts.noHistory) History.finish(s, { now: 5000 + seed });
  return s;
}

ok('begin/recordRound/finish: catatan lengkap dan konsisten dengan hasil game', () => {
  const st = makeStorage(), s = playGame(1, st);
  const g = History.list(st)[0];
  assert.strictEqual(g.status, 'done'); assert.strictEqual(g.players.length, 3);
  assert.deepStrictEqual(g.players.map((p) => p.type), ['human', 'hard', 'normal']);
  assert.strictEqual(g.rounds.length, s.round, 'satu catatan per ronde yang dimainkan');
  g.rounds.forEach((rd, i) => {
    assert.strictEqual(rd.r, i + 1);
    Object.keys(rd.moves).forEach((id) => { assert.strictEqual(rd.moves[id].def.length, 5); assert(rd.moves[id].def.every((v) => v >= 1)); });
    // jumlah perubahan chip dari battle tiap pemain = jumlah delta barisnya
    g.players.forEach((p) => { const sum = rd.battles.reduce((a, b) => a + b.rows.filter((x) => x.p === p.id).reduce((u, x) => u + x.d, 0), 0); assert.strictEqual(sum, rd.chips.battle[p.id], 'delta battle ronde ' + rd.r); });
    // setiap serangan yang tercatat di langkah muncul sebagai baris serangan dengan jumlah yang sama (serangan sama digabung)
    Object.keys(rd.moves).forEach((id) => {
      const per = {}; rd.moves[id].atk.forEach((a) => { const k = a.to + ':' + a.loc; per[k] = (per[k] || 0) + a.amt; });
      Object.keys(per).forEach((k) => { const [to, loc] = k.split(':').map(Number), b = rd.battles.find((x) => x.def === to && x.loc === loc); assert(b, 'battle untuk serangan ada'); assert.strictEqual(b.rows.find((x) => x.p === Number(id) && x.role === 'A').base, per[k]); });
    });
  });
  assert.deepStrictEqual(g.result.ranking.map((r) => r.coins), HC.State.ranking(s).map((p) => p.coins));
  assert(g.rounds.some((rd) => rd.cards.length), 'pemakaian kartu tercatat');
  assert(g.rounds.some((rd) => Object.keys(rd.bots).length), 'data bot per ronde tercatat');
  assert(g.bots && g.bots[1] && g.bots[1].level === 'hard', 'rangkuman pembelajaran bot Sulit tercatat');
});

ok('hanya 5 game terakhir yang disimpan (yang lama dibuang, urutan terbaru dulu)', () => {
  const st = makeStorage();
  for (let i = 1; i <= 8; i++) playGame(i, st, { now: 1000 * i });
  const L = History.list(st);
  assert.strictEqual(L.length, 5);
  assert.deepStrictEqual(L.map((g) => g.startedAt), [8000, 7000, 6000, 5000, 4000]);
  assert(L.every((g) => g.status === 'done' && g.rounds.length > 0));
  assert.strictEqual(new Set(L.map((g) => g.id)).size, 5);
});

ok('game yang tidak selesai tetap tersimpan sampai ronde terakhir yang dihitung', () => {
  const st = makeStorage(), rng = mulberry32(5), seats = ['human', 'normal'];
  const s = HC.Setup.start(['Aku', 'Rini (bot)'], { maxRounds: 12, mode: 'normal' }, rng);
  HC.NPC.attach(s, seats, rng, { persistent: true, profileId: 'p_x', storage: st });
  History.begin(s, { profileId: 'p_x', profileSeat: 0, storage: st });
  for (let r = 0; r < 3; r++) {
    s.allocOrder.forEach((id) => { if (HC.NPC.isNpc(s, id)) HC.NPC.act(s, id, rng); else { s.decisions[id].defense = [1, 1, 1, 1, 1]; HC.State.lock(s, id); } });
    HC.Round.resolve(s, rng); HC.NPC.observe(s); s.phase = 'summary'; HC.Round.next(s, rng);
  }
  const g = History.list(st)[0];
  assert.strictEqual(g.status, 'live'); assert.strictEqual(g.rounds.length, 3);
});

ok('besar data wajar dan batas kuota ditangani (tanpa membuang satu pun dari 5 game)', () => {
  const st = makeStorage();
  for (let i = 1; i <= 5; i++) playGame(i, st, { seats: ['human', 'hard', 'hard', 'normal'], rounds: 20, now: 1000 * i });
  const raw = st.getItem(History.KEY);
  assert(raw.length < 400000, 'lima game 20 ronde 4 pemain: ' + raw.length + ' karakter');
  // penyimpanan sempit: game diringankan (teks efek dibuang) tetapi tetap lima dan angka utuh
  const small = makeStorage(Math.floor(raw.length * 0.93));
  const data = History.load(st); assert.strictEqual(data.games.length, 5);
  assert.strictEqual(History.save(data, small), true);
  const L = History.list(small); assert.strictEqual(L.length, 5);
  assert(L.some((g) => g.slim), 'ada game yang diringankan');
  L.forEach((g, i) => assert.deepStrictEqual(g.rounds.map((r) => r.moves), data.games[i].rounds.map((r) => r.moves), 'langkah pemain tetap utuh'));
  // kuota sangat kecil: gagal secara halus (false), tidak melempar error, penyimpanan lama tidak rusak
  const tiny = makeStorage(500); assert.strictEqual(History.save(data, tiny), false);
});

ok('data rusak atau versi lain diabaikan tanpa error', () => {
  const st = makeStorage();
  st.setItem(History.KEY, '{rusak'); assert.deepStrictEqual(History.list(st), []);
  st.setItem(History.KEY, JSON.stringify({ version: 99, games: [{ id: 'x' }] })); assert.deepStrictEqual(History.list(st), []);
  st.setItem(History.KEY, JSON.stringify({ version: 1, games: [null, 5, { id: 'a' }, { id: 'b', players: [], rounds: [] }] })); assert.strictEqual(History.list(st).length, 1);
});

ok('analyze: hitungan sesuai catatan, termasuk akurasi prediksi bot', () => {
  const st = makeStorage(); playGame(3, st, { seats: ['human', 'hard'], rounds: 15 });
  const g = History.list(st)[0], an = History.analyze(g);
  assert.strictEqual(an.length, 2);
  an.forEach((a) => { assert(a.atkWins <= a.atkBattles && a.defHeld <= a.defBattles); assert.strictEqual(a.rounds, g.rounds.filter((rd) => rd.moves[a.id]).length); });
  const manual = g.rounds.reduce((u, rd) => u + rd.battles.reduce((x, b) => x + b.rows.filter((r) => r.p === 1).reduce((y, r) => y + r.d, 0), 0), 0);
  assert.strictEqual(an[1].battleNet, manual);
  assert(an[1].predTotal > 0 && an[1].predHits <= an[1].predTotal, 'bot Sulit membuat prediksi yang dinilai');
  assert.strictEqual(an[0].predTotal, 0, 'manusia tidak punya prediksi');
});

ok('NPCMemory.prune: profil usang dihapus, kecuali milik pemain di history terakhir', () => {
  const st = makeStorage(), DAY = 86400000, now = 1000 * DAY;
  const sum = { aggression: 0.5, avgDefShare: 0.5, avgAtkShare: 0.4, heavyAttackTendency: 0.3, defenseConcentration: 0.5, defenseDistribution: 0.5, adaptationRate: 0.3, crownTargeting: 0.4, baitTendency: 0.2, predictionAccuracy: 0.5, favLocs: [1, 1, 1, 1, 1], attackLocs: [1, 1, 1, 1, 1] };
  playGame(1, st, { profileId: 'p_dipakai' });   // game ini membuat 'p_dipakai' tetap relevan lewat history (finish() sudah memanggil prune dengan jam asli)
  HC.NPCMemory.recordMatch(sum, 'p_lama', st, now - 90 * DAY);
  HC.NPCMemory.recordMatch(sum, 'p_dipakai', st, now - 120 * DAY);   // stempel waktunya lama, tetapi masih ada di history
  HC.NPCMemory.recordMatch(sum, 'p_baru', st, now - 5 * DAY);
  const r = History.prune({ storage: st, now });
  const left = Object.keys(HC.NPCMemory.load(st).players).sort();
  assert.deepStrictEqual(left, ['p_baru', 'p_dipakai'], 'p_lama dihapus, p_dipakai dipertahankan');
  assert.strictEqual(r.removedProfiles, 1); assert.strictEqual(r.games, 1);
});

ok('recentForm/blendPrior: bot mengikuti kebiasaan terbaru, hanya dari data terungkap', () => {
  const st = makeStorage();
  assert.strictEqual(History.recentForm('p_tes', st), null);
  const p0 = { matchesObserved: 3, aggression: 0.3, avgAtkShare: 0.2, heavyAttackTendency: 0.1, attackLocs: [0.2, 0.2, 0.2, 0.2, 0.2], favLocs: [0.2, 0.2, 0.2, 0.2, 0.2] };
  assert.strictEqual(History.blendPrior(p0, 'p_tes', st), p0, 'tanpa history: prior apa adanya');
  for (let i = 1; i <= 3; i++) playGame(i, st, { seats: ['human', 'normal', 'normal'], rounds: 12, now: 1000 * i });
  const rf = History.recentForm('p_tes', st);
  assert(rf && rf.games === 3);
  [rf.aggression, rf.avgAtkShare].forEach((v) => assert(v >= 0 && v <= 1));
  assert(Math.abs(rf.attackLocs.reduce((a, b) => a + b, 0) - 1) < 0.01 && Math.abs(rf.favLocs.reduce((a, b) => a + b, 0) - 1) < 0.01);
  const b = History.blendPrior(p0, 'p_tes', st);
  assert.notStrictEqual(b, p0); assert.strictEqual(p0.aggression, 0.3, 'prior asli tidak diubah');
  assert(Math.abs(b.aggression - (0.3 * 0.5 + rf.aggression * 0.5)) < 0.001, 'tiga game history = bobot maksimum 50%');
  assert(Math.abs(b.attackLocs.reduce((a, c) => a + c, 0) - 1) < 0.01);
  const fromNothing = History.blendPrior(null, 'p_tes', st); assert(fromNothing.matchesObserved >= 3 && fromNothing.recentGames === 3);
  assert.strictEqual(History.blendPrior(p0, 'p_orang_lain', st), p0, 'profil lain tidak terpengaruh');
  // bukti fair play: yang dibaca hanya baris pertarungan. Ubah semua alokasi tersembunyi (langkah) -> hasil sama.
  const data = History.load(st); data.games.forEach((g) => g.rounds.forEach((rd) => Object.keys(rd.moves).forEach((id) => { rd.moves[id].def = [9, 9, 9, 9, 9]; })));
  const st2 = makeStorage(); History.save(data, st2);
  assert.deepStrictEqual(History.recentForm('p_tes', st2), rf, 'alokasi tersembunyi tidak ikut dipelajari');
});

ok('bot Sulit benar-benar menerima bekal dari history (prior dicatat di game berikutnya)', () => {
  const st = makeStorage();
  for (let i = 1; i <= 2; i++) playGame(i, st, { seats: ['human', 'hard'], now: 1000 * i });
  playGame(3, st, { seats: ['human', 'hard'], now: 3000 });
  const g = History.list(st)[0];
  assert(g.learn[1] && g.learn[1].matches >= 1, 'bot memulai dengan bekal');
  assert(g.learn[1].recentGames >= 1, 'bekal memuat history terbaru');
});

ok('History tidak mengubah jalannya game: hasil identik dengan/tanpa History (seed sama, riwayat kosong)', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const a = playGame(seed, makeStorage(), { noHistory: true, seats: ['human', 'hard', 'normal'] });
    const saved = HC.History; HC.History = undefined;
    const b = playGame(seed, makeStorage(), { noHistory: true, seats: ['human', 'hard', 'normal'] });
    HC.History = saved;
    assert.deepStrictEqual(a.players.map((p) => p.coins), b.players.map((p) => p.coins), 'seed ' + seed);
  }
});

ok('hook History yang gagal tidak mengganggu game', () => {
  const saved = HC.History.recordRound; HC.History.recordRound = () => { throw new Error('boom'); };
  try { const s = playGame(2, makeStorage(), { noHistory: true }); assert.strictEqual(s.phase, 'over'); } finally { HC.History.recordRound = saved; }
});

ok('exportJSON, clear, bytes', () => {
  const st = makeStorage(); playGame(1, st); playGame(2, st, { now: 9000 });
  const all = JSON.parse(History.exportJSON(null, st)); assert.strictEqual(all.games.length, 2); assert.strictEqual(all.kind, 'game-history');
  const one = JSON.parse(History.exportJSON(all.games[0].id, st)); assert.strictEqual(one.games.length, 1);
  assert(History.bytes(st).history > 1000);
  assert.strictEqual(History.clear(st), true); assert.deepStrictEqual(History.list(st), []);
});

console.log('History tes OK: ' + n + ' kelompok tes lolos');
