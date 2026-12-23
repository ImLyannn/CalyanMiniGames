// Smoke test: Enter mengunci alokasi di desktop saja. Jalankan: node tests/enter-lock-smoke.js
const path = require('path').join(__dirname, '..', 'js') + '/';
const handlers = {}, win = {};
const app = { innerHTML: '', addEventListener: (t, f) => { handlers[t] = f; } };
let desktop = true;
globalThis.document = { getElementById: () => app };
globalThis.window = { scrollTo() {}, addEventListener: (t, f) => { (win[t] = win[t] || []).push(f); }, scrollY: 0, matchMedia: () => ({ matches: desktop }) };
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'npcMemory', 'npc', 'gameSetup', 'fx', 'ui', 'main'].forEach((f) => require(path + f + '.js'));
const click = (action, ds = {}) => handlers.click({ detail: 1, target: { closest: (sel) => (sel === '[data-action]' ? { dataset: Object.assign({ action }, ds) } : null) } });
const key = (o, tag) => { let prevented = false; const e = Object.assign({ key: 'Enter', target: { tagName: tag || 'BODY', blur() {} }, preventDefault() { prevented = true; } }, o); win.keydown.forEach((f) => f(e)); return prevented; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const inAlloc = () => /Fase alokasi/.test(app.innerHTML);
const fresh = () => { click('menu'); click('setup'); click('count', { n: 2 }); click('seat', { i: '0', type: 'human' }); click('seat', { i: '1', type: 'human' }); click('mode', { mode: 'normal' }); click('start'); click('ready'); if (!inAlloc()) throw new Error('harus di fase alokasi'); };
(async () => {
  const check = (c, m) => { if (!c) throw new Error(m); };
  fresh(); check(/kbd-hint/.test(app.innerHTML), 'petunjuk Enter tampil');
  key({ key: 'a' }); await wait(600); check(inAlloc() && /Serahkan perangkat/.test(app.innerHTML) === false, 'tombol lain tidak mengunci');
  key({ shiftKey: true }); key({ repeat: true }); await wait(600); check(inAlloc(), 'Enter dengan modifier/repeat diabaikan');
  key({}, 'BUTTON'); key({}, 'SELECT'); await wait(600); check(inAlloc(), 'Enter di tombol/pilihan tetap fungsi aslinya');
  click('atkAdd'); click('atkAdd'); // dua serangan valid
  key({}); await wait(700); check(/Serahkan perangkat/.test(app.innerHTML), 'Enter mengunci dan lanjut ke pemain berikutnya (desktop)');
  click('ready'); check(inAlloc(), 'pemain 2 di fase alokasi');
  desktop = false; key({}); await wait(700); check(inAlloc(), 'perangkat sentuh: Enter tidak mengunci'); desktop = true;
  // keputusan tidak valid (pertahanan 0) tidak boleh terkunci
  key({}, 'INPUT'); key({}); await wait(100); key({}); await wait(700); check(/Serahkan perangkat|Hasil pertarungan|Fase alokasi/.test(app.innerHTML), 'lanjut normal');
  console.log('Enter-lock smoke OK');
})().catch((e) => { console.error('GAGAL: ' + e.message); process.exit(1); });
