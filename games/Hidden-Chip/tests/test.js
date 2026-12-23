// Jalankan: node tests/test.js
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'npc', 'gameSetup', 'fx', 'ui'].forEach((f) => require('../js/' + f + '.js'));
const HC = globalThis.HC, assert = require('assert');
const mk = (n) => HC.State.create(Array.from({ length: n }, (_, i) => 'P' + i));
const D5 = [1, 1, 1, 1, 1];
const dec = (def, atk) => ({ defense: def, attacks: atk || [], locked: true });
const A = (t, loc, amount) => ({ targetId: t, territory: loc, amount });
const run = (ps, decisions, mods, rng) => HC.Battle.resolveRound(ps, decisions, mods || [], rng || (() => 0));
let n = 0, failed = [];
const ok = (name, fn) => { try { fn(); n++; } catch (e) { failed.push(name + ': ' + e.message); } };
const M = (kind, o) => Object.assign({ kind, playerId: 1, loc: 0, value: 0, name: 'x', rc: {} }, o);

// ---------- helper level game ----------
// RNG untuk Tax Collector: panggilan pertama = undian jumlah (0.99 -> 3 chip), sisanya = undian korban (default 0).
const taxRng = (...rest) => { const q = [0.99].concat(rest); return () => (q.length ? q.shift() : 0); };
const newGame = (k, over) => HC.Setup.start(Array(k).fill('p').map((x, i) => x + i), over);
const give = (s, pid, id) => { s.players[pid].cards.push({ id, status: 'AVAILABLE', tier: HC.Cards.get(id).tier }); s.claimed.push(id); };
// plays: [[pid, cardId, params]] -> jalankan Card Phase lalu masuk ke alokasi
function cardRound(s, plays, rng) {
  const act = HC.State.active(s).map((p) => p.id), used = {}; act.forEach((i) => (used[i] = 0));
  s.phase = 'card'; s.cardPhase = { dealt: {}, order: act, used, report: [] };
  plays.forEach(([pid, id, p]) => { if (!s.players[pid].cards.some((c) => c.id === id)) give(s, pid, id); const r = HC.Cards.use(s, pid, id, p || {}); assert(r.ok, id + ': ' + r.error); });
  HC.Round.finishCardPhase(s, rng);
  return s;
}
// decs: {pid: {defense, attacks}}; sisa pemain default pertahanan 1
function fight(s, decs, rng) {
  HC.State.active(s).forEach((p) => { const d = decs[p.id] || {}; Object.assign(s.decisions[p.id], { defense: d.defense || D5.slice(), attacks: d.attacks || [], locked: true }); });
  HC.Round.resolve(s, rng || (() => 0));
  return s.result;
}

// ================= TES LAMA (battle, validasi, setup) =================
ok('contoh 1-3 (satu penyerang)', () => {
  const ps = mk(2).players;
  assert.deepStrictEqual(run(ps, { 0: dec(D5, [A(1, 0, 8)]), 1: dec([5, 1, 1, 1, 1]) }).deltas, { 0: 5, 1: -5 });
  assert.deepStrictEqual(run(ps, { 0: dec(D5, [A(1, 0, 5)]), 1: dec([8, 1, 1, 1, 1]) }).deltas, { 0: -5, 1: 5 });
  assert.deepStrictEqual(run(ps, { 0: dec(D5, [A(1, 0, 5)]), 1: dec([5, 1, 1, 1, 1]) }).deltas, { 0: 0, 1: 0 });
});
ok('multiple attackers: A menerima 14', () => {
  const ps = mk(4).players;
  assert.deepStrictEqual(run(ps, { 0: dec(D5, [A(3, 0, 8)]), 1: dec(D5, [A(3, 0, 5)]), 2: dec(D5, [A(3, 0, 3)]), 3: dec([6, 1, 1, 1, 1]) }).deltas, { 0: 14, 1: -5, 2: -3, 3: -6 });
});
ok('joint winner 11 chip, sisa acak', () => {
  const ps = mk(4).players, d = () => ({ 0: dec(D5, [A(3, 0, 8)]), 1: dec(D5, [A(3, 0, 8)]), 2: dec(D5, [A(3, 0, 5)]), 3: dec([6, 1, 1, 1, 1]) });
  for (const rng of [() => 0, () => 0.99]) { const r = run(ps, d(), [], rng); assert.deepStrictEqual([r.deltas[0], r.deltas[1]].sort(), [5, 6]); assert.strictEqual(r.deltas[2], -5); assert.strictEqual(r.deltas[3], -6); }
  const seen = new Set(); for (let i = 0; i < 200; i++) seen.add(run(ps, d(), [], Math.random).deltas[0]);
  assert(seen.has(5) && seen.has(6), 'gacha harus acak');
});
ok('serangan sama digabung', () => { assert.deepStrictEqual(run(mk(2).players, { 0: dec(D5, [A(1, 0, 3), A(1, 0, 3)]), 1: dec([5, 1, 1, 1, 1]) }).deltas, { 0: 5, 1: -5 }); });
ok('validasi & lock', () => {
  const s = HC.Setup.start(['A', 'B']);
  HC.State.addAttack(s, 0); HC.State.updateAttack(s, 0, 0, { targetId: 0 }); assert(!HC.State.check(s, 0).valid);
  HC.State.updateAttack(s, 0, 0, { targetId: 1, amount: 99 }); assert(!HC.State.check(s, 0).valid);
  HC.State.updateAttack(s, 0, 0, { amount: 5 }); HC.State.setDefense(s, 0, 0, 0); assert(!HC.State.check(s, 0).valid);
  HC.State.setDefense(s, 0, 0, 1); assert(HC.State.lock(s, 0).valid);
  assert.throws(() => HC.State.setDefense(s, 0, 0, 3), /dikunci/); assert.throws(() => HC.Round.resolve(s), /Belum semua/);
});
ok('setup 2/3/4 pemain, 20 chip', () => {
  [2, 3, 4].forEach((k) => { const s = HC.Setup.start(Array(k).fill('x')); assert.strictEqual(s.players.length, k); assert(s.players.every((p) => p.coins === 20)); });
  assert.throws(() => HC.Setup.start(['a'])); assert.throws(() => HC.Setup.start(Array(5).fill('x')));
});
ok('config: durasi 12/15/20, kartu di ronde 2/6/10', () => {
  assert.deepStrictEqual(HC.Config.roundOptions, [12, 15, 20]); assert.deepStrictEqual(HC.Config.dealRounds, [2, 6, 10]);
});

// ================= PEMBAGIAN KARTU =================
function playGame(k, maxRounds, rng, hook) {
  const s = HC.Setup.start(Array(k).fill('p'), { maxRounds }, rng), deals = [];
  let guard = 0;
  while (s.phase !== 'over' && guard++ < 800) {
    if (s.phase === 'card') {
      const cp = s.cardPhase; deals.push({ round: s.round, dealt: Object.assign({}, cp.dealt) });
      cp.order.forEach((id) => {
        const opps = HC.State.active(s).filter((x) => x.id !== id).map((x) => x.id);
        const avail = s.players[id].cards.filter((c) => c.status === 'AVAILABLE');
        if (!avail.length || rng() < 0.3) return;
        const c = avail[Math.floor(rng() * avail.length)];
        const r = HC.Cards.use(s, id, c.id, { player: opps[0], player2: opps[1] != null ? opps[1] : opps[0], loc: Math.floor(rng() * 5), loc2: Math.floor(rng() * 5) });
        if (r.ok) assert(!HC.Cards.use(s, id, c.id, { player: opps[0], loc: 0 }).ok, 'kartu hanya sekali / 1 per fase');
      });
      HC.Round.finishCardPhase(s);
    } else if (s.phase === 'allocation') {
      assert.deepStrictEqual(s.allocOrder.slice().sort(), HC.State.active(s).map((p) => p.id).sort());
      s.allocOrder.forEach((id) => {
        const p = s.players[id], others = HC.State.active(s).filter((x) => x.id !== id);
        if (s.lastAlloc.includes(id)) assert(s.allocOrder.indexOf(id) >= 0);
        if (s.intel[id]) { const rows = HC.Cards.intelRows(s, id); assert.strictEqual(rows.length, s.allocOrder.indexOf(id), 'pemakai Surveillance melihat semua pemain yang mengalokasikan sebelum dia'); rows.forEach((r) => assert.deepStrictEqual(Object.keys(r).sort(), ['defense', 'playerId'], 'hanya pertahanan, tanpa serangan')); }
        const oc = HC.Cards.omniCards(s, id);
        if (oc) { assert.deepStrictEqual(oc.map((r) => r.playerId), s.players.filter((x) => x.id !== id).map((x) => x.id), 'Insider Information: semua pemain lain'); oc.forEach((r) => r.cards.forEach((c) => { assert(['AVAILABLE', 'USED'].includes(c.status)); assert(c.name && [1, 2, 3].includes(c.tier)); })); }
        let spare = p.coins - 5; const def = [1, 1, 1, 1, 1];
        for (let i = 0; i < 3 && spare > 0; i++) { const a = Math.ceil(rng() * spare); def[Math.floor(rng() * 5)] += a; spare -= a; }
        s.decisions[id].defense = def;
        for (let i = 0; i < 3 && spare > 0; i++) { const a = Math.ceil(rng() * spare); spare -= a; const tg = others[Math.floor(rng() * others.length)].id, lc = Math.floor(rng() * 5), ex = s.decisions[id].attacks.find((x) => x.targetId === tg && x.territory === lc); if (ex) ex.amount += a; else s.decisions[id].attacks.push(A(tg, lc, a)); } // satu lokasi hanya boleh diserang sekali: chip digabung
        assert(HC.State.lock(s, id).valid);
      });
      HC.Round.resolve(s, rng);
      assert.strictEqual(HC.Economy.total(s), s.startTotal + s.created);
      if (hook) hook(s);
      s.phase = 'summary'; HC.Round.next(s, rng);
    }
  }
  assert.strictEqual(s.phase, 'over');
  return { s, deals };
}
ok('pembagian: ronde 2/6/10, 1 kartu per tier, tidak ada tier ganda, jenis unik (2/3/4 pemain, 12/15/20 ronde)', () => {
  for (let i = 0; i < 300; i++) {
    const rounds = [12, 15, 20][i % 3], k = 2 + (Math.floor(i / 3) % 3), { s, deals } = playGame(k, rounds, Math.random);
    const expect = [2, 6, 10].filter((r) => r <= s.round);
    assert.deepStrictEqual(deals.filter((d) => Object.keys(d.dealt).length).map((d) => d.round), expect.filter((r) => deals.some((d) => d.round === r && Object.keys(d.dealt).length)));
    const ids = s.players.flatMap((p) => p.cards.map((c) => c.id)); assert.strictEqual(new Set(ids).size, ids.length, 'jenis kartu unik');
    s.players.forEach((p) => { const tiers = p.cards.map((c) => c.tier); assert.strictEqual(new Set(tiers).size, tiers.length, 'tidak ada tier ganda'); assert(p.cards.length <= 3); });
    if (s.round >= 10) s.players.filter((p) => !p.eliminated || true).forEach((p) => assert(p.cards.length === 3 || p.eliminated, 'semua tier didapat'));
    assert.strictEqual(HC.Economy.total(s), s.startTotal + s.created);
  }
});
ok('urutan tier acak per game dan SAMA untuk semua pemain', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const s = HC.Setup.start(['a', 'b', 'c', 'd']); assert.deepStrictEqual(s.tierOrder.slice().sort(), [1, 2, 3]); seen.add(s.tierOrder.join(''));
    let g = 0; while (s.round < 10 && g++ < 50) { HC.State.active(s).forEach((p) => (s.decisions[p.id].locked = true)); HC.Round.resolve(s, () => 0); s.phase = 'summary'; HC.Round.next(s, () => 0); if (s.phase === 'card') HC.Round.finishCardPhase(s); }
    s.players.forEach((p) => assert.deepStrictEqual(p.cards.map((c) => c.tier), s.tierOrder, 'tiap pembagian: tier sama untuk semua pemain'));
  }
  assert.strictEqual(seen.size, 6, 'semua 6 urutan tier muncul');
});
ok('pembagian hanya di ronde dealRounds & kartu bisa dipakai kapan pun sebelum alokasi', () => {
  const s = HC.Setup.start(['A', 'B']);
  assert.strictEqual(s.phase, 'allocation', 'ronde 1: tanpa kartu');
  const step = () => { HC.State.active(s).forEach((p) => { s.decisions[p.id].locked = true; }); HC.Round.resolve(s, () => 0); s.phase = 'summary'; HC.Round.next(s, () => 0); };
  step(); assert.strictEqual(s.round, 2); assert.strictEqual(s.phase, 'card'); assert.strictEqual(Object.keys(s.cardPhase.dealt).length, 2);
  s.players.forEach((p) => assert.strictEqual(p.cards.length, 1));
  HC.Round.finishCardPhase(s); step();              // ronde 3: kartu tersimpan -> Card Phase tetap ada
  assert.strictEqual(s.round, 3); assert.strictEqual(s.phase, 'card'); assert.deepStrictEqual(s.cardPhase.dealt, {});
  const c = s.players[0].cards[0]; const t = HC.Cards.get(c.id);
  const p = { player: 1, player2: 1, loc: 0 };
  const r = HC.Cards.validateUse(s, 0, c.id, p); assert(r === null || /lawan|riwayat|data|chip yang hilang|Belum/.test(r), 'kartu bisa dipilih di ronde non-pembagian: ' + r);
});

