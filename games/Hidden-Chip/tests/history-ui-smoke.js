// Smoke test alur UI History (DOM tiruan): menu -> main game -> History (daftar, detail, unduh, bersihkan, hapus). Jalankan: node tests/history-ui-smoke.js
const path = require('path').join(__dirname, '..', 'js') + '/';
let handlers = {}, downloads = [];
const app = { innerHTML: '', addEventListener: (t, f) => { handlers[t] = f; } };
globalThis.document = { getElementById: () => app, createElement: () => ({ click() { downloads.push(this.download); }, remove() {} }), body: { appendChild() {}, classList: { add() {}, remove() {} } } };
globalThis.window = { scrollTo() {}, addEventListener() {}, scrollY: 0 };
['config', 'allocationSystem', 'economySystem', 'battleSystem', 'cardSystem', 'questSystem', 'gameState', 'battleReport', 'roundSystem', 'gameHistory', 'npcMemory', 'npc', 'gameSetup', 'fx', 'ui', 'historyView', 'main'].forEach((f) => require(path + f + '.js'));
const HC = globalThis.HC, assert = require('assert');
const click = (action, ds = {}) => handlers.click({ detail: 1, target: { closest: (sel) => (sel === '[data-hold]' ? null : sel === '[data-action]' ? { dataset: Object.assign({ action }, ds) } : null) } });
const html = () => app.innerHTML;

function playOne(k, lv, mode) {
  click('menu'); click('setup'); click('count', { n: k });
  click('seat', { i: '0', type: 'human' }); for (let i = 1; i < k; i++) click('seat', { i: String(i), type: lv });
  click('mode', { mode }); click('start');
  let guard = 0;
  while (!/Game selesai/.test(html()) && guard++ < 600) {
    const h = html();
    if (/Giliranmu/.test(h)) click('ready');
    else if (/Card Phase/.test(h) && /Pilih satu kartu/.test(h)) {
      const ids = [...h.matchAll(/data-action="pickCard" data-id="(\w+)"/g)].map((m) => m[1]);
      if (ids.length && Math.random() < 0.7) { click('pickCard', { id: ids[0] }); if (/data-action="useCard" disabled/.test(html())) { click('cancelPick'); click('skipCard'); continue; } click('useCard'); if (/Informasi kartu/.test(html())) click('cardNext'); } else click('skipCard');
    }
    else if (/Fase alokasi/.test(h)) { if (Math.random() < 0.6 && /data-action="atkAdd"/.test(h)) click('atkAdd'); click('lock'); }
    else if (/Hasil pertarungan/.test(h)) click('summary');
    else if (/Perubahan chip/.test(h)) click('next');
    else if (/Informasi kartu/.test(h)) click('cardNext');
    else throw new Error('layar tak dikenal: ' + h.slice(0, 200));
  }
  assert(/Game selesai/.test(html()), 'game harus selesai');
}

// 1. Menu punya tombol History; riwayat kosong ditampilkan dengan benar
click('menu'); assert(/data-action="history">History</.test(html()), 'tombol History di menu');
HC.History.clear();
click('history'); assert(/Belum ada game yang tercatat/.test(html()), 'daftar kosong');
assert(/data-action="histExport" data-id="all" disabled/.test(html()), 'unduh nonaktif saat kosong');

// 2. Main 7 game (semua tingkat/mode) -> hanya 5 terakhir yang tampil
const levels = ['easy', 'normal', 'hard'], modes = ['normal', 'card', 'complex'];
const played = [];
for (let g = 0; g < 7; g++) { playOne(2 + (g % 3), levels[g % 3], modes[(g + 1) % 3]); played.push(HC.History.list()[0].id); }
click('menu'); click('history');
const cards = (html().match(/class="card hgame"/g) || []).length;
assert.strictEqual(cards, 5, 'maksimal 5 history');
assert(/Game #1 <span class="tag">terbaru<\/span>/.test(html()) && /Game #5/.test(html()) && !/Game #6/.test(html()));
assert.deepStrictEqual(HC.History.list().map((g) => g.id), played.slice(2).reverse(), 'lima terbaru, terbaru dulu');
assert(/Pemenang:/.test(html()) && /Selesai/.test(html()));

// 3. Detail: semua langkah, kartu, pertarungan, analisis
const newest = HC.History.list()[0];
click('histOpen', { id: newest.id });
let h = html();
assert(/Analisis kinerja/.test(h) && /Semua ronde/.test(h) && /Langkah semua pemain/.test(h) && /Pertarungan/.test(h), 'bagian detail ada');
assert((h.match(/<details class="fold hr">/g) || []).length === newest.rounds.length, 'satu lipatan per ronde');
assert(/manusia/.test(h) && /bot /.test(h), 'jenis pemain tampil');
// alokasi pertahanan setiap pemain di setiap ronde tampil persis seperti yang tercatat
newest.rounds.forEach((rd) => Object.keys(rd.moves).forEach((id) => {
  const L = (t) => String.fromCharCode(65 + t), want = rd.moves[id].def.map((v, t) => '<span class="dv" title="Lokasi ' + L(t) + '"><i>' + L(t) + '</i><b>' + v + '</b></span>').join('');
  assert(h.includes(want), 'ronde ' + rd.r + ' pemain ' + id + ': alokasi pertahanan tampil');
}));
// semua game di daftar bisa dibuka tanpa error, termasuk yang melibatkan kartu dan bot Sulit
HC.History.list().forEach((g) => { click('histOpen', { id: g.id }); assert(/Analisis kinerja/.test(html())); if (g.players.some((p) => p.type === 'hard')) assert(/Pembelajaran bot/.test(html()), 'kartu pembelajaran untuk bot Sulit'); });
// teks dari data game tidak boleh lolos tanpa di-escape
const evil = HC.History.list()[0]; evil.players[0].name = '<img src=x onerror=alert(1)>';
const data = HC.History.load(); data.games[0] = evil; HC.History.save(data);
click('histOpen', { id: evil.id }); assert(!/<img src=x/.test(html()) && /&lt;img src=x/.test(html()), 'nama pemain di-escape');

// 4. Unduh, bersihkan, hapus (dua langkah)
click('history'); click('histExport', { id: 'all' }); assert(/Berkas JSON diunduh/.test(html()) && downloads.length === 1 && /semua/.test(downloads[0]), 'unduh semua');
click('histOpen', { id: evil.id }); click('histExport', { id: evil.id }); assert(downloads.length === 2 && downloads[1].includes(evil.id));
click('history'); click('histPrune'); assert(/Pembersihan selesai: 5 history dipertahankan/.test(html()), 'bersihkan data usang');
click('histClear'); assert(/Hapus seluruh history/.test(html()) && HC.History.list().length === 5, 'minta konfirmasi, belum menghapus');
click('histClearNo'); assert(HC.History.list().length === 5 && !/Hapus seluruh history/.test(html()));
click('histClear'); click('histClearYes'); assert(HC.History.list().length === 0 && /Semua history dihapus/.test(html()));

// 5. Detail dengan id yang sudah tidak ada: pesan jelas, tidak error
click('histOpen', { id: 'tidak-ada' }); assert(/tidak ditemukan/.test(html()));
console.log('History UI smoke OK; game dimainkan: ' + played.length + '; tersimpan maks 5.');
