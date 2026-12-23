// Tes NPC. Jalankan: node tests/npc-test.js
const path = require('path').join(__dirname, '..', 'js') + '/';
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'npcMemory', 'npc', 'gameSetup'].forEach((f) => require(path + f + '.js'));
const HC = globalThis.HC, assert = require('assert');
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let n = 0; const ok = (name, fn) => { fn(); n++; };
const mk = (seats, seed, opts) => { const rng = mulberry32(seed), s = HC.Setup.start(seats.map((_, i) => 'p' + i), Object.assign({ maxRounds: 12 }, opts || {}), rng); HC.NPC.attach(s, seats, rng); return { s, rng }; };

ok('attach: hanya kursi non-human jadi NPC', () => {
  const { s } = mk(['human', 'easy', 'hard'], 1);
  assert(!HC.NPC.isNpc(s, 0) && HC.NPC.isNpc(s, 1) && HC.NPC.isNpc(s, 2));
  assert.strictEqual(HC.NPC.levelOf(s, 2), 'hard'); assert.strictEqual(HC.NPC.levelOf(s, 0), null);
  assert.strictEqual(HC.NPC.humans(s).length, 1);
});

ok('act: keputusan selalu valid dan terkunci (3000 game acak, semua tingkat, semua mode, 2-4 pemain)', () => {
  const lv = ['easy', 'normal', 'hard'], modes = ['normal', 'card', 'complex'];
  for (let g = 0; g < 3000; g++) {
    const k = 2 + (g % 3), seats = Array.from({ length: k }, (_, i) => lv[(g + i) % 3]);
    const { s, rng } = mk(seats, 100 + g, { mode: modes[g % 3], maxRounds: [12, 15, 20][g % 3] });
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 500) {
      if (s.phase === 'card') { s.cardPhase.order.forEach((id) => HC.NPC.playCards(s, id, rng)); HC.Round.finishCardPhase(s, rng); }
      else if (s.phase === 'allocation') {
        s.allocOrder.forEach((id) => { const v = HC.NPC.act(s, id, rng); assert(v.valid, 'keputusan NPC tidak valid: ' + v.errors.join(' | ')); assert(s.decisions[id].locked); });
        HC.Round.resolve(s, rng); HC.NPC.observe(s); HC.Economy.check(s); s.phase = 'summary'; HC.Round.next(s, rng);
      }
    }
    assert.strictEqual(s.phase, 'over');
  }
});

ok('fair play: rencana NPC tidak bergantung pada keputusan lawan yang belum terkunci', () => {
  ['easy', 'normal', 'hard'].forEach((lv) => {
    for (let seed = 1; seed <= 60; seed++) {
      const A = mk(['human', lv, 'human'], seed), B = mk(['human', lv, 'human'], seed);
      [0, 2].forEach((id) => { const d = B.s.decisions[id]; d.defense = [1, 9, 1, 1, 1]; d.attacks = [{ targetId: 1, territory: 3, amount: 4 }]; });   // lawan berbeda total, belum terkunci
      HC.NPC.act(A.s, 1, mulberry32(seed * 31)); HC.NPC.act(B.s, 1, mulberry32(seed * 31));
      assert.deepStrictEqual(B.s.decisions[1], A.s.decisions[1], lv + ' seed ' + seed + ': NPC membaca keputusan lawan yang belum terkunci');
    }
  });
});

ok('fair play: rencana NPC tidak bergantung pada kartu lawan', () => {
  const rngA = mulberry32(5), rngB = mulberry32(5);
  const A = mk(['human', 'hard'], 5, { mode: 'card' }), B = mk(['human', 'hard'], 5, { mode: 'card' });
  B.s.players[0].cards.push({ id: 'protection', status: 'AVAILABLE', tier: 2 }, { id: 'reversal', status: 'USED', tier: 3 });
  HC.NPC.act(A.s, 1, rngA); HC.NPC.act(B.s, 1, rngB);
  assert.deepStrictEqual(B.s.decisions[1], A.s.decisions[1]);
});