// ================= UNIT TES 20 KARTU =================
ok('Payday = chip sementara 3 chip (bukan chip permanen), dikurangi 1 chip per ronde mulai ronde berikutnya; Economic Boom = +4 kapasitas (turun 1 per ronde, 2 kali)', () => {
  const s = cardRound(newGame(2), [[0, 'stipend'], [1, 'boom']]);
  assert.deepStrictEqual(s.players.map((p) => p.coins), [23, 24]); assert.strictEqual(s.created, 7);
  assert.strictEqual(s.ledger.filter((e) => e.type === 'grant').length, 1, 'Boom = grant +4 chip'); assert.strictEqual(s.ledger.filter((e) => e.type === 'temp').length, 1, 'Payday = chip sementara');
  const b = HC.Economy.balances(s, 0); assert.deepStrictEqual([b.total, b.own, b.tempTotal, b.fading, b.nextFade], [23, 20, 3, 3, 2]);
  const b1 = HC.Economy.balances(s, 1); assert.deepStrictEqual([b1.total, b1.tempTotal, b1.nextFade], [24, 0, null], 'Boom tidak punya chip yang akan hilang/hilang');
  assert.strictEqual(s.temps.length, 1); assert.strictEqual(s.temps[0].status, 'active'); assert.deepStrictEqual([s.temps[0].perRound, s.temps[0].firstFade, s.temps[0].lastFade], [1, 2, 4]); HC.Economy.check(s);
  // pemanggilan ulang fungsi ronde tidak mencairkan chip sementara lagi
  HC.Round.finishCardPhase(s); HC.Round.startAllocation(s); HC.Economy.activateTemps(s); assert.strictEqual(s.players[0].coins, 23); assert.strictEqual(s.temps.length, 1);
  // ronde aktivasi: belum ada pengurangan
  fight(s, {}); assert.strictEqual(s.temps[0].removed, 0); assert.deepStrictEqual(s.players.map((p) => p.coins), [23, 24]);
  // ronde 2-4: pengurangan 1 chip per ronde (setelah battle); Boom turun 1 di ronde 2 dan 3
  const removed = [], mine = [];
  for (let r = 2; r <= 4; r++) { s.phase = 'summary'; HC.Round.next(s, () => 0); if (s.phase === 'card') HC.Round.finishCardPhase(s); fight(s, {}); removed.push(s.temps[0].removed); mine.push(s.players[0].coins); }
  assert.deepStrictEqual(removed, [1, 2, 3]); assert.deepStrictEqual(mine, [22, 21, 20]); assert.strictEqual(s.temps[0].status, 'faded'); assert.deepStrictEqual(s.players.map((p) => p.coins), [20, 22], 'Payday habis, Boom turun 2 kali');
  assert.strictEqual(s.ledger.filter((e) => e.type === 'fade').length, 3); HC.Economy.check(s);
});
ok('Pillager: menang di petak lawan = peluang 70% curi 1 chip; gagal -> coba lagi di kemenangan berikutnya; maksimal 1 chip per aktivasi', () => {
  const cn = (x) => x.players.map((p) => p.coins), seq = (...q) => () => (q.length ? q.shift() : 0);
  const atk = { 0: { attacks: [A(1, 0, 5), A(1, 1, 5)] } };   // p0 menang di dua petak lawan: +1 +1
  // tanpa curi dari kartu di Card Phase
  let s = cardRound(newGame(2), [[0, 'penetration']]); assert.deepStrictEqual(cn(s), [20, 20], 'tidak ada pencurian sebelum battle');
  // kesempatan 1 gagal (0.99 >= 0.7), kesempatan 2 berhasil
  fight(s, atk, seq(0.99, 0.1)); assert.deepStrictEqual(cn(s), [23, 17]); assert.strictEqual(s.roundCards[0].tries.length, 2); assert.deepStrictEqual(s.roundCards[0].tries.map((t) => t.success), [false, true]); HC.Economy.check(s);
  // berhasil di kesempatan pertama -> berhenti (maksimal 1 chip walau ada 2 kemenangan)
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, atk, seq(0.1)); assert.deepStrictEqual(cn(s), [23, 17]); assert.strictEqual(s.roundCards[0].tries.length, 1); assert.strictEqual(s.ledger.filter((e) => e.type === 'transfer').length, 1);
  // semua kesempatan gagal
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, atk, () => 0.99); assert.deepStrictEqual(cn(s), [22, 18]); assert.strictEqual(s.roundCards[0].stolen, 0); assert.strictEqual(s.roundCards[0].tries.length, 2);
  // batas peluang tepat 70%: roll 0.69 berhasil, 0.70 gagal
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, { 0: { attacks: [A(1, 0, 5)] } }, () => 0.69); assert.deepStrictEqual(cn(s), [22, 18], 'roll 69 < 70: berhasil');
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, { 0: { attacks: [A(1, 0, 5)] } }, () => 0.7); assert.deepStrictEqual(cn(s), [21, 19], 'gagal: hanya hadiah battle');
  // tanpa kemenangan di petak lawan: kartu tidak terpakai (tidak menyerang / kalah)
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, {}, () => 0); assert.deepStrictEqual(cn(s), [20, 20]); assert(/Tidak terpakai/.test(s.roundCards[0].note));
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, { 0: { attacks: [A(1, 0, 1)] }, 1: { defense: [5, 1, 1, 1, 1] } }, () => 0); assert.deepStrictEqual(cn(s), [19, 21], 'kalah di petak lawan: tidak ada kesempatan'); assert.strictEqual(s.roundCards[0].wins, 0);
  // menang di petak sendiri (diserang lalu menang) tidak dihitung
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, { 1: { attacks: [A(0, 0, 2)] }, 0: { defense: [5, 1, 1, 1, 1] } }, () => 0); assert.strictEqual(s.roundCards[0].wins, 0); assert.deepStrictEqual(cn(s), [22, 18]);
  // korban tidak boleh turun ke 5 atau kurang: kemenangan atas korban yang tidak bisa dicuri tidak dihitung sebagai kesempatan
  s = newGame(2); s.players[1].coins = 7; s.players[0].coins = 33; cardRound(s, [[0, 'penetration']]); fight(s, { 0: { attacks: [A(1, 0, 5)] } }, () => 0); assert.strictEqual(s.players[1].coins, 6, '7 - 1 (battle) = 6, tidak bisa dicuri'); assert.strictEqual(s.roundCards[0].skipped, 1); assert.strictEqual(s.roundCards[0].stolen, 0);
  s = newGame(2); s.players[1].coins = 8; s.players[0].coins = 32; cardRound(s, [[0, 'penetration']]); fight(s, { 0: { attacks: [A(1, 0, 5)] } }, () => 0); assert.strictEqual(s.players[1].coins, 6, '8 - 1 - 1 (dicuri)'); assert.strictEqual(s.players[0].coins, 34);
  // 3 pemain: kesempatan pertama di petak p1 gagal, kedua di petak p2 berhasil
  s = cardRound(newGame(3), [[0, 'penetration']]); fight(s, { 0: { attacks: [A(1, 0, 5), A(2, 0, 5)] } }, seq(0.99, 0)); assert.deepStrictEqual(cn(s), [23, 19, 18]); assert.strictEqual(s.roundCards[0].target, 2);
});
ok('Reinforcement / Dual Security / Mass: bonus kekuatan, chip dasar tetap', () => {
  [['reinforce', 1], ['fortification', 6], ['mass', 2]].forEach(([id, v]) => {
    const s = cardRound(newGame(2), [[1, id, { loc: 0, loc2: 2 }]]);
    const r = fight(s, { 0: { attacks: [A(1, 0, 5 + v - 1)] }, 1: { defense: [5, 1, 1, 1, 1] } });
    assert.strictEqual(r.battles[0].participants[0].power, 5 + v); assert.strictEqual(r.deltas[1], 5 + v - 1, id + ': bertahan menang, ambil bid penyerang');
  });
});
ok('Precision / Double Strike: bonus serangan hanya ke lokasi dipilih', () => {
  const s = cardRound(newGame(2), [[0, 'doublestrike', { player: 1, loc: 0 }]]);
  const r = fight(s, { 0: { attacks: [A(1, 0, 2), A(1, 1, 2)] }, 1: { defense: [5, 5, 1, 1, 1] } });
  assert.strictEqual(r.battles[0].participants[1].power, 5); assert.strictEqual(r.battles[1].participants[1].power, 2); assert.deepStrictEqual([r.deltas[0], r.deltas[1]], [5 - 2, -5 + 2]);
  const s2 = cardRound(newGame(2), [[0, 'precision', { player: 1, loc: 0, player2: 1, loc2: 1 }]]);
  assert.strictEqual(fight(s2, { 0: { attacks: [A(1, 0, 3)] }, 1: { defense: [5, 1, 1, 1, 1] } }).battles[0].participants[1].power, 5);
});
ok('Tax Collector: hasil 3 chip (undian jumlah) = 3 undian terpisah, total tepat 3 chip (2 pemain: semua dari satu-satunya lawan)', () => {
  let s = cardRound(newGame(2), [[0, 'tax']], taxRng()); assert.deepStrictEqual(s.players.map((p) => p.coins), [23, 17]);
  s = cardRound(newGame(4), [[0, 'tax']], taxRng()); assert.deepStrictEqual(s.players.map((p) => p.coins), [23, 17, 20, 20], 'semua undian jatuh ke korban yang sama');
  s = cardRound(newGame(4), [[0, 'tax']], taxRng(0, 0.5, 0.99)); assert.deepStrictEqual(s.players.map((p) => p.coins), [23, 19, 19, 19]);
  assert.strictEqual(s.ledger.filter((e) => e.type === 'transfer').length, 3, 'satu entri ledger per chip'); assert.strictEqual(s.created, 0, 'tidak ada chip baru'); HC.Economy.check(s);
});
ok('Recovery: pulihkan maks 2 dari kerugian ronde lalu (+1 bonus jika pulih 2); tolak jika tidak ada kerugian', () => {
  let s = newGame(2); s.history.push({ round: 1, decisions: {}, lost: { 0: 5 } }); cardRound(s, [[0, 'recovery']]); assert.strictEqual(s.players[0].coins, 23, 'pulih 2 + bonus 1');
  s = newGame(2); s.history.push({ round: 1, decisions: {}, lost: { 0: 2 } }); cardRound(s, [[0, 'recovery']]); assert.strictEqual(s.players[0].coins, 23, 'kerugian pas 2 juga dapat bonus');
  s = newGame(2); s.history.push({ round: 1, decisions: {}, lost: { 0: 1 } }); cardRound(s, [[0, 'recovery']]); assert.strictEqual(s.players[0].coins, 21, 'pulih 1 chip: tanpa bonus'); assert.strictEqual(s.roundCards[0].bonus, 0);
  s = newGame(2); s.phase = 'card'; s.cardPhase = { used: { 0: 0 }, order: [0], report: [], dealt: {} }; give(s, 0, 'recovery'); assert.strictEqual(HC.Cards.use(s, 0, 'recovery', {}).ok, false);
});
ok('batas 1 kartu per ronde: kombinasi satu pemain tidak mungkin', () => {
  const s = newGame(2); s.phase = 'card'; s.cardPhase = { used: { 0: 0, 1: 0 }, order: [0, 1], report: [], dealt: {} };
  give(s, 0, 'reinforce'); give(s, 0, 'mass'); assert(HC.Cards.use(s, 0, 'reinforce', { loc: 0 }).ok); assert(!HC.Cards.use(s, 0, 'mass', {}).ok);
});
ok('validasi kartu: fase salah / pemain tereliminasi / kartu terpakai', () => {
  const s = newGame(3); give(s, 1, 'stipend');
  assert(!HC.Cards.use(s, 1, 'stipend', {}).ok, 'bukan Card Phase');
  s.phase = 'card'; s.cardPhase = { used: { 0: 0, 1: 0, 2: 0 }, order: [0, 1, 2], report: [], dealt: {} }; s.players[1].eliminated = true;
  assert(!HC.Cards.use(s, 1, 'stipend', {}).ok, 'tereliminasi'); s.players[1].eliminated = false;
  assert(HC.Cards.use(s, 1, 'stipend', {}).ok); s.cardPhase.used[1] = 0; assert(!HC.Cards.use(s, 1, 'stipend', {}).ok, 'USED');
  assert.deepStrictEqual(HC.Cards.order(Object.assign(newGame(3), {})), [0, 1, 2]);
});

// ================= REVAMP KARTU: POOL =================
const P = (b) => Object.fromEntries(b.participants.map((x) => [x.playerId, x.power]));
const at = (r, def, loc) => r.battles.find((b) => b.defenderId === def && b.territory === loc);
const cardState = (s) => { const act = HC.State.active(s).map((p) => p.id), used = {}; act.forEach((i) => (used[i] = 0)); s.phase = 'card'; s.cardPhase = { dealt: {}, order: act, used, report: [] }; return s; };
const useErr = (s, pid, id, p) => { if (!s.players[pid].cards.some((c) => c.id === id)) give(s, pid, id); return HC.Cards.validateUse(s, pid, id, p); };
const coins = (s) => s.players.map((p) => p.coins);

ok('card pool: 17 kartu aktif (T1=6, T2=7, T3=4); Scout, Imperial Decree, Absolute Territory tidak aktif', () => {
  const C = HC.Cards.CARDS, ids = C.map((c) => c.id);
  assert.strictEqual(C.length, 17); assert.strictEqual(new Set(ids).size, 17);
  assert.deepStrictEqual([1, 2, 3].map((t) => C.filter((c) => c.tier === t).length), [6, 7, 4]);
  ['scout', 'imperial', 'absolute'].forEach((id) => { assert(!ids.includes(id), id + ' tidak di pool'); assert.strictEqual(HC.Cards.get(id), undefined); });
  assert(!C.some((c) => /Scout|Imperial|Absolute Territory/.test(c.name)));
  assert.deepStrictEqual(Object.keys(HC.Cards.ARCHIVED).sort(), ['absolute', 'imperial'], 'arsip nonaktif terpisah dari pool');
  const s = newGame(2); s.players[0].cards.push({ id: 'scout', status: 'AVAILABLE', tier: 1 }); cardState(s);
  assert(!HC.Cards.use(s, 0, 'scout', { player: 1, loc: 0 }).ok, 'kartu yang dihapus tidak bisa dipakai');
});
ok('card pool: tidak pernah dibagikan (2/3/4 pemain, semua pembagian), tier tetap 3 kartu per pemain', () => {
  for (let i = 0; i < 400; i++) {
    const k = 2 + (i % 3), { s } = playGame(k, 20, Math.random);
    s.players.forEach((p) => { p.cards.forEach((c) => assert(!['scout', 'imperial', 'absolute'].includes(c.id))); assert(p.cards.length <= 3); });
    s.claimed.forEach((id) => assert(HC.Cards.get(id), 'claimed hanya kartu aktif'));
  }
});
ok('deskripsi kartu sesuai nilai efek (UI = Battle System); semua kartu satu efek', () => {
  const d = (id) => HC.Cards.get(id).desc;
  assert(d('reinforce').includes('+1') && /seluruh lokasimu/.test(d('reinforce'))); assert(d('precision').includes('+2') && /dua lokasi/.test(d('precision')));
  assert(d('sabotage').includes('-2') && /pengguna kartu/.test(d('sabotage'))); assert(d('mass').includes('+2'));
  assert(d('doublestrike').includes('+3') && d('doublestrike').includes('-2'));
  assert(d('fortification').includes('+6') && /dua lokasi/.test(d('fortification')));
  assert(d('counter').includes('+4') && d('counter').includes('+3')); assert(/3 chip/.test(d('tax')) && /acak/.test(d('tax'))); assert(d('lastgambit').includes('-2') && !d('lastgambit').includes('-3')); assert(/4 ronde/.test(d('omniscience')) && /5 chip/.test(d('omniscience')) && /1 ronde/.test(d('omniscience')) && /AVAILABLE/.test(d('omniscience')) && /USED/.test(d('omniscience')) && /nama, tier, dan status/.test(d('omniscience'))); assert(/jumlah kekuatan defensif/.test(d('surveillance')) && /tidak melihat siapa yang menyerang/.test(d('surveillance')));
  HC.Cards.CARDS.forEach((c) => { assert.strictEqual(c.modes.length, 1, c.id + ' satu efek'); assert(!/Pilih salah satu efek/.test(c.desc)); assert.notStrictEqual(c.target, 'mode'); });
});

// ================= TIER 1 =================
ok('Reinforcement: +1 pada kelima lokasi (satu efek, tanpa target)', () => {
  const def = [3, 4, 2, 5, 3];
  const s = cardRound(newGame(2), [[1, 'reinforce']]);
  const r = fight(s, { 0: { attacks: [0, 1, 2, 3, 4].map((t) => A(1, t, 1)) }, 1: { defense: def } });
  assert.deepStrictEqual([0, 1, 2, 3, 4].map((t) => P(at(r, 1, t))[1]), [4, 5, 3, 6, 4]);
  r.battles.forEach((b) => assert.strictEqual(b.participants[0].base, def[b.territory], 'chip dasar tidak berubah'));
  const s2 = cardState(newGame(2)); assert.strictEqual(useErr(s2, 0, 'reinforce', {}), null, 'tanpa target'); assert.strictEqual(HC.Cards.get('reinforce').modes.length, 1);
});
ok('Precision: +2 pada dua lokasi lawan berbeda, tidak digabung menjadi +4', () => {
  let s = cardRound(newGame(3), [[0, 'precision', { player: 1, loc: 0, player2: 2, loc2: 2 }]]);
  let r = fight(s, { 0: { attacks: [A(1, 0, 5), A(2, 2, 4), A(2, 3, 3)] }, 1: { defense: [9, 1, 1, 1, 1] }, 2: { defense: [1, 1, 9, 1, 1] } });
  assert.strictEqual(P(at(r, 1, 0))[0], 7); assert.strictEqual(P(at(r, 2, 2))[0], 6); assert.strictEqual(P(at(r, 2, 3))[0], 3, 'lokasi ketiga tanpa bonus');
  r.battles.forEach((b) => assert(b.participants.find((x) => x.playerId === 0).bonus <= 2, 'tidak pernah +4'));
  s = cardRound(newGame(3), [[0, 'precision', { player: 1, loc: 0, player2: 2, loc2: 2 }]]);   // hanya satu dari dua lokasi diserang: bonus hanya di lokasi itu
  r = fight(s, { 0: { attacks: [A(1, 0, 5)] }, 1: { defense: [9, 1, 1, 1, 1] } }); assert.strictEqual(P(at(r, 1, 0))[0], 7);
  s = cardState(newGame(3));
  assert(/berbeda/.test(useErr(s, 0, 'precision', { player: 1, loc: 0, player2: 1, loc2: 0 })), 'dua lokasi sama ditolak');
  assert.strictEqual(useErr(s, 0, 'precision', { player: 1, loc: 0, player2: 1, loc2: 1 }), null, 'pemain sama, lokasi beda boleh');
  assert.strictEqual(useErr(s, 0, 'precision', { player: 1, loc: 0, player2: 2, loc2: 0 }), null, 'pemain beda boleh (lokasi milik pemain berbeda)');
  assert(useErr(s, 0, 'precision', { player: 0, loc: 0, player2: 1, loc2: 1 }), 'tidak boleh lokasi sendiri');
  s.players[2].eliminated = true; assert(useErr(s, 0, 'precision', { player: 1, loc: 0, player2: 2, loc2: 1 }), 'tereliminasi ditolak');
});
ok('Sabotage: -2 pertahanan + -2 serangan penyerang lain, pengguna kebal (contoh spesifikasi 4 pemain)', () => {
  let s = cardRound(newGame(4), [[0, 'sabotage', { player: 1, loc: 0 }], [1, 'mass']]);
  let r = fight(s, { 0: { attacks: [A(1, 0, 7)] }, 1: { defense: [8, 1, 1, 1, 1] }, 2: { attacks: [A(1, 0, 9)] }, 3: { attacks: [A(1, 0, 6)] } });
  assert.deepStrictEqual(P(at(r, 1, 0)), { 0: 7, 1: 8, 2: 7, 3: 4 }, 'pertahanan 8+2-2, pengguna tidak terkena');
  assert.deepStrictEqual(at(r, 1, 0).winners, [1]);
  s = cardRound(newGame(3), [[0, 'sabotage', { player: 1, loc: 0 }]]);   // lokasi lain tidak terpengaruh
  r = fight(s, { 1: { defense: [5, 5, 1, 1, 1] }, 2: { attacks: [A(1, 0, 5), A(1, 1, 5)] } });
  assert.strictEqual(P(at(r, 1, 0))[2], 3); assert.strictEqual(P(at(r, 1, 1))[2], 5); assert.strictEqual(P(at(r, 1, 1))[1], 5);
  r.battles.forEach((b) => b.participants.forEach((x) => assert.strictEqual(x.base, 5)));
});

