// Smoke test alur UI satu manusia lawan NPC (DOM tiruan). Jalankan: node tests/npc-ui-smoke.js
const path = require('path').join(__dirname, '..', 'js') + '/';
let handlers = {};
const app = { innerHTML: '', addEventListener: (t, f) => { handlers[t] = f; } };
globalThis.document = { getElementById: () => app };
globalThis.window = { scrollTo() {}, addEventListener() {}, scrollY: 0 };
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'npcMemory', 'npc', 'gameSetup', 'fx', 'ui', 'main'].forEach((f) => require(path + f + '.js'));
const HC = globalThis.HC, assert = require('assert');
const click = (action, ds = {}) => handlers.click({ detail: 1, target: { closest: (sel) => (sel === '[data-hold]' ? null : sel === '[data-action]' ? { dataset: Object.assign({ action }, ds) } : null) } });
const html = () => app.innerHTML;
const stats = { games: 0, solo: 0, noHandoffLeak: 0, auto: 0 };

// 1. Setup: tidak boleh mulai tanpa pemain manusia
click('menu'); click('setup'); click('count', { n: 2 });
click('seat', { i: '0', type: 'normal' }); click('seat', { i: '1', type: 'hard' }); click('start');
assert(/Minimal satu kursi/.test(html()), 'harus menolak game tanpa manusia');
assert(/Game Setup/.test(html()), 'tetap di layar setup');

// 2. Setup default: kursi 1 manusia, sisanya bot bernama acak dari daftar + label (bot) tanpa pengulangan
click('menu'); click('setup');
assert(!/\(NPC\)/.test(html()), 'label (NPC) tidak boleh muncul lagi di Game Setup');
const mBot = html().match(/<b>([A-Za-z]+) \(bot\)<\/b>/);
assert(mBot && HC.NPC.NAMES.includes(mBot[1]), 'kursi 2 default bot memakai nama dari daftar dengan label (bot)');
assert(/data-type="easy"/.test(html()) && /data-type="hard"/.test(html()), 'tiga tingkat NPC tersedia');

// 3. Main penuh vs NPC di semua mode, jumlah pemain, dan tingkat
const levels = ['easy', 'normal', 'hard'], modes = ['normal', 'card', 'complex'];
for (let g = 0; g < 45; g++) {
  const k = 2 + (g % 3), mode = modes[g % 3], lv = levels[Math.floor(g / 3) % 3];
  click('menu'); click('setup'); click('count', { n: k });
  click('seat', { i: '0', type: 'human' }); for (let i = 1; i < k; i++) click('seat', { i: String(i), type: lv });
  click('mode', { mode }); click('start');
  const s = HC.UI && null; let guard = 0, first = true;
  while (!/Game selesai/.test(html()) && guard++ < 600) {
    const h = html();
    if (/Serahkan perangkat/.test(h)) throw new Error('satu manusia lawan NPC tidak boleh melihat layar serah-terima perangkat');
    if (/Giliranmu/.test(h)) { stats.solo++; click('ready'); }
    else if (/Card Phase/.test(h) && /Pilih satu kartu/.test(h)) {
      const ids = [...h.matchAll(/data-action="pickCard" data-id="(\w+)"/g)].map((m) => m[1]);
      if (ids.length && Math.random() < 0.7) {
        click('pickCard', { id: ids[Math.floor(Math.random() * ids.length)] });
        if (/data-action="useCard" disabled/.test(html())) { click('cancelPick'); click('skipCard'); continue; }
        click('useCard'); if (/Informasi kartu/.test(html())) click('cardNext');
      } else click('skipCard');
    }
    else if (/Fase alokasi/.test(h)) {
      // manusia main agresif-ringan: biarkan alokasi bawaan (minimal) lalu kunci; kadang tambah satu serangan
      if (Math.random() < 0.5 && /data-action="atkAdd"/.test(h)) click('atkAdd');
      click('lock');
    }
    else if (/Hasil pertarungan/.test(h)) click('summary');
    else if (/Perubahan chip/.test(h)) click('next');
    else if (/Informasi kartu/.test(h)) click('cardNext');
    else throw new Error('layar tak dikenal: ' + h.slice(0, 200));
  }
  assert(/Game selesai/.test(html()), 'game harus selesai (mode ' + mode + ', ' + k + ' pemain, ' + lv + ')');
  if (/Sisa game dimainkan otomatis/.test(html())) stats.auto++;
  stats.games++;
}
console.log('NPC UI smoke OK; game selesai:', stats.games, '| giliran solo:', stats.solo, '| game diselesaikan otomatis (manusia tereliminasi):', stats.auto);