ok('NPC dengan Last Calculation boleh membaca pertahanan lawan yang sudah terkunci (efek kartunya), tanpa serangan lawan', () => {
  const { s, rng } = mk(['human', 'hard'], 9, { mode: 'card' });
  s.intel[1] = 'defense'; s.lastAlloc = [1]; s.allocOrder = [0, 1];
  HC.State.setDefense(s, 0, 0, 6); HC.State.lock(s, 0);
  const rows = HC.Cards.intelRows(s, 1);
  assert(rows.length === 1 && rows[0].defense[0] === 6 && !rows[0].attacks);
  const v = HC.NPC.act(s, 1, rng); assert(v.valid);
});

ok('Sulit belajar dari pertarungan yang diikutinya; Mudah dan Normal tidak', () => {
  const { s, rng } = mk(['hard', 'normal'], 3);
  s.allocOrder.forEach((id) => HC.NPC.act(s, id, rng));
  HC.Round.resolve(s, rng); HC.NPC.observe(s);
  const hard = s.npc[0].mem, normal = s.npc[1].mem;
  const touched = s.result.battles.some((b) => b.participants.some((x) => x.playerId === 0));
  if (touched) assert(Object.keys(hard.def).length || hard.threat.some((v) => v > 0), 'Sulit harus mencatat pertarungan');
  assert.deepStrictEqual(normal.def, {}); assert(normal.threat.every((v) => v === 0));
});

ok('autoplay menolak jalan jika masih ada manusia aktif, dan menyelesaikan game jika semua NPC', () => {
  const a = mk(['human', 'normal'], 4); assert.throws(() => HC.NPC.autoplay(a.s, a.rng), /manusia/);
  const b = mk(['normal', 'hard', 'easy'], 4); HC.NPC.autoplay(b.s, b.rng); assert.strictEqual(b.s.phase, 'over'); HC.Economy.check(b.s);
});

ok('hasil deterministik untuk seed yang sama', () => {
  const run = () => { const { s, rng } = mk(['hard', 'normal', 'easy'], 77, { mode: 'complex' }); HC.NPC.autoplay(s, rng); return s.players.map((p) => p.coins).join(','); };
  assert.strictEqual(run(), run());
});

ok('NPC yang dieliminasi tidak ikut antrean alokasi', () => {
  const { s, rng } = mk(['human', 'easy', 'easy'], 8);
  s.players[2].coins = 5; s.players[2].eliminated = true; s.allocOrder = HC.Cards.allocOrder(s);
  assert(!s.allocOrder.includes(2));
});

ok('waspada Last Calculation: jika lawan dipindah ke belakang allocOrder, Hard tidak menambah pertahanan dan menyerang penuh', () => {
  const { s, rng } = mk(['human', 'hard'], 11, { mode: 'card' });
  s.lastAlloc = [0]; s.allocOrder = [1, 0];   // pemain 0 dialokasikan paling akhir (Last Calculation)
  HC.NPC.act(s, 1, rng);
  const dec = s.decisions[1];
  assert.deepStrictEqual(dec.defense, [1, 1, 1, 1, 1], 'harus merelakan 5 petak tanpa tambahan defensif');
  const atkSum = dec.attacks.reduce((n, a) => n + a.amount, 0);
  assert.strictEqual(atkSum, 15, 'seluruh sisa chip dialokasikan untuk menyerang');
});

ok('Strategic Exploration: pembukaan Hard bervariasi lintas seed dan tidak selalu Balanced', () => {
  const styles = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const { s } = mk(['human', 'hard'], seed);
    styles.add(HC.NPC.diagnostics(s, 1).style);
  }
  assert(styles.size >= 2, 'gaya awal harus bervariasi, dapat: ' + [...styles].join(','));
});

ok('Change Detector & Anti-Exploit: mendeteksi perubahan distribusi lawan dan memperbarui akurasi prediksi', () => {
  const { s, rng } = mk(['human', 'hard'], 15, { mode: 'normal' });
  // Ronde 1-2: human bertahan tersebar [3,3,3,3,3], ronde 3 pindah mendadak ke petak 0 tebal
  for (let r = 1; r <= 3; r++) {
    if (r <= 2) { s.decisions[0].defense = [3, 3, 3, 3, 3]; s.decisions[0].attacks = []; }
    else { s.decisions[0].defense = [Math.max(1, s.players[0].coins - 8), 1, 1, 1, 1]; s.decisions[0].attacks = [{ targetId: 1, territory: 0, amount: 4 }]; }
    HC.State.lock(s, 0); HC.NPC.act(s, 1, rng); HC.Round.resolve(s, rng); HC.NPC.observe(s);
    s.phase = 'summary'; HC.Round.next(s, rng);
  }
  const diag = HC.NPC.diagnostics(s, 1);
  assert(diag.opponents[0].roundsSeen === 3);
  assert(diag.opponents[0].shiftEvents >= 1, 'harus mendeteksi perubahan pola drastis di ronde 3');
});