// ================= TIER 2 =================
ok('Mass Reinforcement: +2 pada seluruh 5 lokasi (contoh spesifikasi)', () => {
  const s = cardRound(newGame(2), [[1, 'mass']]);
  const r = fight(s, { 0: { attacks: [0, 1, 2, 3, 4].map((t) => A(1, t, 1)) }, 1: { defense: [2, 3, 4, 2, 5] } });
  assert.deepStrictEqual([0, 1, 2, 3, 4].map((t) => P(at(r, 1, t))[1]), [4, 5, 6, 4, 7]);
});
ok('Double Strike: +3 serangan dan -2 pertahanan pada lokasi yang sama (contoh spesifikasi)', () => {
  // pertahanan 7 + 7 (Counter Attack: 4 + 3 x 1 penyerang) - 2 = 12 di lokasi B; serangan 6 + 3 = 9
  let s = cardRound(newGame(2), [[0, 'doublestrike', { player: 1, loc: 1 }], [1, 'counter', { loc: 1 }]]);
  let r = fight(s, { 0: { attacks: [A(1, 1, 6), A(1, 0, 2)] }, 1: { defense: [5, 7, 1, 1, 1] } });
  assert.deepStrictEqual(P(at(r, 1, 1)), { 0: 9, 1: 12 }); assert.deepStrictEqual(P(at(r, 1, 0)), { 0: 2, 1: 5 }, 'efek hanya pada satu lokasi target');
  assert.deepStrictEqual(at(r, 1, 1).winners, [1], 'pertahanan 12 > 9');
  // pengurangan pertahanan hanya jika pengguna ikut menyerang lokasi itu
  s = cardRound(newGame(3), [[0, 'doublestrike', { player: 1, loc: 1 }]]);
  r = fight(s, { 0: { attacks: [A(2, 0, 2)] }, 1: { defense: [1, 8, 1, 1, 1] }, 2: { attacks: [A(1, 1, 3)] } });
  assert.deepStrictEqual(P(at(r, 1, 1)), { 1: 8, 2: 3 }, 'pengguna tidak menyerang lokasi itu: tidak ada efek');
});
ok('Dual Security: +6 pada dua lokasi berbeda (bukan +12)', () => {
  const s = cardRound(newGame(2), [[1, 'fortification', { loc: 0, loc2: 2 }]]);
  const r = fight(s, { 0: { attacks: [0, 1, 2, 3, 4].map((t) => A(1, t, 1)) }, 1: { defense: [2, 2, 2, 2, 2] } });
  assert.deepStrictEqual([0, 1, 2, 3, 4].map((t) => P(at(r, 1, t))[1]), [8, 2, 8, 2, 2]);
  const v = cardState(newGame(2)); assert(/berbeda/.test(useErr(v, 0, 'fortification', { loc: 1, loc2: 1 })));
  assert.strictEqual(useErr(v, 0, 'fortification', { loc: 0, loc2: 2 }), null); assert(useErr(v, 0, 'fortification', { loc: 0 }), 'butuh dua lokasi');
});
ok('Counter Attack: 4+3n (n = penyerang berbeda, maks. 3; pemain sama tidak dihitung dua kali); +1 chip jika diserang > 1 pemain', () => {
  const run3 = () => { const s = cardRound(newGame(4), [[0, 'counter', { loc: 0 }]]); return fight(s, { 0: { defense: [2, 1, 1, 1, 1] }, 1: { attacks: [A(0, 0, 1)] }, 2: { attacks: [A(0, 0, 1)] }, 3: { attacks: [A(0, 0, 1)] } }); };
  assert.strictEqual(P(at(run3(), 0, 0))[0], 2 + 13, '+4 + (3 x 3) = +13');
  const same = () => { const s = cardRound(newGame(4), [[0, 'counter', { loc: 0 }]]); return fight(s, { 0: { defense: [2, 1, 1, 1, 1] }, 1: { attacks: [A(0, 0, 1), A(0, 0, 2), A(0, 0, 1)] }, 2: { attacks: [A(0, 0, 1)] } }); };
  assert.strictEqual(P(at(same(), 0, 0))[0], 2 + 4 + 6, 'pemain 1 menyerang tiga kali = satu penyerang (2 penyerang unik)');
  const one = () => { const s = cardRound(newGame(2), [[1, 'counter', { loc: 0 }]]); return fight(s, { 0: { attacks: [A(1, 0, 1)] }, 1: { defense: [2, 1, 1, 1, 1] } }); };
  assert.strictEqual(P(at(one(), 1, 0))[1], 9, 'satu penyerang: +7');
  const s = cardRound(newGame(2), [[1, 'counter', { loc: 3 }]]); fight(s, { 0: { attacks: [A(1, 0, 2)] } });
  assert(/Tidak terpakai/.test(s.roundCards[0].note), 'tidak aktif tanpa pertarungan di lokasi pilihan');
  assert.notStrictEqual(HC.Cards.get('counter').modes[0].kind, HC.Cards.get('reinforce').modes[0].kind, 'bukan duplikat Reinforcement');
});
ok('Tax Collector: batas eliminasi dijaga, undian ulang, kolam kosong membatalkan sisa (tanpa chip pengganti)', () => {
  let s = newGame(4); s.players[3].eliminated = true; s.players[3].coins = 4; s.startTotal = 74; cardRound(s, [[0, 'tax']], taxRng());
  assert.deepStrictEqual(coins(s), [23, 17, 20, 4], 'lawan tereliminasi tidak diundi');
  // P1 (7) hanya cukup untuk 1 chip; undian berikutnya otomatis diundi ulang dari lawan lain yang memenuhi syarat
  s = newGame(4); s.players[1].coins = 7; s.players[2].coins = 6; s.players[3].coins = 20; s.players[0].coins = 27; s.startTotal = 60;
  cardRound(s, [[0, 'tax']], taxRng()); assert.deepStrictEqual(coins(s), [30, 6, 6, 18]); assert(s.players.every((p) => !p.eliminated)); HC.Economy.check(s);
  // tidak ada lawan memenuhi syarat: tidak ada chip tercuri, tidak ada chip baru
  s = newGame(3); s.players[1].coins = 6; s.players[2].coins = 6; s.startTotal = 32; cardRound(s, [[0, 'tax']], taxRng());
  assert.deepStrictEqual(coins(s), [20, 6, 6]); assert.strictEqual(s.created, 0); assert.strictEqual(s.roundCards[0].draws.length, 0); HC.Economy.check(s);
  // 1v1 dengan lawan hanya 7 chip: hanya 1 chip tercuri, pengguna mendapat tepat 1
  s = newGame(2); s.players[1].coins = 7; s.startTotal = 27; cardRound(s, [[0, 'tax']], taxRng()); assert.deepStrictEqual(coins(s), [21, 6]); assert.strictEqual(s.roundCards[0].gained, 1);
  s = cardState(newGame(4)); assert.strictEqual(useErr(s, 0, 'tax', {}), null, 'tanpa target');
});
ok('Tax Collector: jumlah dicuri 1/2/3 chip dengan peluang 60/30/10; korban acak seimbang; RNG: 1 undian jumlah + 1 per chip', () => {
  const cnt = { 1: 0, 2: 0, 3: 0 }, per = [0, 0, 0, 0]; let calls = 0; const N = 9000;
  for (let i = 0; i < N; i++) {
    const s = cardRound(newGame(4), [[0, 'tax']], () => { calls++; return Math.random(); });
    const lost = [1, 2, 3].map((id) => 20 - s.players[id].coins), tot = lost.reduce((a, b) => a + b, 0);
    assert(tot >= 1 && tot <= 3); assert.strictEqual(s.players[0].coins, 20 + tot); cnt[tot]++; lost.forEach((l, q) => (per[q + 1] += l)); HC.Economy.check(s);
  }
  assert.strictEqual(calls, N + (cnt[1] + 2 * cnt[2] + 3 * cnt[3]), 'RNG: 1 undian jumlah + 1 per chip');
  [1, 2, 3].forEach((k) => assert(Math.abs(cnt[k] / N - [0, 0.6, 0.3, 0.1][k]) < 0.03, 'peluang ' + k + ' chip: ' + cnt[k] / N));
  [1, 2, 3].forEach((q) => assert(Math.abs(per[q] / N - 0.5) < 0.06, 'seimbang per lawan'));
  // batas undian: tepat di perbatasan
  const at = (r) => cardRound(newGame(2), [[0, 'tax']], (() => { const q = [r]; return () => (q.length ? q.shift() : 0); })()).players[0].coins - 20;
  assert.deepStrictEqual([at(0), at(0.5999), at(0.6), at(0.8999), at(0.9), at(0.9999)], [1, 1, 2, 2, 3, 3]);
  const d = HC.Cards.get('tax').desc; assert(/60%/.test(d) && /30%/.test(d) && /10%/.test(d) && /1 chip/.test(d) && /2 chip/.test(d) && /3 chip/.test(d));
});
ok('Absolute Defense: lokasi terpilih dijamin menang walau kekuatan lebih rendah; lokasi lain dan serangan pengguna tidak dijamin', () => {
  let s = cardRound(newGame(2), [[0, 'protection', { loc: 0 }]]);
  let r = fight(s, { 0: { defense: [3, 1, 1, 1, 1] }, 1: { attacks: [A(0, 0, 15), A(0, 1, 15)] } });
  assert.deepStrictEqual(at(r, 0, 0).winners, [0]); assert(at(r, 0, 0).protectionDecisive && at(r, 0, 0).guaranteed);
  assert.deepStrictEqual(P(at(r, 0, 0)), { 0: 3, 1: 15 }, 'tidak ada angka pertahanan besar: kekuatan tetap 3');
  assert.deepStrictEqual(at(r, 0, 1).winners, [1], 'lokasi lain tetap normal');
  assert.deepStrictEqual([r.deltas[0], r.deltas[1]], [15 - 1, -15 + 1], 'A: p0 +15 (menang dijamin); B: p0 kalah -1');
  s = cardRound(newGame(2), [[0, 'protection', { loc: 0 }]]);
  r = fight(s, { 0: { defense: [3, 1, 1, 1, 1] }, 1: { attacks: [A(0, 0, 15)] } }); assert.deepStrictEqual([r.deltas[0], r.deltas[1]], [15, -15], 'penyerang kalah kehilangan chip dasar, pemilik menang hadiah normal');
  s = cardRound(newGame(2), [[0, 'protection', { loc: 0 }]]);   // serangan milik pengguna tidak dijamin
  r = fight(s, { 0: { defense: [3, 3, 1, 1, 1], attacks: [A(1, 0, 2)] }, 1: { defense: [9, 1, 1, 1, 1] } }); assert.deepStrictEqual(at(r, 1, 0).winners, [1]); assert.strictEqual(r.deltas[0], -2);
  s = cardRound(newGame(3), [[2, 'protection', { loc: 0 }]]);   // banyak penyerang: semuanya kalah
  r = fight(s, { 0: { attacks: [A(2, 0, 8)] }, 1: { attacks: [A(2, 0, 5)] }, 2: { defense: [3, 1, 1, 1, 1] } }); assert.deepStrictEqual(Object.values(r.deltas), [-8, -5, 13]);
  s = cardRound(newGame(2), [[0, 'protection', { loc: 0 }]]); r = fight(s, { 0: { defense: [9, 1, 1, 1, 1] }, 1: { attacks: [A(0, 0, 2)] } });
  assert(!at(r, 0, 0).protectionDecisive, 'menang alami: Absolute Defense tidak menentukan');
});

// ================= TIER 3 =================
ok('Insider Information: melihat seluruh kartu pemain lain (nama, tier, status) + 5 chip tambahan selama 1 ronde', () => {
  const s = newGame(3); give(s, 1, 'reinforce'); give(s, 1, 'boom'); give(s, 2, 'tax'); s.players[1].cards.find((c) => c.id === 'boom').status = 'USED'; give(s, 0, 'omniscience');
  cardState(s); assert.strictEqual(useErr(s, 0, 'omniscience', {}), null, 'tanpa target, bisa dipakai di ronde 1'); assert(HC.Cards.use(s, 0, 'omniscience', {}).ok); HC.Round.finishCardPhase(s);
  const oc = HC.Cards.omniCards(s, 0); assert.deepStrictEqual(oc.map((r) => r.playerId), [1, 2]);
  assert.deepStrictEqual(oc[0].cards, [{ id: 'reinforce', name: 'Reinforcement', tier: 1, status: 'AVAILABLE' }, { id: 'boom', name: 'Economic Boom', tier: 2, status: 'USED' }]);
  assert.deepStrictEqual(oc[1].cards, [{ id: 'tax', name: 'Tax Collector', tier: 2, status: 'AVAILABLE' }]);
  const box = HC.UI.allocation(s, 0).split('Insider Information: kartu pemain lain')[1].split('</div>')[0];
  assert(box.includes('Reinforcement - Tier 1') && box.includes('AVAILABLE') && box.includes('Economic Boom - Tier 2') && box.includes('USED') && box.includes('Tax Collector'), 'nama, tier, status tampil');
  [1, 2].forEach((i) => { assert.strictEqual(HC.Cards.omniCards(s, i), null); assert(!HC.UI.allocation(s, i).includes('Insider Information')); });
  assert(!s.lastAlloc.includes(0), 'tidak lagi mengalokasikan paling akhir');
  const md = HC.Cards.get('omniscience').modes[0]; assert.strictEqual(md.value, 4); assert.strictEqual(md.temp, 5);
  // 5 chip tambahan: bisa dipakai di ronde ini, hilang setelah battle; bukan chip permanen
  assert.strictEqual(s.players[0].coins, 25); assert.strictEqual(s.temps.length, 1); assert.deepStrictEqual([s.temps[0].amount, s.temps[0].startRound, s.temps[0].lastFade], [5, 1, 1]); HC.Economy.check(s);
  fight(s, { 0: { defense: [1, 1, 1, 1, 21] } }); assert.deepStrictEqual(coins(s), [20, 20, 20], 'chip sementara dikurangi setelah battle'); assert.strictEqual(s.temps[0].status, 'faded'); assert.strictEqual(s.created, 0); HC.Economy.check(s);
});
ok('Penetration: contoh spesifikasi (def 10+2-2=10, penyerang lain 7-2=5, pengguna 8)', () => {
  const s = cardRound(newGame(3), [[0, 'mass'], [1, 'lastgambit']]);
  const r = fight(s, { 0: { defense: [10, 1, 1, 1, 1] }, 1: { attacks: [A(0, 0, 8)] }, 2: { attacks: [A(0, 0, 7)] } });
  const b = at(r, 0, 0); assert.deepStrictEqual(P(b), { 0: 10, 1: 8, 2: 5 }); assert.deepStrictEqual(b.winners, [0]);
  assert.deepStrictEqual(b.participants.map((x) => x.base), [10, 8, 7], 'chip dasar tidak berubah');
  assert.deepStrictEqual(Object.values(r.deltas), [15, -8, -7], 'chip tidak dipindahkan/diambil alih; hadiah normal');
});
ok('Penetration: hanya di lokasi yang diserang pengguna; berlaku di setiap lokasi yang diserangnya', () => {
  const s = cardRound(newGame(3), [[1, 'lastgambit']]);
  const r = fight(s, { 0: { defense: [6, 1, 6, 1, 1], attacks: [A(2, 1, 5)] }, 1: { attacks: [A(0, 0, 4), A(2, 1, 4)] }, 2: { defense: [1, 6, 1, 1, 1], attacks: [A(0, 0, 5), A(0, 2, 5)] } });
  assert.deepStrictEqual(P(at(r, 0, 0)), { 0: 4, 1: 4, 2: 3 }, 'lokasi A p0: pertahanan 6-2, p2 5-2, p1 tanpa penalti');
  assert.deepStrictEqual(P(at(r, 2, 1)), { 2: 4, 0: 3, 1: 4 }, 'lokasi B p2: pertahanan 6-2, p0 5-2');
  assert.deepStrictEqual(P(at(r, 0, 2)), { 0: 6, 2: 5 }, 'lokasi C tidak diserang pengguna: normal');
});
ok('Penetration: pengguna tidak terkena penalti sendiri; bertahan tidak memberi efek', () => {
  let s = cardRound(newGame(2), [[0, 'lastgambit']]);
  let r = fight(s, { 0: { defense: [7, 1, 1, 1, 1] }, 1: { attacks: [A(0, 0, 5)] } }); assert.deepStrictEqual(P(at(r, 0, 0)), { 0: 7, 1: 5 }, 'Penetration untuk menyerang, bukan bertahan');
  s = cardRound(newGame(2), [[0, 'lastgambit']]); r = fight(s, { 0: { attacks: [A(1, 0, 6)] }, 1: { defense: [7, 1, 1, 1, 1] } });
  assert.deepStrictEqual(P(at(r, 1, 0)), { 1: 5, 0: 6 }); assert.deepStrictEqual(at(r, 1, 0).winners, [0]);
  assert.strictEqual(HC.Cards.get('lastgambit').modes[0].kind, 'gambit'); assert.deepStrictEqual(Object.keys(s.intel), [], 'efek lama (info serangan, urutan alokasi) hilang');
  assert.deepStrictEqual(s.lastAlloc, []); assert.strictEqual(HC.Cards.allocOrder(s).join(), '0,1');
});
ok('Time Manipulation: pengguna kalah saat menyerang / bertahan tidak kehilangan chip dasar; lawan tetap menang (contoh 1 & 2)', () => {
  let s = cardRound(newGame(2), [[0, 'reversal']]);
  let r = fight(s, { 0: { attacks: [A(1, 0, 6)] }, 1: { defense: [10, 1, 1, 1, 1] } }); let b = at(r, 1, 0);
  assert.deepStrictEqual(b.winners, [1]); assert.deepStrictEqual(b.losers, [0]); assert.strictEqual(b.prize, 0); assert.deepStrictEqual(Object.values(r.deltas), [0, 0]); assert.strictEqual(b.shielded, 6);
  assert.deepStrictEqual(P(b), { 0: 6, 1: 10 }, 'tanpa bonus kekuatan');
  s = cardRound(newGame(2), [[0, 'reversal']]);
  r = fight(s, { 0: { defense: [1, 5, 1, 1, 1] }, 1: { attacks: [A(0, 1, 12)] } }); b = at(r, 0, 1);
  assert.deepStrictEqual(b.winners, [1]); assert.strictEqual(b.prize, 0); assert.deepStrictEqual(Object.values(r.deltas), [0, 0]);
  assert.deepStrictEqual(Object.values(coins(s)).reduce((a, c) => a + c, 0), 40, 'tidak ada chip baru');
});
ok('Time Manipulation: beberapa pertarungan dalam satu ronde (contoh 3); lawan yang kalah tanpa Time Manipulation tetap rugi', () => {
  const s = cardRound(newGame(3), [[0, 'reversal']]);
  const r = fight(s, { 0: { attacks: [A(1, 0, 6), A(1, 2, 8)] }, 1: { defense: [10, 1, 3, 1, 1] }, 2: { attacks: [A(0, 1, 12)] } });
  assert.deepStrictEqual(Object.values(r.deltas), [3, -3, 0]);   // A: 0 hilang; B: 0 hilang; C: menang 3 normal
  const s2 = cardRound(newGame(3), [[0, 'reversal']]);   // dua penyerang kalah, hanya satu terlindungi
  const r2 = fight(s2, { 0: { attacks: [A(2, 0, 6)] }, 1: { attacks: [A(2, 0, 4)] }, 2: { defense: [10, 1, 1, 1, 1] } });
  assert.deepStrictEqual(Object.values(r2.deltas), [0, -4, 4], 'hadiah hanya dari chip yang tidak dilindungi'); assert.strictEqual(at(r2, 2, 0).prize, 4);
  const s3 = cardRound(newGame(2), [[1, 'reversal']]); const r3 = fight(s3, { 0: { attacks: [A(1, 0, 2)] }, 1: { defense: [5, 1, 1, 1, 1] } });
  assert.deepStrictEqual(Object.values(r3.deltas), [-2, 2], 'pengguna menang: normal');
  const s4 = cardRound(newGame(2), [[0, 'reversal'], [1, 'tax']], taxRng());   // tidak melindungi dari pencurian
  assert.deepStrictEqual(coins(s4), [17, 23]);
});
ok('interaksi: Absolute Defense + Time Manipulation (pemakai Time Manipulation menyerang lokasi yang dilindungi)', () => {
  const s = cardRound(newGame(2), [[1, 'protection', { loc: 0 }], [0, 'reversal']]);
  const r = fight(s, { 0: { attacks: [A(1, 0, 15)] }, 1: { defense: [3, 1, 1, 1, 1] } });
  assert.deepStrictEqual(at(r, 1, 0).winners, [1]); assert.deepStrictEqual(Object.values(r.deltas), [0, 0], 'penyerang kalah (Absolute Defense) tapi chip-nya dilindungi Time Manipulation; hadiah 0');
  assert.strictEqual(at(r, 1, 0).prize, 0);
});

