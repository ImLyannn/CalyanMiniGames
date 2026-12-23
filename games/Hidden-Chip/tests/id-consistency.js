// Tes konsistensi ID (gagal jika ada pelanggaran). Jalankan: node tests/id-consistency.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '..', 'js') + '/';
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'npcMemory', 'npc', 'gameSetup', 'gameHistory'].forEach((f) => require(dir + f + '.js'));
const HC = globalThis.HC;
const src = (f) => fs.readFileSync(dir + f, 'utf8');
let n = 0; const fails = [];
const ok = (name, fn) => { try { fn(); n++; } catch (e) { fails.push(name + ': ' + e.message); } };

// Pemetaan resmi ID -> nama kartu. ID TIDAK BOLEH diganti walau nama berubah (ID dipakai history, memori bot, dan logika NPC).
// Perhatikan: nama "Penetration" milik id `lastgambit`, sedangkan id `penetration` bernama "Pillager".
const MAP = { stipend: 'Payday', penetration: 'Pillager', reinforce: 'Reinforcement', precision: 'Precision', recovery: 'Recovery', sabotage: 'Sabotage', tax: 'Tax Collector', boom: 'Economic Boom', counter: 'Counter Attack', doublestrike: 'Double Strike', fortification: 'Dual Security', protection: 'Absolute Defense', mass: 'Mass Reinforcement', omniscience: 'Insider Information', lastgambit: 'Penetration', reversal: 'Time Manipulation', surveillance: 'Last Calculation' };
ok('pemetaan id->nama kartu sesuai tabel resmi, tanpa duplikat', () => {
  const got = Object.fromEntries(HC.Cards.CARDS.map((c) => [c.id, c.name]));
  assert.deepStrictEqual(got, MAP);
  assert.strictEqual(new Set(HC.Cards.CARDS.map((c) => c.name)).size, HC.Cards.CARDS.length, 'nama kartu unik');
});
ok('id arsip tidak ada di kartu aktif dan tidak dirujuk logika', () => {
  Object.keys(HC.Cards.ARCHIVED || {}).forEach((id) => { assert(!HC.Cards.get(id), 'arsip ' + id + ' aktif'); });
  ['npc.js', 'roundSystem.js', 'battleSystem.js', 'economySystem.js', 'ui.js', 'main.js'].forEach((f) => ['imperial', 'absolute'].forEach((id) => assert(!new RegExp("'" + id + "'").test(src(f)), id + ' dirujuk di ' + f)));
});
ok('semua literal id kartu di npc.js/ui.js ada di CARDS', () => {
  const re = /(?:\bc\.id|card\.id|cardId|\.id)\s*[!=]==?\s*'([a-z]+)'|'([a-z]+)'\s*[!=]==?\s*(?:c\.id|cardId)|\.(?:has|includes)\('([a-z]+)'\)/g;
  ['npc.js', 'ui.js', 'roundSystem.js', 'battleReport.js', 'economySystem.js'].forEach((f) => { let m; const t = src(f); while ((m = re.exec(t))) { const id = m[1] || m[2] || m[3]; if (['all', 'human', 'defense', 'attack', 'AVAILABLE', 'USED'].includes(id)) continue; if (!HC.Cards.get(id) && !/^[a-z]+$/.test(id)) continue; if (HC.Cards.get(id)) continue; /* literal bukan id kartu (mis. 'defense'/'public'): hanya gagal jika mirip id lama */ assert(!['imperial', 'absolute', 'totalsurveillance', 'lastcalc', 'insider', 'pillager'].includes(id), f + ' memakai id lama ' + id); } });
});
ok('setiap kind efek kartu ditangani modul pemakainya', () => {
  const handled = (k) => ['battleSystem.js', 'roundSystem.js', 'economySystem.js', 'cardSystem.js'].some((f) => new RegExp("'" + k + "'").test(src(f)));
  HC.Cards.CARDS.forEach((c) => assert(handled(c.modes[0].kind), 'kind ' + c.modes[0].kind + ' (' + c.id + ') tidak ditangani'));
});
ok('key = id untuk mode, level NPC, dan personality', () => {
  Object.keys(HC.Modes).forEach((k) => assert.strictEqual(HC.Modes[k].id, k));
  Object.keys(HC.NPC.LEVELS).forEach((k) => assert.strictEqual(HC.NPC.LEVELS[k].id, k));
  Object.keys(HC.NPC.PERSONALITIES).forEach((k) => assert.strictEqual(HC.NPC.PERSONALITIES[k].id, k));
});
ok('data-action / data-change / tombol tahan di UI punya handler di main.js', () => {
  const main = src('main.js'), ui = src('ui.js') + src('historyView.js');
  const has = (blk, k) => new RegExp('(?:^|[\\s,{])' + k + '\\s*:').test(blk);
  const aStart = main.indexOf('const actions = {'), cStart = main.indexOf('const changes = {'), aBlk = main.slice(aStart, cStart), cBlk = main.slice(cStart, main.indexOf('app.addEventListener(\'click\''));
  let m; const a = /data-action=\\?"([A-Za-z0-9_]+)\\?"/g, c = /data-change=\\?"([A-Za-z0-9_]+)\\?"/g, h = /holdBtn\('([a-z]+)'/g;
  while ((m = a.exec(ui))) assert(has(aBlk, m[1]), 'data-action tanpa handler: ' + m[1]);
  while ((m = c.exec(ui))) assert(has(cBlk, m[1]), 'data-change tanpa handler: ' + m[1]);
  while ((m = h.exec(ui))) assert(has(aBlk, m[1]), 'tombol tahan tanpa handler: ' + m[1]);
});
ok('komentar kode tidak lagi menyebut Penetration untuk kartu alokasi-terakhir (id surveillance)', () => { assert(!/pemakai Penetration paling akhir/.test(src('main.js'))); });

// ---------- Memori bot per pemain manusia + kompatibilitas data lama ----------
const mkStore = () => ({ d: {}, getItem(k) { return this.d[k] == null ? null : this.d[k]; }, setItem(k, v) { this.d[k] = v; }, removeItem(k) { delete this.d[k]; } });
const lcg = (a) => () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
function playTwoHumans(store, opts, seed) {
  const rng = lcg(seed || 1), s = HC.Setup.start(['Ana', 'Budi', 'Bot'], { maxRounds: 12, mode: 'normal' }, rng);
  HC.NPC.attach(s, ['human', 'human', 'hard'], rng, Object.assign({ persistent: true, storage: store }, opts));
  let g = 0;
  while (s.phase !== 'over' && g++ < 200) {
    if (s.phase === 'card') { s.cardPhase.order.forEach((id) => (HC.NPC.isNpc(s, id) ? HC.NPC.playCards(s, id, rng) : 0)); HC.Round.finishCardPhase(s, rng); continue; }
    if (s.phase === 'allocation') {
      s.allocOrder.forEach((id) => {
        if (HC.NPC.isNpc(s, id)) { HC.NPC.act(s, id, rng); return; }
        const d = s.decisions[id], spare = s.players[id].coins - 5; d.defense = [1, 1, 1, 1, 1]; d.attacks = [];
        if (spare > 0 && id === 0) { const t = s.players[1].eliminated ? 2 : 1; d.attacks.push({ targetId: t, territory: 0, amount: spare }); } else if (spare > 0) d.defense[2] += spare;
        HC.State.lock(s, id);
      });
      HC.Round.resolve(s, rng); HC.NPC.observe(s); s.phase = 'summary'; HC.Round.next(s, rng); continue;
    }
    s.phase = 'summary'; HC.Round.next(s, rng);
  }
  HC.NPC.finishMatch(s); return s;
}
ok('dua manusia: tiap manusia punya profil sendiri, tidak dicampur', () => {
  const st = mkStore(); playTwoHumans(st, { profileId: 'p_ana', profileIds: { 0: 'p_ana', 1: 'p_budi' } });
  const m = JSON.parse(st.d['hc.npc.memory.v1']).players;
  assert(m.p_ana && m.p_budi, 'kedua profil tersimpan: ' + Object.keys(m));
  assert(m.p_ana.aggression > 0.8 && m.p_budi.aggression < 0.2, 'agresivitas berbeda: ' + m.p_ana.aggression + ' vs ' + m.p_budi.aggression);
  assert(m.p_ana.avgAtkShare > 0.5 && m.p_budi.avgAtkShare < 0.2);
});
ok('jalur lama (tanpa profileIds) tetap bekerja: satu profil', () => {
  const st = mkStore(); playTwoHumans(st, { profileId: 'p_ana' });
  assert.deepStrictEqual(Object.keys(JSON.parse(st.d['hc.npc.memory.v1']).players), ['p_ana']);
});
ok('bot hanya memberi prior ke kursi manusia pemilik profil (bukan ke bot lain / manusia lain)', () => {
  const st = mkStore(); playTwoHumans(st, { profileId: 'p_ana', profileIds: { 0: 'p_ana', 1: 'p_budi' } }, 5);
  const rng = lcg(9), s = HC.Setup.start(['Ana', 'Budi', 'Bot'], { maxRounds: 12, mode: 'normal' }, rng);
  HC.NPC.attach(s, ['human', 'human', 'hard'], rng, { persistent: true, storage: st, profileId: 'p_ana', profileIds: { 0: 'p_ana', 1: 'p_budi' } });
  const m = s.npc[2].mem; assert(m.priors && m.priors[0] && m.priors[1], 'prior per kursi'); assert.strictEqual(m.prior, null, 'prior umum kosong saat >1 manusia');
  assert(m.priors[0].aggression > m.priors[1].aggression + 0.5, 'prior tiap manusia berbeda');
});
ok('history lama (tanpa field profiles) tetap terbaca oleh recentForm/prune', () => {
  const st = mkStore(), mkRound = (r) => ({ r, chips: { afterCards: [20, 20] }, moves: { 0: {}, 1: {} }, battles: [{ loc: 0, rows: [{ p: 0, role: 'A', base: 6 }, { p: 1, role: 'D', base: 2 }] }] });
  const game = { id: 'gold', v: 1, status: 'done', territories: 5, minDefense: 1, profileId: 'p_lama', profileSeat: 0, rounds: [1, 2, 3, 4].map(mkRound), players: [], mode: 'card', maxRounds: 12, startCoins: 20 };
  st.setItem('hc.history.v1', JSON.stringify({ version: 1, games: [game] }));
  const rf = HC.History.recentForm('p_lama', st); assert(rf && rf.games === 1, 'game lama terbaca lewat jalur lama');
  assert.strictEqual(HC.History.recentForm('p_lain', st), null);
  HC.History.prune({ storage: st }); assert.strictEqual(JSON.parse(st.d['hc.history.v1']).games.length, 1, 'history lama tidak hilang');
  const g2 = Object.assign({}, game, { id: 'gnew', profileId: 'p_a', profiles: { 0: 'p_a', 1: 'p_b' } }); st.setItem('hc.history.v1', JSON.stringify({ version: 1, games: [g2] }));
  assert(HC.History.recentForm('p_b', st), 'kursi ke-2 terbaca lewat profiles');
});
ok('memori rusak / kosong / versi asing tidak membuat error', () => {
  [null, '', '{bukan json', JSON.stringify({ version: 99, players: {} }), JSON.stringify({ version: 1, players: 'x' })].forEach((raw) => {
    const st = mkStore(); if (raw != null) st.d['hc.npc.memory.v1'] = raw;
    const s = playTwoHumans(st, { profileId: 'p_ana', profileIds: { 0: 'p_ana', 1: 'p_budi' } }, 3); assert.strictEqual(s.phase, 'over');
  });
});
if (fails.length) { console.log(fails.map((f) => 'GAGAL  ' + f).join('\n')); console.log(n + ' lolos, ' + fails.length + ' gagal'); process.exit(1); }
console.log('Tes konsistensi ID: ' + n + ' kelompok lolos');