ok('Persistent Memory: Local Storage mock tersimpan, tervalidasi, dan tahan terhadap data rusak/hilang', () => {
  const store = {};
  const mockStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  // 1. Data rusak tidak membuat error
  store[HC.NPCMemory.KEY] = '{rusak_json!!!';
  const empty = HC.NPCMemory.load(mockStorage);
  assert.deepStrictEqual(empty.players, {});

  // 2. Main 1 game vs human dengan mockStorage -> profil tersimpan
  const rng = mulberry32(21);
  const s = HC.Setup.start(['Human', 'Rook'], { maxRounds: 12, mode: 'complex' }, rng);
  HC.NPC.attach(s, ['human', 'hard'], rng, { persistent: true, storage: mockStorage, profileId: 'pTest' });
  while (s.phase !== 'over') {
    if (s.phase === 'card') { s.cardPhase.order.forEach((id) => { if (HC.NPC.isNpc(s, id)) HC.NPC.playCards(s, id, rng); }); HC.Round.finishCardPhase(s, rng); }
    else if (s.phase === 'allocation') {
      s.allocOrder.forEach((id) => {
        if (HC.NPC.isNpc(s, id)) HC.NPC.act(s, id, rng);
        else {
          const sp = s.players[id].coins - 5;
          if (sp >= 9) { s.decisions[id].defense = [4, 4, 1, 1, 1]; s.decisions[id].attacks = [{ targetId: 1, territory: 0, amount: 3 }]; }
          else { s.decisions[id].defense = [1, 1, 1, 1, 1]; s.decisions[id].attacks = sp >= 2 ? [{ targetId: 1, territory: 0, amount: 2 }] : []; }
          HC.State.lock(s, id);
        }
      });
      HC.Round.resolve(s, rng); HC.NPC.observe(s); s.phase = 'summary'; HC.Round.next(s, rng);
    }
  }
  const saved = HC.NPC.finishMatch(s);
  assert(saved && saved.matchesObserved === 1, 'profil persisten harus menyimpan ringkasan game');

  // 3. Game berikutnya memuat prior
  const s2 = HC.Setup.start(['Human', 'Rook'], { maxRounds: 12, mode: 'complex' }, rng);
  HC.NPC.attach(s2, ['human', 'hard'], rng, { persistent: true, storage: mockStorage, profileId: 'pTest' });
  assert.strictEqual(HC.NPC.diagnostics(s2, 1).hasPrior, true);

  // 4. Reset memori menghapus data
  HC.NPCMemory.reset(mockStorage);
  assert.strictEqual(HC.NPCMemory.getProfile('pTest', mockStorage).matchesObserved, 0);
});

ok('Strategic Personality & Diversity: beberapa NPC Hard dalam 1 game punya kepribadian berbeda dan keputusan bervariasi', () => {
  const rng = mulberry32(33);
  const s = HC.Setup.start(['Human', 'Rook (NPC)', 'Bishop (NPC)', 'Knight (NPC)'], { maxRounds: 12, mode: 'normal' }, rng);
  HC.NPC.attach(s, ['human', 'hard', 'hard', 'hard'], rng);
  const p1 = HC.NPC.diagnostics(s, 1).personality, p2 = HC.NPC.diagnostics(s, 2).personality, p3 = HC.NPC.diagnostics(s, 3).personality;
  assert.strictEqual(new Set([p1, p2, p3]).size, 3, 'tiga NPC Hard harus memiliki kepribadian berbeda');
  s.decisions[0].defense = [4, 4, 1, 1, 1]; HC.State.lock(s, 0);
  [1, 2, 3].forEach((id) => HC.NPC.act(s, id, rng));
  const sigs = [1, 2, 3].map((id) => JSON.stringify(s.decisions[id]));
  assert(new Set(sigs).size >= 2, 'keputusan antar-NPC Hard pada situasi sama tidak boleh seragam semua');
});