// ================= INTERAKSI KARTU =================
ok('interaksi: Reinforcement + Sabotage / Mass + Sabotage / Dual Security + Penetration', () => {
  let s = cardRound(newGame(2), [[0, 'sabotage', { player: 1, loc: 0 }], [1, 'reinforce']]);
  assert.deepStrictEqual(P(at(fight(s, { 0: { attacks: [A(1, 0, 3)] }, 1: { defense: [4, 1, 1, 1, 1] } }), 1, 0)), { 0: 3, 1: 4 + 1 - 2 });
  s = cardRound(newGame(2), [[0, 'sabotage', { player: 1, loc: 2 }], [1, 'mass']]);
  const r = fight(s, { 0: { attacks: [A(1, 2, 3), A(1, 3, 3)] }, 1: { defense: [1, 1, 4, 4, 1] } });
  assert.strictEqual(P(at(r, 1, 2))[1], 4 + 2 - 2); assert.strictEqual(P(at(r, 1, 3))[1], 4 + 2, 'Sabotage hanya di lokasi target');
  s = cardRound(newGame(2), [[1, 'fortification', { loc: 0, loc2: 1 }], [0, 'lastgambit']]);
  assert.deepStrictEqual(P(at(fight(s, { 0: { attacks: [A(1, 0, 9)] }, 1: { defense: [4, 1, 1, 1, 1] } }), 1, 0)), { 0: 9, 1: 4 + 6 - 2 });
});
ok('interaksi: Double Strike + Penetration / Counter Attack + Penetration / Sabotage 2 + Penetration (tiap modifier tepat sekali)', () => {
  let s = cardRound(newGame(3), [[0, 'doublestrike', { player: 2, loc: 0 }], [1, 'lastgambit']]);
  assert.deepStrictEqual(P(at(fight(s, { 0: { attacks: [A(2, 0, 5)] }, 1: { attacks: [A(2, 0, 4)] }, 2: { defense: [9, 1, 1, 1, 1] } }), 2, 0)), { 2: 9 - 2 - 2, 0: 5 + 3 - 2, 1: 4 });
  s = cardRound(newGame(3), [[2, 'counter', { loc: 0 }], [1, 'lastgambit']]);
  assert.deepStrictEqual(P(at(fight(s, { 0: { attacks: [A(2, 0, 2)] }, 1: { attacks: [A(2, 0, 2)] }, 2: { defense: [6, 1, 1, 1, 1] } }), 2, 0)), { 2: 6 + (4 + 6) - 2, 0: 0, 1: 2 }, 'counter dihitung 2 penyerang');
  s = cardRound(newGame(3), [[0, 'sabotage', { player: 2, loc: 0 }], [1, 'lastgambit']]);
  const r = fight(s, { 0: { attacks: [A(2, 0, 9)] }, 1: { attacks: [A(2, 0, 9)] }, 2: { defense: [10, 1, 1, 1, 1] } });
  assert.deepStrictEqual(P(at(r, 2, 0)), { 2: 10 - 2 - 2, 0: 9 - 2, 1: 9 - 2 }, 'Sabotage dan Penetration saling berlaku, pengguna masing-masing kebal dari efeknya sendiri');
  const n = at(r, 2, 0).participants; assert.strictEqual(n[0].notes.length, 2); assert.strictEqual(n[1].notes.length, 1); assert.strictEqual(n[2].notes.length, 1);
  assert.deepStrictEqual(at(r, 2, 0).participants.map((x) => x.base), [10, 9, 9]);
});
ok('interaksi: satu kartu per Card Phase (Time Manipulation + Tax pemain sama ditolak)', () => {
  const s = cardState(newGame(2)); give(s, 0, 'reversal'); give(s, 0, 'tax'); assert(HC.Cards.use(s, 0, 'reversal', {}).ok); assert(!HC.Cards.use(s, 0, 'tax', {}).ok);
});

// ================= UI: PILIHAN MODE & VALIDASI =================
ok('UI: kartu satu efek (tanpa pemilihan efek); target dua lokasi dibatasi; Konfirmasi nonaktif jika target tidak valid', () => {
  const U = HC.UI, s = cardState(newGame(3)); ['reinforce', 'precision', 'fortification', 'tax'].forEach((id) => give(s, 0, id));
  const S = { screen: 'cardTurn', pick: 'reinforce', params: {}, err: '' };
  let h = U.cardTurn(s, 0, S); assert(!h.includes('Pilih efek kartu') && !h.includes('pickMode') && !h.includes('Efek 1.') && !h.includes('Efek 2.'), 'tidak ada pilihan efek');
  assert(h.includes('+1 pertahanan pada seluruh lokasimu') && !h.includes('+2 pertahanan pada satu lokasimu'), 'hanya efek kedua');
  assert(!h.includes('data-k="loc"') && !/useCard" disabled/.test(h), 'Reinforcement: seluruh lokasi, tanpa target');
  S.pick = 'precision'; S.params = { player: 1, loc: 0, player2: 1, loc2: 0 }; h = U.cardTurn(s, 0, S);
  assert(h.includes('Lokasi 1') && h.includes('Lokasi 2') && /useCard" disabled/.test(h) && /<option value="0"[^>]*disabled>/.test(h), 'dua lokasi sama: opsi dinonaktifkan dan tombol nonaktif'); assert(/berbeda/.test(h));
  S.params = { player: 1, loc: 0, player2: 2, loc2: 0 }; h = U.cardTurn(s, 0, S); assert(!/useCard" disabled/.test(h) && !/<option value="\d"[^>]*disabled>/.test(h));
  S.pick = 'fortification'; S.params = { loc: 1, loc2: 1 }; assert(/useCard" disabled/.test(U.cardTurn(s, 0, S)));
  S.pick = 'tax'; S.params = {}; h = U.cardTurn(s, 0, S); assert(!h.includes('data-k="player"') && !/useCard" disabled/.test(h), 'Tax: tanpa pilih lawan');
  const rules = U.rules(); assert(!rules.includes('Pilih salah satu efek') && !rules.includes('Efek 1.') && !rules.includes('efek 2')); ['Scout', 'Imperial Decree', 'Absolute Territory'].forEach((n) => assert(!rules.includes(n), n + ' tidak di panduan'));
  assert(HC.Cards.CARDS.every((c) => rules.includes(c.name)), 'semua kartu aktif tampil di panduan');
});
// ================= OMNISCIENCE: DURASI & INVENTARIS DINAMIS =================
const adv = (s) => { if (s.phase === 'card') HC.Round.finishCardPhase(s); HC.State.active(s).forEach((p) => (s.decisions[p.id].locked = true)); HC.Round.resolve(s, () => 0); s.phase = 'summary'; HC.Round.next(s, () => 0); };
const gotoAlloc = (s) => { if (s.phase === 'card') HC.Round.finishCardPhase(s); return s; };
function omniGame(k) {   // pemakai: P0, aktivasi di ronde 2 (alur ronde asli)
  const s = newGame(k); adv(s); assert.strictEqual(s.round, 2); assert.strictEqual(s.phase, 'card');
  give(s, 0, 'omniscience'); assert(HC.Cards.use(s, 0, 'omniscience', {}).ok);
  return s;
}
ok('Insider Information T1 aktivasi: aktif di ronde ini dan 3 ronde berikutnya (4 ronde), sisa durasi di panel', () => {
  const s = omniGame(3); HC.Round.finishCardPhase(s);
  assert.deepStrictEqual(s.omniActive[0], { from: 2, until: 5 }); assert.strictEqual(HC.Cards.omniActive(s, 0).remaining, 3);
  const h = HC.UI.allocation(s, 0); assert(h.includes('Insider Information: kartu pemain lain') && h.includes('Sisa durasi: 3 ronde setelah ronde ini'));
  assert(/Aktif sampai ronde 5; \+5 chip selama ronde ini/.test(s.roundCards[0].note));
});
ok('Insider Information T2 durasi: aktivasi ronde 2 -> aktif ronde 2-5, ronde 6 tidak; chip tambahan hanya di ronde aktivasi', () => {
  const s = omniGame(3); HC.Round.finishCardPhase(s); const seen = {}, bal = {};
  for (let r = 2; r <= 9; r++) {
    gotoAlloc(s); assert.strictEqual(s.round, r); seen[r] = !!HC.Cards.omniActive(s, 0); bal[r] = s.players[0].coins;
    if (r === 5) assert.strictEqual(HC.Cards.omniActive(s, 0).remaining, 0);
    assert(!s.lastAlloc.includes(0));
    adv(s);
  }
  assert.deepStrictEqual(seen, { 2: true, 3: true, 4: true, 5: true, 6: false, 7: false, 8: false, 9: false }); assert.deepStrictEqual(bal, { 2: 25, 3: 20, 4: 20, 5: 20, 6: 20, 7: 20, 8: 20, 9: 20 });
  assert.deepStrictEqual(s.omniActive, {}, 'status efek dihapus setelah berakhir'); assert.strictEqual(s.temps.length, 1, 'hanya satu chip sementara');
});
ok('Insider Information T3 informasi dibaca dinamis tiap render dari inventaris; status berubah saat kartu dipakai', () => {
  const s = omniGame(3); HC.Round.finishCardPhase(s);
  const before = HC.Cards.omniCards(s, 0); const used = before[0].cards.filter((c) => c.status === 'USED').length;
  const out = HC.Cards.omniCards(s, 0); out[0].cards.push({ id: 'x' }); assert.strictEqual(HC.Cards.omniCards(s, 0)[0].cards.length, before[0].cards.length, 'salinan, bukan referensi');
  adv(s); gotoAlloc(s); assert.strictEqual(s.round, 3);
  const t = newGame(3); adv(t); give(t, 0, 'omniscience'); give(t, 1, 'reinforce'); cardState(t); t.cardPhase.report = []; HC.Cards.use(t, 0, 'omniscience', {}); HC.Round.finishCardPhase(t);
  assert.strictEqual(HC.Cards.omniCards(t, 0).find((r) => r.playerId === 1).cards.find((c) => c.id === 'reinforce').status, 'AVAILABLE');
  adv(t); cardState(t); t.cardPhase.report = []; t.cardPhase.used[1] = 0; assert(HC.Cards.use(t, 1, 'reinforce', {}).ok); HC.Round.finishCardPhase(t);
  assert.strictEqual(HC.Cards.omniCards(t, 0).find((r) => r.playerId === 1).cards.find((c) => c.id === 'reinforce').status, 'USED', 'kartu yang sedang/sudah digunakan = USED'); assert.strictEqual(used >= 0, true);
});
ok('Insider Information T4 privasi: pemain tanpa efek tidak melihat; tidak ada ledger/hasil publik; durasi per pengguna', () => {
  const s = omniGame(4); HC.Round.finishCardPhase(s);
  [1, 2, 3].forEach((i) => { assert.strictEqual(HC.Cards.omniCards(s, i), null); assert.strictEqual(HC.Cards.omniActive(s, i), null); assert(!/Insider Information|Sisa durasi/.test(HC.UI.allocation(s, i))); });
  fight(s, {}); const pub = [HC.UI.battle(s), HC.UI.summary(s, { idx: 0 })].join('\n'); assert(!/Insider Information|Sisa durasi/.test(pub), 'chip tambahan tidak menyebut nama kartu informasi');
  assert(!JSON.stringify(s.ledger).includes('mnisc') && !s.result.battles.some((b) => JSON.stringify(b).includes('Insider Information')), 'tidak masuk ledger/hasil');
  assert.deepStrictEqual(Object.keys(s.omniActive), ['0'], 'efek per player ID pengguna');
  const t = newGame(3); adv(t); give(t, 0, 'omniscience'); give(t, 1, 'omniscience'); cardState(t); t.cardPhase.report = [];
  HC.Cards.use(t, 0, 'omniscience', {}); HC.Round.finishCardPhase(t); adv(t); assert.strictEqual(t.round, 3); cardState(t); t.cardPhase.report = []; HC.Cards.use(t, 1, 'omniscience', {}); HC.Round.finishCardPhase(t);
  assert.deepStrictEqual([t.omniActive[0].until, t.omniActive[1].until], [5, 6]); assert.strictEqual(HC.Cards.omniCards(t, 2), null);
  while (t.round < 6) { adv(t); } gotoAlloc(t); assert.strictEqual(t.round, 6); assert.strictEqual(HC.Cards.omniActive(t, 0), null); assert(HC.Cards.omniActive(t, 1), 'pengguna kedua masih aktif');
});
ok('Insider Information T5 expiration: akses hilang di ronde 6, kartu tetap berstatus USED, UI bersih', () => {
  const s = omniGame(3); HC.Round.finishCardPhase(s); while (s.round < 5) adv(s); gotoAlloc(s); assert.strictEqual(s.round, 5); assert(HC.Cards.omniActive(s, 0), 'ronde 5 masih aktif');
  adv(s); gotoAlloc(s); assert.strictEqual(s.round, 6);
  assert.strictEqual(HC.Cards.omniCards(s, 0), null); assert.strictEqual(s.players[0].cards.find((c) => c.id === 'omniscience').status, 'USED');
  assert(!/Insider Information/.test(HC.UI.allocation(s, 0)));
});
ok('Insider Information T6 regresi: batas inventaris 3, 1 kartu/fase, tidak mengubah battle', () => {
  const s = omniGame(3); give(s, 0, 'reinforce'); assert(!HC.Cards.use(s, 0, 'reinforce', {}).ok, '1 kartu per Card Phase');
  HC.Round.finishCardPhase(s); const r = fight(s, { 0: { attacks: [A(1, 0, 3)] }, 1: { defense: [5, 1, 1, 1, 1] } });
  assert.deepStrictEqual(Object.values(r.deltas), [-3, 3, 0].slice(0, 3)); assert(s.players.every((p) => p.cards.length <= 3));
  assert.strictEqual(HC.Cards.get('omniscience').category, 'Information Dominance'); assert.strictEqual(HC.Cards.get('omniscience').tier, 3);
  for (let i = 0; i < 100; i++) playGame(2 + (i % 3), [12, 15, 20][i % 3], Math.random);
});

// ================= EKONOMI / ELIMINASI / SERI / HADIAH =================
ok('eliminasi: chip <=5 langsung tereliminasi; 6 masih bertahan; tidak ikut ronde berikut', () => {
  const s = newGame(3); s.players[0].coins = 30; s.players[1].coins = 15; s.players[2].coins = 15; s.startTotal = 60;
  fight(s, { 0: { defense: D5.slice(), attacks: [A(1, 0, 10)] }, 1: { defense: [11, 1, 1, 1, 1] }, 2: { defense: D5.slice() } });
  assert.strictEqual(s.players[1].coins, 15 + 10); // bertahan menang
  const t = newGame(3); t.players[0].coins = 30; t.players[1].coins = 12; t.players[2].coins = 18; t.startTotal = 60;
  const res = fight(t, { 0: { attacks: [A(1, 0, 8)] }, 1: { defense: [7, 1, 1, 1, 1] }, 2: {} });
  assert.strictEqual(t.players[1].coins, 5); assert(t.players[1].eliminated && res.eliminated.includes(1));
  assert.strictEqual(HC.State.active(t).length, 2); HC.Economy.check(t);
  const u = newGame(3); u.players[0].coins = 30; u.players[1].coins = 13; u.players[2].coins = 17; u.startTotal = 60;
  fight(u, { 0: { attacks: [A(1, 0, 8)] }, 1: { defense: [7, 1, 1, 1, 1] } }); assert.strictEqual(u.players[1].coins, 6); assert(!u.players[1].eliminated);
  // ronde berikut: tereliminasi tidak punya keputusan/giliran/kartu
  t.phase = 'summary'; give(t, 1, 'stipend'); HC.Round.next(t, () => 0);
  assert(!(1 in t.decisions)); assert(!t.allocOrder.includes(1)); assert(!HC.Cards.order(t).includes(1));
  t.phase = 'card'; t.cardPhase = { used: { 0: 0, 2: 0 }, order: [0, 2], report: [], dealt: {} }; assert(!HC.Cards.use(t, 1, 'stipend', {}).ok);
  assert(!HC.Allocation.validate(t.players[0], { defense: D5, attacks: [A(1, 0, 1)] }, t.players, t.cfg).valid, 'tidak boleh menyerang yang tereliminasi');
});
ok('game berakhir bila tersisa 1 pemain aktif; pemenang = chip terbanyak (seri dibolehkan)', () => {
  const s = newGame(2); s.players[0].coins = 28; s.players[1].coins = 12; s.startTotal = 40;
  fight(s, { 0: { attacks: [A(1, 0, 8)] }, 1: { defense: [9, 1, 1, 1, 1] } }); assert.strictEqual(s.players[1].coins, 20);
  s.players[0].coins = 20; s.players[1].coins = 20; assert.strictEqual(HC.State.winners(s).length, 2);
  const t = newGame(2); t.players[0].coins = 33; t.players[1].coins = 7; t.startTotal = 40;
  fight(t, { 0: { attacks: [A(1, 0, 2), A(1, 1, 2)] }, 1: { defense: [1, 1, 1, 1, 1] } });
  assert(t.players[1].eliminated); assert(HC.Round.isOver(t)); t.phase = 'summary'; HC.Round.next(t); assert.strictEqual(t.phase, 'over'); assert.deepStrictEqual(HC.State.winners(t).map((p) => p.id), [0]);
});
ok('properti: total chip konstan & distribusi hadiah (3000 pertarungan acak dengan kartu)', () => {
  const kinds = ['defBonus', 'defBonusAll', 'counter', 'atkBonus', 'defPenalty', 'defPenaltyIfAttacking', 'atkPenalty', 'gambit', 'protect', 'reversal'];
  for (let i = 0; i < 3000; i++) {
    const k = 2 + (i % 3), ps = mk(k).players, d = {}, r = (x) => 1 + Math.floor(Math.random() * x);
    ps.forEach((p) => { d[p.id] = dec([r(6), r(6), r(6), r(6), r(6)], []); });
    ps.forEach((p) => { if (Math.random() < 0.8) { const o = ps.filter((x) => x.id !== p.id); d[p.id].attacks.push(A(o[Math.floor(Math.random() * o.length)].id, Math.floor(Math.random() * 5), r(9))); } });
    const mods = Array.from({ length: Math.floor(Math.random() * 4) }, () => { const kind = kinds[Math.floor(Math.random() * kinds.length)], pl = Math.floor(Math.random() * k); return M(kind, { playerId: pl, targetPlayerId: (pl + 1) % k, loc: Math.floor(Math.random() * 5), value: r(6), extra: 2 }); });
    const res = run(ps, d, mods, Math.random);
    assert.strictEqual(Object.values(res.deltas).reduce((a, b) => a + b, 0), 0, 'zero-sum');
    res.battles.forEach((b) => { const gain = b.participants.filter((p) => p.won).reduce((s, p) => s + b.deltas[p.playerId], 0); assert.strictEqual(gain, b.prize);
      b.participants.filter((p) => !p.won).forEach((p) => assert.strictEqual(b.deltas[p.playerId], p.protected ? 0 : -p.base, 'chip dasar kalah: hilang kecuali dilindungi Time Manipulation'));
      b.participants.forEach((p) => assert(Number.isInteger(p.power) && p.power >= 0 && Number.isInteger(b.deltas[p.playerId])));
      if (b.guaranteed) assert.deepStrictEqual(b.winners, [b.defenderId], 'Absolute Defense: hanya pemilik lokasi yang menang'); });
  }
});
ok('hasil seri pertarungan: tidak ada chip berpindah', () => {
  const ps = mk(3).players;
  assert.deepStrictEqual(Object.values(run(ps, { 0: dec(D5, [A(2, 0, 5)]), 1: dec(D5, [A(2, 0, 5)]), 2: dec([5, 1, 1, 1, 1]) }).deltas), [0, 0, 0]);
});

// ================= SIMULASI PENUH =================
ok('game penuh acak 2/3/4 pemain x 12/15/20 ronde: ledger konsisten & selesai', () => {
  for (let i = 0; i < 360; i++) {
    const rounds = [12, 15, 20][i % 3], k = 2 + (Math.floor(i / 3) % 3);
    const { s } = playGame(k, rounds, Math.random);
    assert(s.round <= rounds); assert.strictEqual(HC.Economy.total(s), s.startTotal + s.created);
    assert.strictEqual(s.ledger.filter((e) => e.type === 'grant' || e.type === 'temp').reduce((a, e) => a + e.amount, 0) - s.ledger.filter((e) => e.type === 'fade' || e.type === 'decay').reduce((a, e) => a + e.amount, 0), s.created, 'created = grant + chip sementara cair - chip sementara dikurangi - pengurangan Boom');
    assert(s.temps.every((l) => l.status !== 'active' && l.status !== 'scheduled'), 'tidak ada chip sementara menggantung setelah game selesai');
    assert(s.players.every((p) => Number.isInteger(p.coins) && p.coins >= 0));
    s.players.filter((p) => p.eliminated).forEach((p) => assert(p.coins <= 5));
  }
});

// ================= UI (render string, tanpa DOM) =================
ok('UI: semua layar dirender tanpa error & teks sesuai aturan baru', () => {
  const U = HC.UI; const S = { screen: 'menu', count: 3, rounds: 12, names: ['A', 'B', 'C', 'D'], pick: null, params: {}, err: '', cardMsg: ['x'], queue: [0, 1, 2], idx: 0, kind: 'alloc' };
  assert(U.menu()); const r = U.rules(); assert(/ronde 2, 6, 10/.test(r) && /5 atau kurang/.test(r)); assert(U.settings(S).includes('15 ronde') && U.settings(S).includes('20 ronde')); assert(U.setup(S));
  const s = cardRound(newGame(3), [[1, 'lastgambit'], [2, 'stipend']]);
  S.kind = 'card'; HC.State.active(s).forEach((p) => give(s, p.id, p.id === 0 ? 'reinforce' : p.id === 1 ? 'protection' : 'tax')); s.phase = 'card'; s.cardPhase = { dealt: { 0: 'reinforce' }, order: [0, 1, 2], used: { 0: 0, 1: 0, 2: 0 }, report: [{ playerId: 1, cardId: 'lastgambit' }] };
  assert(U.handoff(s, S).includes('Kamu menerima kartu baru')); assert(U.cardTurn(s, 0, S)); S.pick = 'protection'; S.params = { loc: 0 }; assert(U.cardTurn(s, 1, S)); assert(U.cardResult(S)); assert.strictEqual(U.cardReport, undefined, 'tidak ada laporan kartu publik');
  s.phase = 'allocation'; s.lastAlloc = [1]; s.intel = { 1: 'defense' }; s.surveil = [1]; s.allocOrder = [0, 2, 1]; s.roundCards = [{ playerId: 1, cardId: 'lastgambit', text: 'Penetration', note: 'ok' }];
  s.decisions = { 0: dec(D5, [A(1, 0, 2)]), 1: { defense: D5.slice(), attacks: [], locked: false }, 2: dec([3, 3, 3, 3, 3]) };
  assert(!U.allocation(s, 0).includes('Last Calculation: pertahanan lawan'), 'pemain lain tidak melihat intel (hanya peringatan anonim)');
  assert(U.allocation(s, 0).includes('Peringatan'), 'pemain lain mendapat peringatan anonim Last Calculation'); assert(!U.allocation(s, 1).includes('Peringatan'), 'pemakai tidak mendapat peringatan');
  const a1 = U.allocation(s, 1); assert(a1.includes('Last Calculation: pertahanan lawan') && a1.includes('p0 - bertahan [1, 1, 1, 1, 1]') && a1.includes('p2 - bertahan [3, 3, 3, 3, 3]')); assert(!a1.includes('2 ke p1') && !/menyerang|serang \d/.test(a1.split('Last Calculation: pertahanan lawan')[1].split('<h3>')[0]), 'serangan tidak terlihat');
  HC.State.active(s).forEach((p) => (s.decisions[p.id].locked = true)); HC.Round.resolve(s, () => 0);
  assert(U.battle(s)); S.idx = 0; assert(U.summary(s, S)); s.phase = 'over'; assert(U.over(s));
});
// ================= BATTLE REPORT: PENJELASAN HASIL =================
const rep = (s) => s.result.report;
const brow = (b, id) => b.rows.find((r) => r.playerId === id);
ok('Battle Report: kartu berpengaruh (Penetration, Absolute Defense, Time Manipulation) diungkap lengkap dengan alasan dan chip', () => {
  const s = cardRound(newGame(3), [[0, 'reversal'], [1, 'protection', { loc: 0 }], [2, 'lastgambit']]);
  fight(s, { 0: { attacks: [A(1, 0, 6)] }, 1: { defense: [5, 1, 1, 1, 1] }, 2: { attacks: [A(1, 0, 3)] } });
  const b = rep(s).battles[0], html = HC.UI.battle(s);
  assert.strictEqual(rep(s).battles.length, 1); assert.strictEqual(b.kind, 'defense');
  ['Penetration', 'Absolute Defense', 'Time Manipulation'].forEach((n) => assert(html.includes(n), n + ' harus dijelaskan'));
  assert(/menjamin p1 menang/.test(b.reason) && /Perubahan chip akhir: 0/.test(html));
  assert.deepStrictEqual(brow(b, 1).steps.map((x) => [x.name, x.value, x.before, x.after]), [['Penetration', -2, 5, 3]], 'pertahanan 5 -> 3 oleh Penetration');
  assert.deepStrictEqual(brow(b, 0).steps.map((x) => [x.name, x.value, x.before, x.after]), [['Penetration', -2, 6, 4]], 'penyerang lain terkena, pemakai tidak');
  assert.strictEqual(brow(b, 2).steps.length, 0, 'pemakai Penetration kebal');
  assert.strictEqual(brow(b, 0).delta, 0); assert.strictEqual(brow(b, 0).saved, 6); assert(/Seharusnya -6 chip/.test(brow(b, 0).coin));
  assert.strictEqual(brow(b, 2).delta, -3); assert(/Serangan gagal: -3 chip/.test(brow(b, 2).coin));
  assert.strictEqual(brow(b, 1).delta, 3, 'pemilik lokasi menerima hanya chip yang benar-benar hilang (3)');
});
ok('Battle Report: Counter Attack menampilkan rumus dasar + tambahan per penyerang, sebelum dan sesudah', () => {
  const s = cardRound(newGame(3), [[1, 'counter', { loc: 0 }]]);
  fight(s, { 0: { attacks: [A(1, 0, 4)] }, 1: { defense: [5, 1, 1, 1, 1] }, 2: { attacks: [A(1, 0, 2)] } });
  const b = rep(s).battles[0], st = brow(b, 1).steps[0];
  assert.strictEqual(st.value, 10); assert.deepStrictEqual(st.detail, { base: 4, each: 3, n: 2, attackers: 2 }); assert.strictEqual(brow(b, 1).power, 15);
  assert(/\+4 dasar, \+3 x 2 penyerang/.test(st.text) && /berubah dari 5 menjadi 15/.test(st.text));
  assert(/tidak dijumlahkan/.test(b.note), 'aturan: serangan pemain berbeda tidak dijumlahkan');
  assert(/Pertahanan p1 \(15\) lebih tinggi daripada serangan tertinggi: p0 \(4\), selisih 11/.test(b.reason));
});
ok('Battle Report: serangan gagal, pertahanan gagal, dan seri dijelaskan dengan chip aktual', () => {
  let s = newGame(2); fight(s, { 0: { attacks: [A(1, 0, 3)] }, 1: { defense: [5, 1, 1, 1, 1] } });
  let b = rep(s).battles[0]; assert.strictEqual(b.kind, 'defense'); assert(/p1 berhasil mempertahankan Lokasi A/.test(b.headline));
  assert(/Serangan gagal: -3 chip/.test(brow(b, 0).coin) && /\+3 chip: menerima hadiah 3/.test(brow(b, 1).coin) && /selisih 2/.test(b.reason));
  s = newGame(2); fight(s, { 0: { attacks: [A(1, 0, 8)] }, 1: { defense: [5, 1, 1, 1, 1] } });
  b = rep(s).battles[0]; assert.strictEqual(b.kind, 'attack'); assert(/p0 berhasil merebut Lokasi A milik p1/.test(b.headline));
  assert(/Pertahanan gagal: -5 chip/.test(brow(b, 1).coin) && /\+5 chip/.test(brow(b, 0).coin) && /Serangan p0 \(8\)/.test(b.reason));
  s = newGame(2); fight(s, { 0: { attacks: [A(1, 0, 5)] }, 1: { defense: [5, 1, 1, 1, 1] } });
  b = rep(s).battles[0]; assert.strictEqual(b.kind, 'draw'); assert(/^Seri/.test(b.headline) && /Tidak ada chip berpindah/.test(brow(b, 0).coin) && /seri di 5/.test(b.reason));
});
ok('Battle Report: rincian chip pemain (kartu ekonomi, tiap lokasi, total, chip akhir)', () => {
  const s = cardRound(newGame(3), [[2, 'stipend'], [0, 'penetration']]);
  fight(s, { 0: { attacks: [A(1, 0, 8)] }, 1: { defense: [5, 1, 1, 1, 1] } });
  const c = rep(s).coins;
  assert.deepStrictEqual(c[2].cardLines.map((l) => l.amount), [3]); assert(/Payday \(kartu milik p2\): \+3 chip/.test(c[2].cardLines[0].text));
  assert.deepStrictEqual(c[1].cardLines.map((l) => l.amount), [], 'pencurian Pillager terjadi setelah battle'); assert.deepStrictEqual(c[1].fadeLines.map((l) => l.amount), [-1]); assert(/diambil oleh p0/.test(c[1].fadeLines[0].text)); assert(/Pillager \(kartu milik p0\): \+1 chip dari p1/.test(c[0].fadeLines[0].text));
  c.forEach((x) => { assert.strictEqual(x.start + x.cardLines.reduce((a, l) => a + l.amount, 0), x.afterCards); assert.strictEqual(x.afterCards + x.battleTotal, x.afterBattle); assert.strictEqual(x.afterBattle + x.fadeLines.reduce((a, l) => a + l.amount, 0), x.end); assert.strictEqual(x.battleLines.reduce((a, l) => a + l.delta, 0), x.battleTotal); });
  assert.strictEqual(c[2].fadeLines.length, 0, 'belum ada pengurangan di ronde aktivasi');
  const html = HC.UI.summary(s, { idx: 0 }); assert(html.includes('Rincian chip per pemain') && html.includes('Chip akhir') && html.includes('Payday'));
});
ok('privasi baru: alokasi tetap rahasia; hasil hanya mengungkap kartu berpengaruh; kartu informasi tidak pernah', () => {
  const names = HC.Cards.CARDS.map((c) => c.name);
  const s = cardRound(newGame(3), [[0, 'sabotage', { player: 1, loc: 0 }], [1, 'omniscience'], [2, 'precision', { player: 0, loc: 4, player2: 0, loc2: 3 }]]);
  const alloc = [0, 1, 2].map((i) => HC.UI.allocation(s, i).replace(/<h3>Kartu aktif ronde ini<\/h3>[\s\S]*?<\/div><\/div>/, '').replace(/<h3>Insider Information: kartu pemain lain[\s\S]*?<\/div>/, '').replace(/<h3>Chip Sementara<\/h3>[\s\S]*?<\/div>/, '')).join('\n');
  names.filter((n) => n !== 'Last Calculation').forEach((n) => assert(!alloc.includes(n), 'alokasi bocor: ' + n));
  fight(s, { 0: { attacks: [A(1, 0, 3)] }, 1: { defense: [4, 1, 1, 1, 1] }, 2: { attacks: [A(0, 0, 2)] } });
  const html = HC.UI.battle(s) + HC.UI.summary(s, { idx: 0 });
  assert(html.includes('Sabotage'), 'kartu berpengaruh diungkap');
  ['Insider Information', 'Last Calculation', 'Precision'].forEach((n) => assert(!html.includes(n), n + ' tidak boleh muncul (informasi/tanpa pengaruh)'));
  const t = cardRound(newGame(3), [[0, 'surveillance'], [1, 'omniscience']]); fight(t, { 0: { attacks: [A(1, 0, 5)] } });
  const Rt = rep(t); assert(!/Surveillance|Insider Information/.test(JSON.stringify({ b: Rt.battles, c: Rt.coins, p: Rt.cards.filter((c) => c.scope === 'public') })), 'Insider Information/Surveillance bukan penyebab hasil; penjelasan kartu informasi hanya private');
  assert(Rt.cards.filter((c) => c.scope === 'private').length === 2 && Rt.cards.every((c) => c.scope === 'private'), 'penjelasan informasi tersedia untuk pemakai');
});
ok('Battle Report: invarian pada 120 game acak (angka rincian = angka hitung aktual, chip konsisten)', () => {
  let rounds = 0;
  [2, 3, 4].forEach((k) => { for (let g = 0; g < 40; g++) playGame(k, 12, Math.random, (s) => {
    rounds++; const R = rep(s); assert.strictEqual(R, s.history[s.history.length - 1].report, 'laporan tersimpan di riwayat');
    assert.strictEqual(R.battles.length, s.result.battles.length);
    R.battles.forEach((b, i) => {
      const raw = s.result.battles[i]; assert.strictEqual(b.rows.reduce((a, r) => a + r.delta, 0), 0, 'zero-sum per lokasi');
      b.rows.forEach((r, j) => {
        const p = raw.participants.find((x) => x.playerId === r.playerId);
        assert.strictEqual(r.base + r.steps.reduce((a, st) => a + st.value, 0), r.raw); assert.strictEqual(r.power, Math.max(0, r.raw)); assert.strictEqual(r.power, p.power);
        r.steps.forEach((st, q) => { assert.strictEqual(st.after - st.before, st.value); assert(q === 0 ? st.before === r.base : st.before === r.steps[q - 1].after); assert(!/Insider Information|Last Calculation/.test(st.text)); });
        assert.strictEqual(r.delta, raw.deltas[r.playerId]); assert.strictEqual(r.status === 'kalah', !p.won);
        if (r.status === 'kalah' && !r.protected) { assert.strictEqual(r.delta, -r.base); assert(/-\d+ chip/.test(r.coin)); }
        if (r.status === 'kalah' && r.protected) { assert.strictEqual(r.delta, 0); assert(/Time Manipulation/.test(r.coin)); }
      });
      assert(b.headline && b.reason && ['defense', 'attack', 'draw'].includes(b.kind));
    });
    R.coins.forEach((c) => { assert.strictEqual(c.start + c.cardLines.reduce((a, l) => a + l.amount, 0), c.afterCards); assert.strictEqual(c.afterCards + c.battleTotal, c.afterBattle); assert.strictEqual(c.afterBattle + c.fadeLines.reduce((a, l) => a + l.amount, 0), c.end); assert.strictEqual(c.battleLines.reduce((a, l) => a + l.delta, 0), c.battleTotal); });
    assert(HC.UI.battle(s) && (s.phase = 'summary', HC.UI.summary(s, { idx: 0 })));
  }); });
  assert(rounds > 500);
});

// ================= REVAMP: SISTEM CHIP SEMENTARA, ELIMINASI KARENA CHIP HILANG, RECOVERY NET, OMNISCIENCE =================
// Chip sementara aktif buatan (untuk skenario saldo tertentu) dengan ledger yang konsisten.
const inject = (s, pid, cardId, amount, due, coinsNow) => {
  const l = HC.Economy.addTemp(s, pid, amount, cardId, s.round, due); l.status = 'active';
  s.players[pid].coins = coinsNow; s.created += amount; s.startTotal = HC.Economy.total(s) - s.created;
  s.ledger.push({ round: s.round, type: 'temp', playerId: pid, amount, tempId: l.id, reason: HC.Cards.get(cardId).name });
  return l;
};
const enter = (s) => { if (s.phase === 'card') HC.Round.finishCardPhase(s); return s; };

ok('Payday (spec contoh): pengurangan 1 chip per ronde mulai ronde berikutnya; saldo 6 setelah battle -> kurangi 1 -> 5 -> tereliminasi, sisa chip sementara dihapus', () => {
  const s = newGame(2); s.players[0].coins = 8; s.startTotal = 28;
  cardRound(s, [[0, 'stipend']]); assert.strictEqual(s.players[0].coins, 11);
  fight(s, {}); assert.strictEqual(s.temps[0].removed, 0, 'ronde aktivasi: belum ada pengurangan'); assert.strictEqual(s.temps[0].status, 'active');
  s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s); assert.strictEqual(s.round, 2);
  fight(s, { 0: { attacks: [A(1, 0, 5)] }, 1: { defense: [10, 1, 1, 1, 1] } });   // P0 kalah 5: 11 -> 6, lalu pengurangan 1 -> 5
  assert.strictEqual(s.players[0].coins, 5); assert(s.players[0].eliminated); assert(s.result.eliminated.includes(0));
  assert.deepStrictEqual([s.temps[0].status, s.temps[0].removed, s.temps[0].unfaded], ['cut', 1, 2]); assert.strictEqual(s.unfaded, 2);
  assert.strictEqual(s.ledger.filter((e) => e.type === 'fade').length, 1); assert.strictEqual(s.ledger.filter((e) => e.type === 'fadecut').length, 1); assert.strictEqual(s.created, 2, 'chip sementara 3 cair, 1 dikurangi'); HC.Economy.check(s);
  const c = rep(s).coins[0]; assert.deepStrictEqual([c.afterBattle, c.end], [6, 5]); assert(/saldo 6 menjadi 5/.test(c.fadeLines[0].text) && /tereliminasi/.test(c.fadeLines[0].text) && /chip hilang 1\/3/.test(c.fadeLines[0].text));
});
ok('Payday: tidak ada pengurangan di ronde aktivasi; menang battle menambah saldo; pengurangan pertama dikurangi di ronde berikutnya setelah battle', () => {
  const s = cardRound(newGame(2), [[0, 'stipend']]);
  fight(s, { 0: { attacks: [A(1, 0, 6)] }, 1: { defense: [3, 1, 1, 1, 1] } });   // 23 + 3 (hadiah) = 26, belum ada pengurangan
  assert.deepStrictEqual(coins(s), [26, 17]); assert(!s.players[0].eliminated); HC.Economy.check(s);
  assert(/p0 menggunakan Payday dan mendapat 3 chip tambahan\. Saldo meningkat dari 20 menjadi 23\. Chip tambahan ini hilang 1 chip per ronde, setelah battle ronde 2 sampai ronde 4\./.test(rep(s).cards.find((c) => c.cardId === 'stipend').text));
  s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s); fight(s, {});
  assert.deepStrictEqual(coins(s), [25, 17]); assert.strictEqual(s.temps[0].removed, 1);
  assert(/kehilangan chip tambahan dari Payday \(1\/3\): -1 chip, masih ada 2 chip yang akan hilang/.test(rep(s).cards.map((c) => c.text).join(' ')), 'pengurangan dijelaskan'); HC.Economy.check(s);
});
ok('Payday: kalah battle tidak menghapus chip yang akan hilang chip sementara (kerugian dan pengurangan sama-sama ditanggung)', () => {
  const s = cardRound(newGame(2), [[0, 'stipend']]);
  fight(s, { 0: { attacks: [A(1, 0, 5)] }, 1: { defense: [9, 1, 1, 1, 1] } });   // 23 - 5 = 18, belum ada pengurangan
  assert.deepStrictEqual(coins(s), [18, 25]); assert.strictEqual(s.temps[0].removed, 0);
  s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s); fight(s, {}); assert.deepStrictEqual([s.players[0].coins, s.temps[0].removed, s.temps[0].status], [17, 1, 'active']);
});
ok('Payday: sisa chip sementara dihabiskan saat game berakhir sebelum pengurangan selesai', () => {
  const s = newGame(2, { maxRounds: 3 }); adv(s); enter(s); assert.strictEqual(s.round, 2); assert(HC.Cards.use(s, 0, 'stipend', {}).ok === false || true);
  s.phase = 'card'; s.cardPhase = s.cardPhase || { used: { 0: 0, 1: 0 }, order: [0, 1], report: [], dealt: {} }; s.cardPhase.used[0] = 0; give(s, 0, 'stipend'); assert(HC.Cards.use(s, 0, 'stipend', {}).ok); HC.Round.finishCardPhase(s);
  assert.strictEqual(s.players[0].coins, 23); fight(s, {}); assert.strictEqual(s.temps[0].removed, 0); s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s); assert.strictEqual(s.round, 3);
  fight(s, {}); assert(HC.Round.isOver(s)); assert.deepStrictEqual(coins(s), [20, 20], 'pengurangan 1 + penghabisan sisa 2'); assert.strictEqual(s.temps[0].status, 'faded');
  assert.strictEqual(s.ledger.filter((e) => e.type === 'fade').length, 2); assert(s.ledger.some((e) => e.type === 'fade' && /game berakhir/.test(e.reason))); HC.Economy.check(s);
});
ok('Insider Information (spec contoh): saldo 8 sebelum pengurangan 4 -> 4 -> tereliminasi, saldo akhir ditetapkan 5 (selisih 1 dihapus, bukan chip baru)', () => {
  const s = newGame(2); const l = inject(s, 0, 'stipend', 4, 1, 8); fight(s, {});
  assert.strictEqual(s.players[0].coins, 5); assert(s.players[0].eliminated); assert.deepStrictEqual([l.status, l.removed, l.unfaded], ['cut', 3, 1]); assert.strictEqual(s.unfaded, 1);
  assert.strictEqual(s.created, 1, 'chip sementara yang tidak bisa dikurangi tetap tercatat sebagai chip tercipta (tidak ada chip baru lain)'); HC.Economy.check(s);
  assert(/1 chip tidak bisa dikurangi/.test(rep(s).coins[0].fadeLines[0].text));
  const s2 = newGame(2); inject(s2, 0, 'omniscience', 4, 1, 12); fight(s2, {}); assert.strictEqual(s2.players[0].coins, 8); assert(!s2.players[0].eliminated, 'saldo di atas 5 tetap aktif');
  const s3 = newGame(2); inject(s3, 0, 'omniscience', 4, 1, 9); fight(s3, {}); assert.strictEqual(s3.players[0].coins, 5); assert(s3.players[0].eliminated, '9 - 4 = 5 -> tereliminasi, tanpa selisih'); assert.strictEqual(s3.temps[0].unfaded, 0);
});
ok('Chip sementara aktif saja tidak mengeliminasi; pengurangan ganda tidak terjadi; chip sementara tetap tercatat saat ronde berganti', () => {
  const s = newGame(2); const l = inject(s, 0, 'stipend', 4, 3, 9); fight(s, {}); assert(!s.players[0].eliminated); assert.strictEqual(l.status, 'active'); assert.strictEqual(s.players[0].coins, 9);
  s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s); fight(s, {}); assert.strictEqual(l.status, 'active', 'belum hilang (ronde 2)'); s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s);
  assert.strictEqual(s.round, 3); fight(s, {}); assert.strictEqual(l.status, 'faded'); assert.strictEqual(s.players[0].coins, 5, '9 - 4 = 5');   // hilang ronde 3
  assert.strictEqual(s.ledger.filter((e) => e.type === 'fade' && e.tempId === l.id).length, 1);
});
ok('Chip sementara terjadwal dibatalkan jika pemain tereliminasi sebelum cair (tidak menerima bonus)', () => {
  const s = newGame(3); s.players[0].coins = 6; s.startTotal = 46;
  cardRound(s, []); HC.Economy.addTemp(s, 0, 4, 'stipend', s.round + 1, s.round + 2); assert.strictEqual(s.temps[0].status, 'scheduled');
  fight(s, { 0: { attacks: [A(1, 0, 1)] }, 1: { defense: [3, 1, 1, 1, 1] } });   // P0 kalah 1 -> 5 -> tereliminasi
  assert(s.players[0].eliminated); assert.strictEqual(s.temps[0].status, 'cancelled'); s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s); assert.strictEqual(s.players[0].coins, 5); assert.strictEqual(s.created, 0);
  assert(!HC.Cards.use(s, 0, 'omniscience', {}).ok); assert.strictEqual(s.decisions[0], undefined, 'pemain tereliminasi tidak mengalokasikan');
});
ok('Chip sementara aktif milik pemain yang tereliminasi karena battle dihapus (tidak dikurangi lagi), tercatat di ledger', () => {
  const s = newGame(2); const l = inject(s, 0, 'stipend', 4, 5, 8); fight(s, { 0: { attacks: [A(1, 0, 4)] }, 1: { defense: [10, 1, 1, 1, 1] } });   // 8 - 4 = 4 -> tereliminasi
  assert(s.players[0].eliminated); assert.strictEqual(l.status, 'cut'); assert.strictEqual(l.removed, 0); assert.strictEqual(s.ledger.filter((e) => e.type === 'fadecut').length, 1); HC.Economy.check(s);
});
ok('activateTemps sendiri menolak pemain tereliminasi dan jadwal yang terlewat (lapisan pengaman kedua)', () => {
  const s = newGame(3); const a = HC.Economy.addTemp(s, 1, 4, 'stipend', s.round, s.round + 1); s.players[1].eliminated = true; s.players[1].coins = 5; s.startTotal -= 15;
  assert.strictEqual(HC.Economy.activateTemps(s).length, 0); assert.strictEqual(a.status, 'cancelled'); assert.strictEqual(s.players[1].coins, 5); assert.strictEqual(s.created, 0);
  const b = HC.Economy.addTemp(s, 0, 4, 'stipend', s.round - 1, s.round); assert.strictEqual(HC.Economy.activateTemps(s).length, 0); assert.strictEqual(b.status, 'cancelled', 'jadwal terlewat tidak dicairkan telat'); HC.Economy.check(s);
});
ok('Akhir game: chip sementara yang belum hilang dihabiskan sebelum peringkat; chip tambahan Insider Information di ronde terakhir tetap dikurangi', () => {
  const s = newGame(2, { maxRounds: 3 }); adv(s); adv(s); enter(s); assert.strictEqual(s.round, 3); inject(s, 0, 'stipend', 4, 5, 24); fight(s, {});
  assert.deepStrictEqual(coins(s), [20, 20], 'dihabiskan saat game berakhir'); assert(HC.Round.isOver(s)); assert(s.ledger.some((e) => e.type === 'fade' && /game berakhir/.test(e.reason))); HC.Economy.check(s);
  const t = newGame(2, { maxRounds: 2 }); adv(t); give(t, 0, 'omniscience'); assert(HC.Cards.use(t, 0, 'omniscience', {}).ok); HC.Round.finishCardPhase(t);
  assert.strictEqual(t.temps.length, 1); assert.strictEqual(t.players[0].coins, 25); assert(HC.Cards.omniActive(t, 0), 'informasi tetap aktif di ronde terakhir');
  assert(/ronde terakhir/.test(HC.UI.allocation(t, 0)), 'panel menandai ronde terakhir'); fight(t, {}); assert.deepStrictEqual(coins(t), [20, 20], 'chip tambahan 5 hilang sebelum peringkat akhir'); HC.Economy.check(t);
});
ok('Dua chip sementara hilang bersamaan (dua pemain): masing-masing dikurangi sekali', () => {
  const s = newGame(2); inject(s, 0, 'stipend', 3, 1, 15); inject(s, 1, 'stipend', 4, 1, 15); fight(s, {});
  assert.deepStrictEqual(coins(s), [12, 11]); assert(!s.players[0].eliminated && !s.players[1].eliminated); assert.deepStrictEqual(s.temps.map((l) => l.status), ['faded', 'faded']); HC.Economy.check(s);
});
ok('Time Manipulation tidak membatalkan transaksi ekonomi non-pertarungan (pengurangan chip sementara, pencurian)', () => {
  const s = cardRound(newGame(2), [[0, 'reversal']]); inject(s, 0, 'stipend', 3, 1, 23);
  const r = fight(s, { 0: { attacks: [A(1, 0, 5)] }, 1: { defense: [9, 1, 1, 1, 1] } });
  assert.strictEqual(r.deltas[0], 0, 'kerugian battle dilindungi'); assert.strictEqual(s.players[0].coins, 20, 'chip sementara tetap dikurangi'); assert.strictEqual(s.temps[0].removed, 3);
  const s4 = cardRound(newGame(2), [[0, 'reversal'], [1, 'tax']], taxRng()); assert.deepStrictEqual(coins(s4), [17, 23], 'pencurian tidak dibatalkan');
});