ok('Collective Learning & Failure Adaptation: info publik NPC pertama dibagikan ke NPC lain & kegagalan memicu penyesuaian', () => {
  const rng = mulberry32(44);
  const s = HC.Setup.start(['Human', 'Rook (NPC)', 'Bishop (NPC)'], { maxRounds: 12, mode: 'normal' }, rng);
  HC.NPC.attach(s, ['human', 'hard', 'hard'], rng);
  // Ronde 1: Rook menyerang petak 0 Human (yang bertahan 10), Bishop tidak menyerang Human
  s.decisions[0].defense = [10, 1, 1, 1, 1]; s.decisions[0].attacks = [{ targetId: 2, territory: 4, amount: 4 }]; HC.State.lock(s, 0);
  s.decisions[1].defense = [1, 1, 1, 1, 1]; s.decisions[1].attacks = [{ targetId: 0, territory: 0, amount: 3 }]; HC.State.lock(s, 1);
  s.decisions[2].defense = [9, 1, 1, 1, 1]; s.decisions[2].attacks = []; HC.State.lock(s, 2);
  HC.Round.resolve(s, rng); HC.NPC.observe(s);
  const d2 = HC.NPC.diagnostics(s, 2);
  assert(d2.sharedCount >= 1 && s.npcShared.oppPublic[0].tiles[0].base === 10, 'Bishop harus tahu pertahanan petak 0 Human dari pertarungan Rook');
  assert(s.npc[2].mem.def['0:0'] === 10, 'memori publik terserap oleh NPC Hard lain');
  assert(d2.adapt.lastUnusedRate > 0.5, 'FailureAdaptation mencatat pertahanan tak terpakai di Bishop');
});

ok('Anti-Repetition: NPC Hard tidak mengulang pola pertahanan persis sama terus-menerus', () => {
  const { s, rng } = mk(['human', 'hard'], 55, { mode: 'normal' });
  for (let r = 1; r <= 6 && s.phase !== 'over'; r++) {
    if (s.players[0].eliminated || s.players[1].eliminated) break;
    const c = s.players[0].coins, atk = Math.min(3, Math.max(0, c - 5)), d = Math.max(1, Math.floor((c - atk) / 5));
    s.decisions[0].defense = [d, d, d, d, d];
    s.decisions[0].attacks = atk > 0 ? [{ targetId: 1, territory: 0, amount: atk }] : [];
    assert(HC.State.lock(s, 0).valid, 'lock p0 harus valid');
    HC.NPC.act(s, 1, rng); HC.Round.resolve(s, rng); HC.NPC.observe(s); HC.Economy.check(s);
    if (s.phase !== 'over') { s.phase = 'summary'; HC.Round.next(s, rng); }
  }
  const ar = HC.NPC.diagnostics(s, 1).antiRep;
  assert(new Set(ar.defModes).size >= 2 || new Set(ar.defSigs).size >= 2, 'Hard harus memvariasikan mode/pola pertahanan');
});

ok('Nama bot: 28 nama acak, label (bot) siap pakai, dan nama terpakai tidak diulang sebelum habis semua', () => {
  assert.strictEqual(HC.NPC.NAMES.length, 28, 'daftar nama bot harus 28 nama');
  HC.NPC.resetUsedNames();
  const seen = [];
  for (let i = 0; i < 28; i++) {
    const picked = HC.NPC.pickBotName([], mulberry32(100 + i));
    assert(!seen.includes(picked), 'nama bot tidak boleh terulang sebelum semua terpakai: ' + picked);
    seen.push(picked);
    HC.NPC.markNamesUsed([picked]);
  }
  assert.strictEqual(new Set(seen).size, 28, 'semua 28 nama bot harus terpakai unik');
  const nextCycle = HC.NPC.pickBotName(['Dylan'], mulberry32(999));
  assert(HC.NPC.NAMES.includes(nextCycle) && nextCycle !== 'Dylan', 'siklus baru tetap valid dan menghindari exclude');
  HC.NPC.resetUsedNames();
});

console.log('NPC tes OK:', n, 'kelompok tes lolos');