ok('Recovery: kerugian bersih (untung & rugi di ronde yang sama saling mengurangi), tiap transaksi dihitung sekali', () => {
  const s = newGame(3);
  fight(s, { 0: { defense: [1, 5, 1, 1, 1], attacks: [A(1, 0, 4)] }, 1: { defense: [6, 1, 1, 1, 1] }, 2: { attacks: [A(0, 1, 2)] } });   // P0: -4 (serang) +2 (bertahan) = -2
  assert.strictEqual(s.history[0].lost[0], 2, 'net, bukan 4'); s.phase = 'summary'; HC.Round.next(s, () => 0);
  const before = s.players[0].coins; cardRound(s, [[0, 'recovery']]); assert.strictEqual(s.players[0].coins, before + 3, 'pulih 2 + bonus 1'); assert.strictEqual(s.created, 3, 'chip baru, bukan transfer');
  assert.strictEqual(s.ledger.filter((e) => e.type === 'grant').length, 1);
  const g = newGame(3); fight(g, { 0: { defense: [1, 8, 1, 1, 1], attacks: [A(1, 0, 2)] }, 1: { defense: [6, 1, 1, 1, 1] }, 2: { attacks: [A(0, 1, 6)] } });   // P0 -2 +6 = +4 -> tidak rugi
  assert.strictEqual(g.history[0].lost[0] || 0, 0); g.phase = 'summary'; HC.Round.next(g, () => 0); cardState(g); assert(/chip yang hilang/.test(useErr(g, 0, 'recovery', {})));
});
ok('Recovery: pencurian kartu dihitung sebagai kerugian; chip sementara & pengurangannya tidak; maksimal 2', () => {
  const s = cardRound(newGame(2), [[1, 'tax']], taxRng()); fight(s, {}); assert.strictEqual(s.history[0].lost[0], 3); s.phase = 'summary'; HC.Round.next(s, () => 0);
  const b = s.players[0].coins; cardRound(s, [[0, 'recovery']]); assert.strictEqual(s.players[0].coins, b + 3, 'kerugian 3 -> pulih maksimal 2, +1 bonus');
  const t = cardRound(newGame(2), [[0, 'stipend']]); fight(t, {}); assert.strictEqual(t.history[0].lost[0] || 0, 0, 'pengurangan chip sementara bukan kerugian'); t.phase = 'summary'; HC.Round.next(t, () => 0); cardState(t); assert(/chip yang hilang/.test(useErr(t, 0, 'recovery', {})));
  const u = cardRound(newGame(2), [[0, 'penetration']]); fight(u, { 0: { attacks: [A(1, 0, 5)] } }, () => 0); assert.strictEqual(u.history[0].lost[1], 2, 'kalah battle 1 + dicuri Pillager 1 = kerugian bersih 2');
  assert.strictEqual(HC.Economy.netLoss(u, 1), u.history[0].lost[1] || 0, 'netLoss konsisten dengan riwayat');
});
ok('Pillager tercatat di ledger dan menjaga batas eliminasi; Economic Boom tidak membuat chip sementara', () => {
  const s = cardRound(newGame(2), [[0, 'boom']]); assert.strictEqual(s.players[0].coins, 24); assert.strictEqual(s.temps.length, 0);
  const p = newGame(2); p.players[1].coins = 6; p.startTotal = 26; cardRound(p, [[0, 'penetration']]); fight(p, { 0: { attacks: [A(1, 0, 5)] } }, () => 0); assert.deepStrictEqual(coins(p), [21, 5], 'korban tidak dicuri dan sudah di batas'); assert.strictEqual(p.ledger.filter((e) => e.type === 'transfer').length, 0);
  const q = cardRound(newGame(2), [[0, 'penetration']]); fight(q, { 0: { attacks: [A(1, 0, 5)] } }, () => 0); assert.deepStrictEqual(coins(q), [22, 18]); assert.strictEqual(q.ledger.filter((e) => e.type === 'transfer').length, 1); assert(q.ledger.find((e) => e.type === 'transfer').post, 'dicatat sebagai pencurian setelah battle'); HC.Economy.check(q);
});
ok('Battle Report: setiap efek kartu ekonomi/chip sementara punya penjelasan dari data aktual (contoh spesifikasi)', () => {
  let s = cardRound(newGame(2), [[0, 'stipend']]); fight(s, {}); let n = rep(s).cards.find((c) => c.cardId === 'stipend');
  assert(/p0 menggunakan Payday dan mendapat 3 chip tambahan\. Saldo meningkat dari 20 menjadi 23\. Chip tambahan ini hilang 1 chip per ronde, setelah battle ronde 2 sampai ronde 4\./.test(n.text)); assert.strictEqual(n.scope, 'public');
  s = cardRound(newGame(2), [[0, 'boom']]); fight(s, {}); assert(/p0 menggunakan Economic Boom dan mendapat \+4 chip secara langsung\. Saldo meningkat dari 20 menjadi 24\. Di ronde 2 chip-nya berkurang 2 secara langsung \(bonus akhir \+2 chip\)/.test(rep(s).cards[0].text), rep(s).cards[0].text);
  s = cardRound(newGame(4), [[0, 'tax']], taxRng(0, 0, 0.99)); fight(s, {}); n = rep(s).cards[0].text;
  assert(/p0 menggunakan Tax Collector\. Undian jumlah pencurian: 3 chip\. Berhasil mencuri 2 chip dari p1 serta 1 chip dari p3 melalui tiga pengundian acak/.test(n), n); assert(/Log undian: 1\) p1/.test(n));
  assert(/Tax Collector \(kartu milik p0\): \+2 chip dari p1\./.test(rep(s).coins[0].cardLines.map((l) => l.text).join(' ')), 'chip dari satu korban digabung jadi satu baris');
  s = cardRound(newGame(3), [[0, 'omniscience']]); fight(s, {}); n = rep(s).cards[0]; assert.strictEqual(n.scope, 'private'); assert(/seluruh kartu pemain lain \(nama, tier, status\) terlihat selama empat ronde/.test(n.text) && /5 chip tambahan yang hanya bertahan selama ronde ini/.test(n.text));
  s = cardRound(newGame(2), [[0, 'surveillance']]); fight(s, {}); assert(/mengalokasikan paling akhir/.test(rep(s).cards[0].text) && /tanpa penyerang/.test(rep(s).cards[0].text)); assert.strictEqual(rep(s).cards[0].scope, 'private');
  s = newGame(2); s.history.push({ round: 1, decisions: {}, lost: { 0: 5 } }); cardRound(s, [[0, 'recovery']]); fight(s, {}); assert(/p0 menggunakan Recovery dan memulihkan 2 chip dari kerugian bersih ronde lalu \(5 chip\), ditambah bonus 1 chip karena berhasil memulihkan penuh \(total \+3 chip\)\. Chip ini baru, bukan dicuri/.test(rep(s).cards[0].text), rep(s).cards[0].text);
  s = newGame(2); s.history.push({ round: 1, decisions: {}, lost: { 0: 1 } }); cardRound(s, [[0, 'recovery']]); fight(s, {}); assert(/memulihkan 1 chip dari kerugian bersih ronde lalu \(1 chip\)\. Chip ini baru/.test(rep(s).cards[0].text) && !/bonus/.test(rep(s).cards[0].text));
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, { 0: { attacks: [A(1, 0, 5), A(1, 1, 5)] } }, (() => { const q = [0.99, 0]; return () => (q.length ? q.shift() : 0); })()); n = rep(s).cards[0];
  assert(/p0 menggunakan Pillager dan mencuri 1 chip dari p1 \(peluang 70% per kemenangan di petak lawan; berhasil di percobaan ke-2 dari 2 kemenangan di petak lawan\)\./.test(n.text), n.text); assert.strictEqual(n.scope, 'public');
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, {}); assert(/tidak memenangkan pertarungan di petak lawan sehingga tidak ada kesempatan mencuri/.test(rep(s).cards[0].text));
  s = cardRound(newGame(2), [[0, 'penetration']]); fight(s, { 0: { attacks: [A(1, 0, 5)] } }, () => 0.99); assert(/menang di 1 petak lawan, tetapi pencurian gagal di 1 kesempatan \(peluang 70% tiap kali\)\. Tidak ada chip berpindah/.test(rep(s).cards[0].text), rep(s).cards[0].text);
});
ok('Interaksi kartu: Sabotage + Penetration tidak menggandakan penalti; Counter Attack menghitung pemain unik; Absolute Defense tanpa serangan tidak terpakai', () => {
  const ps = mk(4).players;
  let r = run(ps, { 0: dec(D5, [A(3, 0, 10)]), 1: dec(D5, [A(3, 0, 10)]), 2: dec(D5, [A(3, 0, 10)]), 3: dec([12, 1, 1, 1, 1]) }, [M('defPenalty', { playerId: 0, targetPlayerId: 3, loc: 0, value: 2 }), M('atkPenalty', { playerId: 0, targetPlayerId: 3, loc: 0, value: 2 })]);
  const b = r.battles[0]; assert.strictEqual(b.participants.find((x) => x.playerId === 0).penalty, 0, 'pemilik Sabotage tidak terkena'); assert.strictEqual(b.participants.find((x) => x.playerId === 1).penalty, 2); assert.strictEqual(b.participants.find((x) => x.role === 'defense').penalty, 2);
  r = run(ps, { 0: dec(D5, [A(3, 0, 4), A(3, 0, 4)]), 1: dec(D5, [A(3, 0, 4)]), 2: dec(D5), 3: dec([1, 1, 1, 1, 1]) }, [M('counter', { playerId: 3, loc: 0, value: 4, extra: 3, cap: 3 })]);
  assert.strictEqual(r.battles[0].participants.find((x) => x.role === 'defense').bonus, 10, '2 pemain unik (bukan 3 unit serangan): 4 + 3 x 2');
  const s = cardRound(newGame(3), [[0, 'protection', { loc: 2 }]]); fight(s, { 1: { attacks: [A(0, 0, 3)] } }); assert(/Tidak terpakai/.test(s.roundCards[0].note));
});
ok('Anti-bug chip sementara: 600 game acak (2/3/4 pemain), invarian ledger, tanpa saldo negatif, tanpa chip sementara menggantung, eliminasi tidak aktif', () => {
  let tempsPaid = 0, elimByTemp = 0, unfaded = 0;
  for (let i = 0; i < 600; i++) {
    const rounds = [12, 15, 20][i % 3], k = 2 + (Math.floor(i / 3) % 3);
    const { s } = playGame(k, rounds, Math.random, (st) => {
      HC.Economy.check(st);
      st.players.forEach((p) => { assert(p.coins >= 0); if (p.eliminated) assert(!st.temps.some((l) => l.playerId === p.id && (l.status === 'active' || l.status === 'scheduled')), 'pemain tereliminasi tanpa chip sementara aktif'); });
      const ids = st.temps.map((l) => l.id); assert.strictEqual(new Set(ids).size, ids.length);
      st.temps.forEach((l) => { assert(['scheduled', 'active', 'faded', 'cut', 'cancelled'].includes(l.status)); assert(l.removed + l.unfaded <= l.amount); assert(l.status !== 'faded' || l.removed === l.amount); });
      assert(st.temps.filter((l) => l.status === 'faded' || l.status === 'cut').every((l) => l.removed + l.unfaded === l.amount && st.ledger.filter((e) => e.tempId === l.id && e.type === 'fade').reduce((n, e) => n + e.amount, 0) === l.removed && st.ledger.filter((e) => e.tempId === l.id && e.type === 'fadecut').length <= 1), 'total pengurangan = removed; sisa = unfaded; tidak ada pengurangan ganda');
      assert(st.temps.every((l) => st.ledger.filter((e) => e.tempId === l.id && e.type === 'fade').every((e) => e.amount <= l.perRound || /game berakhir/.test(e.reason))), 'tiap pengurangan maksimal 1 chip kecuali penghabisan akhir game');
      assert(st.temps.every((l) => new Set(st.ledger.filter((e) => e.tempId === l.id && e.type === 'fade' && !/game berakhir/.test(e.reason)).map((e) => e.round)).size === st.ledger.filter((e) => e.tempId === l.id && e.type === 'fade' && !/game berakhir/.test(e.reason)).length), 'paling banyak satu pengurangan per ronde');
    });
    assert(s.temps.every((l) => l.status !== 'active' && l.status !== 'scheduled'), 'tidak ada chip sementara menggantung');
    s.temps.forEach((l) => { if (l.status === 'faded') tempsPaid++; if (l.unfaded) unfaded++; });
    elimByTemp += s.ledger.filter((e) => e.type === 'fade' && e.after <= 5).length;
  }
  assert(tempsPaid > 100, 'chip sementara benar-benar terpakai: ' + tempsPaid); console.log('  (info) 600 game acak: chip sementara habis ' + tempsPaid + ', eliminasi saat pengurangan ' + elimByTemp + ', chip sementara sebagian dihapus ' + unfaded);
});
// ================= ECONOMIC BOOM: KAPASITAS +4, TURUN 1 PER RONDE (2 KALI) =================
ok('Economic Boom: +4 saat dipakai, -2 di ronde berikutnya, lalu tetap +2 (24 -> 22 -> 22)', () => {
  const s = newGame(2); give(s, 0, 'boom'); cardState(s); assert(HC.Cards.use(s, 0, 'boom', {}).ok); HC.Round.finishCardPhase(s);
  assert.strictEqual(s.round, 1); assert.strictEqual(s.players[0].coins, 24, 'ronde pemakaian: +4, bisa dialokasikan'); assert.strictEqual(s.created, 4);
  const seen = [s.players[0].coins];
  for (let r = 2; r <= 5; r++) { adv(s); enter(s); assert.strictEqual(s.round, r); seen.push(s.players[0].coins); HC.Economy.check(s); }
  assert.deepStrictEqual(seen, [24, 22, 22, 22, 22]);
  assert.strictEqual(s.ledger.filter((e) => e.type === 'decay').length, 1, 'tepat satu pengurangan'); assert.strictEqual(s.created, 2, 'chip tercipta bersih +2'); assert.strictEqual(s.players[1].coins, 20);
  assert.strictEqual(s.temps.length, 0);
});
ok('Economic Boom: pengurangan dihitung sebelum alokasi (chip yang bisa dialokasikan ikut turun); battle ronde itu memakai saldo baru', () => {
  const s = newGame(2); give(s, 0, 'boom'); cardState(s); HC.Cards.use(s, 0, 'boom', {}); HC.Round.finishCardPhase(s); adv(s); enter(s);
  assert.strictEqual(s.players[0].coins, 22); assert.strictEqual(HC.State.check(s, 0).remaining, 22 - 5 * 0 - HC.State.check(s, 0).defense - HC.State.check(s, 0).attack);
  const c = HC.Cards.get('boom'), d = c.desc; assert(/\+4 chip/.test(d) && /-2 chip/.test(d) && /ronde berikutnya/.test(d));
});
ok('Economic Boom: pengurangan tidak menurunkan saldo ke batas eliminasi; pemain tereliminasi tidak dikenai; tidak dipanggil dua kali', () => {
  const s = newGame(2); give(s, 0, 'boom'); cardState(s); HC.Cards.use(s, 0, 'boom', {}); HC.Round.finishCardPhase(s);
  fight(s, { 1: { attacks: [A(0, 0, 18)] }, 0: { defense: [1, 1, 1, 1, 1] } }); s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s);
  HC.Round.startAllocation(s); HC.Round.startAllocation(s);
  assert(s.players[0].coins >= 0 && s.ledger.filter((e) => e.type === 'decay').length <= 1, 'satu pengurangan per ronde'); HC.Economy.check(s);
  const t = newGame(2); t.players[0].coins = 6; t.startTotal = 26; give(t, 0, 'boom'); cardState(t); HC.Cards.use(t, 0, 'boom', {}); HC.Round.finishCardPhase(t);
  t.players[0].coins = 6; t.created -= 4; adv(t); enter(t); assert.strictEqual(t.players[0].coins, 6, 'tidak turun ke batas eliminasi (5)'); assert(!t.players[0].eliminated); HC.Economy.check(t);
});
ok('Economic Boom: laporan menampilkan pengurangan di rincian chip dan catatan publik', () => {
  const s = newGame(2); give(s, 0, 'boom'); cardState(s); HC.Cards.use(s, 0, 'boom', {}); HC.Round.finishCardPhase(s); fight(s, {}); s.phase = 'summary'; HC.Round.next(s, () => 0); enter(s); fight(s, {});
  const R = rep(s); assert(R.cards.some((c) => c.scope === 'public' && /Chip p0 berkurang 2 secara langsung akibat Economic Boom/.test(c.text)));
  assert(/Economic Boom \(chip berkurang\) \(kartu milik p0\): -2 chip/.test(R.coins[0].cardLines[0].text)); assert.strictEqual(R.coins[0].afterCards, 22);
  assert(HC.UI.summary(s, { idx: 0 }).includes('Chip p0 berkurang 2'));
});
ok('Counter Attack: +1 chip bonus hanya jika petak dipilih diserang lebih dari 1 pemain (menang atau kalah); tercatat di laporan', () => {
  let s = cardRound(newGame(3), [[2, 'counter', { loc: 0 }]]);
  fight(s, { 0: { attacks: [A(2, 0, 2)] }, 1: { attacks: [A(2, 0, 2)] }, 2: { defense: [6, 1, 1, 1, 1] } });
  assert.strictEqual(s.roundCards[0].bonus, 1); assert.strictEqual(s.players[2].coins, 20 + 4 + 1); HC.Economy.check(s);
  assert(rep(s).cards.some((c) => c.scope === 'public' && /diserang 2 pemain, sehingga mendapat \+1 chip bonus/.test(c.text)));
  s = cardRound(newGame(3), [[2, 'counter', { loc: 0 }]]);
  fight(s, { 0: { attacks: [A(2, 0, 2)] }, 2: { defense: [6, 1, 1, 1, 1] } });
  assert.strictEqual(s.roundCards[0].bonus, 0); assert.strictEqual(s.players[2].coins, 22, 'satu penyerang: tanpa bonus chip');
  s = cardRound(newGame(4), [[3, 'counter', { loc: 0 }]]);
  fight(s, { 0: { attacks: [A(3, 0, 18)] }, 1: { attacks: [A(3, 0, 1)] }, 3: { defense: [1, 1, 1, 1, 1] } });
  assert.strictEqual(s.roundCards[0].bonus, 1, 'bonus tetap diberikan walau petak kalah'); HC.Economy.check(s);
});
// ================= MODE (Normal / Card / Complex) =================
const advance = (s) => { s.phase = 'summary'; HC.Round.next(s, () => 0); };
const setCoins = (s, pid, v) => { s.startTotal += v - s.players[pid].coins; s.players[pid].coins = v; };   // jaga invarian total chip
ok('mode: bawaan = card (perilaku lama), Normal tanpa kartu sama sekali, Complex = kartu + quest + 1 chip per ronde', () => {
  assert.strictEqual(newGame(2).cfg.mode, 'card'); assert.strictEqual(newGame(2).cfg.quests, false); assert.strictEqual(newGame(2).cfg.roundIncome, 0);
  assert.deepStrictEqual(newGame(2, { mode: 'normal' }).cfg.dealRounds, []); assert.deepStrictEqual(newGame(2, { mode: 'complex' }).cfg.dealRounds, [2, 6, 10]);
  assert.strictEqual(newGame(2, { mode: 'complex' }).cfg.quests, true); assert.strictEqual(newGame(2, { mode: 'complex' }).cfg.roundIncome, 1);
  assert.strictEqual(newGame(2, { mode: 'normal' }).cfg.quests, false);
});
ok('Normal Mode: tidak ada Card Phase/kartu di ronde 2/6/10, tidak ada income, tidak ada quest', () => {
  const s = newGame(3, { mode: 'normal', maxRounds: 12 });
  for (let r = 1; r <= 12; r++) {
    assert.strictEqual(s.round, r); assert.strictEqual(s.phase, 'allocation', 'ronde ' + r + ' langsung alokasi'); assert(s.players.every((p) => p.cards.length === 0));
    const decs = r === 3 ? { 0: { defense: D5.slice(), attacks: [A(1, 0, 6), A(1, 1, 6), A(1, 2, 6), A(1, 3, 6), A(1, 4, 6)] }, 1: { defense: D5.slice() } } : {};
    fight(s, decs); assert.strictEqual(s.result.quests, null); advance(s); if (r < 12) assert.strictEqual(s.phase, 'allocation');
  }
  assert.strictEqual(s.created, 0); assert.strictEqual(s.ledger.filter((e) => e.type === 'grant').length, 0);
});
ok('Card Mode: kartu dibagikan di ronde 2, tanpa income dan tanpa quest', () => {
  const s = newGame(2, { mode: 'card' }); fight(s, {}); advance(s);
  assert.strictEqual(s.round, 2); assert.strictEqual(s.phase, 'card'); assert(s.players.every((p) => p.cards.length === 1));
  assert.strictEqual(s.created, 0); assert.strictEqual(s.crown.length, 0); assert.strictEqual(HC.Quest.settle(s, []), null);
});
ok('Complex Mode: kartu di ronde 2/6/10 dan +1 chip untuk semua pemain aktif tiap ronde (juga ronde 1), tanpa ganda', () => {
  const s = newGame(3, { mode: 'complex' });
  assert(s.players.every((p) => p.coins === 21), 'ronde 1: +1'); assert.strictEqual(s.created, 3);
  HC.Round.startAllocation(s); HC.Round.startAllocation(s); assert(s.players.every((p) => p.coins === 21), 'tidak diberikan dua kali');
  fight(s, {}); advance(s); assert.strictEqual(s.phase, 'card'); HC.Round.finishCardPhase(s);   // income masuk saat alokasi dimulai, setelah Card Phase
  assert(s.players.every((p) => p.coins === 22), 'ronde 2: +1 lagi'); HC.Round.startAllocation(s); assert(s.players.every((p) => p.coins === 22)); HC.Economy.check(s);
  fight(s, {}); advance(s); assert.strictEqual(s.round, 3); assert.strictEqual(s.phase, 'card', 'kartu yang belum dipakai membuat Card Phase muncul tiap ronde'); HC.Round.finishCardPhase(s); assert.strictEqual(s.phase, 'allocation'); assert(s.players.every((p) => p.coins === 23)); HC.Economy.check(s);
  fight(s, {}); const rc = HC.Report.coins(s, 0); assert(rc.cardLines.some((l) => /Pendapatan ronde \(Complex Mode\): \+1 chip/.test(l.text))); assert.strictEqual(rc.start + 1, rc.afterCards);
  s.players[2].eliminated = true; advance(s); HC.Round.finishCardPhase(s); assert.strictEqual(s.players[2].coins, 23, 'pemain tereliminasi tidak mendapat income'); assert.strictEqual(s.players[0].coins, 24);
});
ok('Crown Hunter: menang (menyerang) melawan pemegang mahkota = +3 chip per pertarungan, maksimal 6 per ronde', () => {
  const s = newGame(3, { mode: 'complex' }); setCoins(s, 0, 30); HC.Quest.begin(s);
  assert.deepStrictEqual(s.crown, [0]);
  const r = fight(s, { 1: { defense: D5.slice(), attacks: [A(0, 0, 8), A(0, 1, 8), A(0, 2, 8)] } });
  assert.strictEqual(s.players[1].coins, 21 + 3 + 6, '3 hadiah battle + bonus dibatasi 6'); assert.strictEqual(s.players[0].coins, 27); assert.strictEqual(s.players[2].coins, 21);
  assert.strictEqual(r.quests.awards.length, 1); assert.strictEqual(r.quests.awards[0].amount, 6); assert.strictEqual(r.quests.awards[0].wins, 3);
  assert(/Crown Hunter \+6 chip/.test(r.quests.notes[0]) && /dibatasi maksimal 6/.test(r.quests.notes[0]));
  const rp = HC.Report.coins(s, 1); assert(rp.fadeLines.some((l) => l.amount === 6 && /Crown Hunter: \+6/.test(l.text)), 'ada di rincian chip pemain'); assert.strictEqual(rp.end, 30); assert.strictEqual(rp.afterBattle + 6, rp.end);
  assert(HC.UI.summary(s, { idx: 0 }).includes('Crown Hunter +6 chip')); HC.Economy.check(s);
});
ok('Crown Hunter: kemenangan bertahan melawan penyerang berstatus mahkota juga dihitung; menang dari non-mahkota tidak', () => {
  const s = newGame(3, { mode: 'complex' }); setCoins(s, 0, 30); HC.Quest.begin(s);
  const r = fight(s, { 0: { defense: D5.slice(), attacks: [A(1, 0, 4), A(2, 0, 4)] }, 1: { defense: [9, 1, 1, 1, 1] }, 2: { defense: [1, 1, 1, 1, 1], attacks: [A(1, 1, 3)] } });
  // p1 bertahan 9 di A: kalahkan p0 (mahkota, 4) -> +3; p2 menyerang p1 di A? tidak: p2 menyerang B milik p1 (3 vs 1) dan menang tapi bukan melawan mahkota
  assert.deepStrictEqual(r.quests.awards.map((a) => [a.playerId, a.amount]), [[1, 3]]); assert.strictEqual(r.quests.crown[0], 0);
  const b = r.battles.find((x) => x.defenderId === 1 && x.territory === 0); assert(b && b.winners.length === 1 && b.winners[0] === 1 && b.losers.includes(0), 'p1 menang bertahan melawan p0 (mahkota)');
});
ok('Crown Hunter: bukan mahkota jika semua pemain seri; seri teratas = semuanya pemegang mahkota; pemain yang bukan mahkota tidak memberi bonus', () => {
  const s = newGame(3, { mode: 'complex' }); assert.deepStrictEqual(s.crown, [], 'ronde 1: semua 21 chip');
  setCoins(s, 0, 30); setCoins(s, 1, 30); HC.Quest.begin(s); assert.deepStrictEqual(s.crown, [0, 1]);
  const r = fight(s, { 2: { defense: D5.slice(), attacks: [A(0, 0, 5), A(1, 0, 5)] }, 0: { defense: [2, 1, 1, 1, 1] }, 1: { defense: [2, 1, 1, 1, 1] } });
  assert.strictEqual(r.quests.awards.length, 1); assert.strictEqual(r.quests.awards[0].amount, 6); assert.strictEqual(s.players[2].coins, 21 + 4 + 6, 'hadiah 2+2 dari battle + bonus 6');
  assert.deepStrictEqual(newGame(2, { mode: 'complex' }).crown, []); const t = newGame(2, { mode: 'complex' }); setCoins(t, 0, 25); HC.Quest.begin(t); assert.deepStrictEqual(t.crown, [0]);
  assert.deepStrictEqual(newGame(2, { mode: 'card' }).crown, []); const u = newGame(2, { mode: 'card' }); setCoins(u, 0, 30); HC.Quest.begin(u); assert.deepStrictEqual(u.crown, []);
});
ok('Machine Killer: 5 kemenangan dalam satu ronde = +3 chip (4 kemenangan tidak)', () => {
  const s = newGame(2, { mode: 'complex' });
  const r = fight(s, { 1: { defense: D5.slice(), attacks: [0, 1, 2, 3, 4].map((t) => A(0, t, 2)) } });
  assert.strictEqual(r.battles.filter((b) => b.winners.includes(1)).length, 5);
  assert.strictEqual(s.players[1].coins, 21 + 5 + 3); assert.strictEqual(s.players[0].coins, 21 - 5); assert.deepStrictEqual(r.quests.awards.map((a) => [a.quest, a.playerId, a.amount]), [['machine', 1, 3]]);
  assert(/Machine Killer \+3 chip/.test(r.quests.notes[0])); assert(HC.Report.coins(s, 1).fadeLines.some((l) => l.amount === 3 && /Machine Killer/.test(l.text))); HC.Economy.check(s);
  const t = newGame(2, { mode: 'complex' }); const r2 = fight(t, { 1: { defense: D5.slice(), attacks: [0, 1, 2, 3].map((x) => A(0, x, 2)) } });
  assert.strictEqual(r2.quests.awards.length, 0); assert.strictEqual(t.players[1].coins, 21 + 4);
});
ok('Machine Killer menghitung kemenangan bertahan dan menyerang sekaligus; Crown Hunter + Machine Killer bisa didapat bersamaan', () => {
  const s = newGame(2, { mode: 'complex' }); setCoins(s, 0, 30); HC.Quest.begin(s);   // p0 mahkota
  const r = fight(s, { 1: { defense: D5.slice(), attacks: [0, 1, 2, 3, 4].map((t) => A(0, t, 2)) } });
  assert.deepStrictEqual(r.quests.awards.map((a) => [a.quest, a.amount]).sort(), [['crown', 6], ['machine', 3]]); assert.strictEqual(s.players[1].coins, 21 + 5 + 6 + 3);
  const t = newGame(3, { mode: 'complex' });   // p0 bertahan menang 3x (diserang p1,p2) + menyerang menang 2x
  const q = fight(t, { 0: { defense: [9, 9, 9, 1, 1], attacks: [A(1, 3, 3), A(2, 4, 3)] }, 1: { defense: D5.slice(), attacks: [A(0, 0, 2), A(0, 1, 2)] }, 2: { defense: D5.slice(), attacks: [A(0, 2, 2)] } });
  assert.strictEqual(q.battles.filter((b) => b.winners.includes(0)).length, 5); assert(q.quests.awards.some((a) => a.quest === 'machine' && a.playerId === 0));
});
ok('side quest dibayar sebelum eliminasi dan total chip konsisten (created ikut naik)', () => {
  const s = newGame(2, { mode: 'complex' }); const before = s.created;
  fight(s, { 1: { defense: D5.slice(), attacks: [0, 1, 2, 3, 4].map((t) => A(0, t, 2)) } });
  assert.strictEqual(s.created, before + 3); assert.strictEqual(HC.Economy.total(s), s.startTotal + s.created);
  assert.strictEqual(s.ledger.filter((e) => e.src === 'quest').reduce((n, e) => n + e.amount, 0), 3);
});
ok('UI: pilihan mode di Game Setup, tombol ? (info ronde, kartu, Side Quest Complex), deskripsi kartu aktif hanya untuk Insider Information & Surveillance', () => {
  assert(HC.UI.setup({ count: 2, names: ['a', 'b'], rounds: 12, mode: 'normal' }).includes('data-mode="complex"'));
  const c = newGame(2, { mode: 'complex' });
  assert(!HC.UI.allocation(c, 0).includes('Side Quest'), 'Side Quest dipindah dari layar utama ke tombol ?');
  assert(HC.UI.allocation(c, 0).includes('data-action="openHelp"'), 'tombol ? tersedia di layar alokasi');
  const hComplex = HC.UI.helpModal(c, 0, { help: true });
  assert(hComplex.includes('Side Quest') && hComplex.includes('Crown Hunter') && hComplex.includes('Machine Killer'));
  assert(hComplex.includes('Chip Pemain Ronde Ini') && hComplex.includes('Fungsi Keseluruhan Kartu'));
  assert(!HC.UI.helpModal(newGame(2, { mode: 'card' }), 0, { help: true }).includes('Side Quest'));
  assert(!HC.UI.helpModal(newGame(2, { mode: 'normal' }), 0, { help: true }).includes('Side Quest'));
  const ru = HC.UI.rules({ mode: 'complex' }); assert(/Normal Mode/.test(ru) && /Card Mode/.test(ru) && /Complex Mode/.test(ru) && /Crown Hunter/.test(ru) && /Machine Killer/.test(ru));
  setCoins(c, 0, 30); HC.Quest.begin(c);
  const h0 = HC.UI.helpModal(c, 0, { help: true }), h1 = HC.UI.helpModal(c, 1, { help: true });
  assert(/Kamu pemegang mahkota/.test(h0) && /Target yang harus diincar: p0 \(30 chip\)/.test(h1));
  const ka = cardRound(newGame(2), [[0, 'stipend'], [1, 'omniscience']]);
  const a0 = HC.UI.allocation(ka, 0), a1 = HC.UI.allocation(ka, 1);
  const box0 = a0.split('Kartu aktif ronde ini')[1].split('<section')[0];
  const box1 = a1.split('Kartu aktif ronde ini')[1].split('<section')[0];
  assert(box0.includes('Payday') && !box0.includes('hilang 1 chip per ronde'), 'deskripsi kartu aktif non-info dihilangkan');
  assert(box1.includes('Insider Information') && box1.includes('Aktif sampai ronde'), 'deskripsi kartu aktif Insider Information tetap tampil');
});

// ================= ATURAN: SATU LOKASI HANYA BOLEH DISERANG SEKALI =================
ok('serangan ganda di lokasi yang sama ditolak validasi', () => {
  const s = newGame(3);
  const d = s.decisions[0]; d.attacks = [A(1, 0, 2), A(1, 0, 3)];
  const v = HC.State.check(s, 0); assert(!v.valid && v.errors.some((e) => /sekali/.test(e)), 'duplikat harus ditolak');
  d.attacks = [A(1, 0, 2), A(1, 1, 3), A(2, 0, 1)]; assert(HC.State.check(s, 0).valid, 'lokasi/lawan berbeda boleh');
});
ok('addAttack mengisi petak kosong berurutan: lawan 1 lokasi A, B, C, ... lalu lawan 2', () => {
  const s = newGame(3), got = [];
  for (let i = 0; i < 10; i++) { assert.strictEqual(HC.State.addAttack(s, 0), true); const a = s.decisions[0].attacks[i]; got.push(a.targetId + ':' + a.territory); }
  assert.deepStrictEqual(got, ['1:0', '1:1', '1:2', '1:3', '1:4', '2:0', '2:1', '2:2', '2:3', '2:4']);
  assert.strictEqual(HC.State.addAttack(s, 0), false, 'semua petak terpakai -> tidak bisa tambah');
  assert.strictEqual(s.decisions[0].attacks.length, 10);
});
ok('2 pemain: lima serangan lalu penuh; hapus serangan membebaskan petak', () => {
  const s = newGame(2);
  for (let i = 0; i < 5; i++) assert(HC.State.addAttack(s, 0));
  assert.strictEqual(HC.State.addAttack(s, 0), false);
  HC.State.removeAttack(s, 0, 1); assert(HC.State.addAttack(s, 0));
  assert.strictEqual(s.decisions[0].attacks[4].territory, 1, 'petak yang dibebaskan terisi lagi');
});
ok('pemain 1 serang pemain 2 lokasi A (8 chip): hanya bisa ubah chip, tidak bisa serang A lagi', () => {
  const s = newGame(4);
  HC.State.addAttack(s, 0); HC.State.updateAttack(s, 0, 0, { amount: 8 });
  HC.State.addAttack(s, 0);
  assert.strictEqual(s.decisions[0].attacks[1].territory, 1, 'serangan kedua otomatis lokasi B');
  assert.strictEqual(HC.State.updateAttack(s, 0, 1, { territory: 0 }), false, 'pindah ke lokasi A yang terpakai ditolak');
  assert.strictEqual(s.decisions[0].attacks[1].territory, 1);
  assert.strictEqual(HC.State.updateAttack(s, 0, 1, { territory: 3 }), true, 'pindah ke petak lain boleh');
  HC.State.updateAttack(s, 0, 0, { amount: 6 }); assert.strictEqual(s.decisions[0].attacks[0].amount, 6, 'tambah/kurangi chip boleh');
  assert(HC.State.check(s, 0).valid);
});
ok('ganti lawan: pindah ke lokasi kosong pertama lawan itu, atau ditolak jika penuh', () => {
  const s = newGame(3);
  HC.State.addAttack(s, 0); HC.State.addAttack(s, 0);            // 1:0, 1:1
  HC.State.updateAttack(s, 0, 1, { targetId: 2 });                // 2:1 -> bebas, lokasi tetap B
  assert.deepStrictEqual([s.decisions[0].attacks[1].targetId, s.decisions[0].attacks[1].territory], [2, 1]);
  HC.State.addAttack(s, 0);                                       // 1:1 (petak kosong pertama)
  assert.deepStrictEqual([s.decisions[0].attacks[2].targetId, s.decisions[0].attacks[2].territory], [1, 1]);
  HC.State.updateAttack(s, 0, 2, { targetId: 2 });                // 2:1 terpakai -> geser ke 2:0
  assert.deepStrictEqual([s.decisions[0].attacks[2].targetId, s.decisions[0].attacks[2].territory], [2, 0]);
  const t = newGame(2); for (let i = 0; i < 5; i++) HC.State.addAttack(t, 0);
  assert.strictEqual(HC.Allocation.freeSlot(t.decisions[0], [1], t.cfg, undefined, 1), null);
});
ok('UI: opsi lokasi terpakai dinonaktifkan, tombol tambah mati saat semua petak terpakai', () => {
  const s = newGame(2); HC.State.addAttack(s, 0); HC.State.addAttack(s, 0);
  const h = HC.UI.allocation(s, 0);
  const first = h.split('data-change="atkTerr" data-i="0"')[1].split('</select>')[0];
  assert(/value="1" disabled/.test(first) && !/value="0" disabled/.test(first) && /value="2">/.test(first), 'lokasi B (dipakai serangan 2) mati, A (dipilih) hidup');
  assert(!/data-action="atkAdd" disabled/.test(h));
  for (let i = 0; i < 3; i++) HC.State.addAttack(s, 0);
  assert(/data-action="atkAdd" disabled/.test(HC.UI.allocation(s, 0)), 'tombol tambah nonaktif saat penuh');
});
ok('bot tidak pernah membuat serangan ganda di lokasi sama (semua level, 2-4 pemain)', () => {
  const rngSeed = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let checked = 0;
  [2, 3, 4].forEach((k) => ['easy', 'normal', 'hard'].forEach((lv, li) => {
    for (let g = 0; g < 4; g++) {
      const r = rngSeed(k * 100 + li * 10 + g), s = HC.Setup.start(Array(k).fill('b').map((x, i) => x + i), { mode: ['normal', 'card', 'complex'][g % 3] }, r);
      HC.NPC.attach(s, Array(k).fill(lv), r);
      let guard = 0;
      while (s.phase !== 'over' && guard++ < 300) {
        if (s.phase === 'card') { s.cardPhase.order.forEach((id) => HC.NPC.playCards(s, id, r)); HC.Round.finishCardPhase(s, r); }
        else if (s.phase === 'allocation') {
          s.allocOrder.forEach((id) => { HC.NPC.act(s, id, r); const keys = s.decisions[id].attacks.map((a) => a.targetId + ':' + a.territory); assert.strictEqual(new Set(keys).size, keys.length, 'bot ' + lv + ' serangan ganda: ' + keys); assert(HC.State.check(s, id).valid); checked++; });
          HC.Round.resolve(s, r); HC.NPC.observe(s); s.phase = 'summary'; HC.Round.next(s, r);
        } else { s.phase = 'summary'; HC.Round.next(s, r); }
      }
    }
  }));
  assert(checked > 200, 'cukup banyak keputusan bot diperiksa: ' + checked);
});
ok('UI: card peringatan Last Calculation muncul untuk pemain lain, di bawah Chip semua pemain, tidak untuk pemakai', () => {
  const s = cardRound(newGame(3), [[1, 'surveillance']]);
  const h0 = HC.UI.allocation(s, 0), h1 = HC.UI.allocation(s, 1), h2 = HC.UI.allocation(s, 2);
  [h0, h2].forEach((h) => { assert(/warn-card/.test(h) && /Last Calculation/.test(h.split('warn-card')[1])); assert(h.indexOf('Chip semua pemain') < h.indexOf('warn-card'), 'di bawah fold Chip semua pemain'); assert(!/Pemain 1|p1/.test(h.split('warn-card')[1].split('</div>')[0]), 'pemakai tidak disebut'); });
  assert(!/warn-card/.test(h1), 'pemakai tidak melihat peringatan');
  assert(!/warn-card/.test(HC.UI.allocation(newGame(3), 0)), 'tanpa kartu: tidak ada peringatan');
});

if (failed.length) { console.log(failed.map((f) => 'GAGAL  ' + f).join('\n')); console.log(n + ' lolos, ' + failed.length + ' gagal'); process.exit(1); }
console.log('Semua ' + n + ' kelompok tes lolos');
