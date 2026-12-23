// Audit konsistensi ID (read-only). Jalankan: node tests/id-audit.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'js') + '/';
['config','allocationSystem','economySystem','battleSystem','cardSystem','questSystem','gameState','battleReport','roundSystem','npcMemory','npc','gameSetup','gameHistory'].forEach((f) => { try { require(dir + f + '.js'); } catch (e) { console.log('load gagal', f, e.message); } });
const HC = globalThis.HC;
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
const src = Object.fromEntries(files.map((f) => [f, fs.readFileSync(dir + f, 'utf8')]));
const out = [];
const log = (...a) => out.push(a.join(' '));
const cardIds = HC.Cards.CARDS.map((c) => c.id);
log('KARTU (id -> nama):'); HC.Cards.CARDS.forEach((c) => log('  ' + c.id.padEnd(14) + c.name.padEnd(22) + 'T' + c.tier + ' kind=' + c.modes[0].kind));
// 1) duplikat id / nama
const dupId = cardIds.filter((x, i) => cardIds.indexOf(x) !== i); const names = HC.Cards.CARDS.map((c) => c.name); const dupName = names.filter((x, i) => names.indexOf(x) !== i);
log('duplikat id kartu:', JSON.stringify(dupId), '| duplikat nama:', JSON.stringify(dupName));
// nama kartu yang sama dengan id kartu LAIN (sumber kebingungan)
HC.Cards.CARDS.forEach((c) => HC.Cards.CARDS.forEach((d) => { if (c !== d && c.name.toLowerCase().replace(/\s/g, '') === d.id) log('  NAMA=ID LAIN:', c.id, 'bernama', c.name, 'sama dengan id kartu', d.id, '(' + d.name + ')'); }));
// 2) literal string yang dibandingkan dengan cardId / c.id / .id === / rc.cardId / has(
const re = /(?:cardId|\bc\.id|\.id|card\.id|cid|cardIdOf)\s*[!=]==?\s*'([a-zA-Z0-9_]+)'|'([a-zA-Z0-9_]+)'\s*[!=]==?\s*(?:c\.id|cardId|[a-z]+\.cardId)|(?:has|includes|indexOf)\('([a-z]+)'\)/g;
const cardRefs = {};
files.forEach((f) => { let m; while ((m = re.exec(src[f]))) { const id = m[1] || m[2] || m[3]; (cardRefs[id] = cardRefs[id] || new Set()).add(f); } });
log('\nLITERAL yang dibandingkan dengan id kartu, dan apakah id kartu valid:');
Object.keys(cardRefs).sort().forEach((id) => log('  ' + id.padEnd(16) + (cardIds.includes(id) ? 'OK ' : '?? TIDAK ADA DI CARDS ') + [...cardRefs[id]].join(',')));
// 3) kind efek yang didefinisikan vs yang ditangani
const kinds = [...new Set(HC.Cards.CARDS.map((c) => c.modes[0].kind))];
log('\nKIND efek kartu dan file yang merujuknya:');
kinds.forEach((k) => log('  ' + k.padEnd(14) + files.filter((f) => new RegExp("'" + k + "'").test(src[f])).join(',')));
// 4) kartu yang tidak dirujuk di luar definisi (selain lewat kind)
log('\nKartu yang idnya tidak muncul literal di luar cardSystem.js:');
cardIds.forEach((id) => { const f = files.filter((x) => x !== 'cardSystem.js' && new RegExp("'" + id + "'").test(src[x])); log('  ' + id.padEnd(14) + (f.length ? f.join(',') : '(tidak ada)')); });
// 5) data-action / data-change vs handler main.js
const uiFiles = ['ui.js', 'historyView.js'];
const used = new Set(), usedC = new Set();
uiFiles.forEach((f) => { let m; const a = /data-action=\\?"([A-Za-z0-9_]+)\\?"/g, c = /data-change=\\?"([A-Za-z0-9_]+)\\?"/g; while ((m = a.exec(src[f]))) used.add(m[1]); while ((m = c.exec(src[f]))) usedC.add(m[1]); });
const main = src['main.js'];
const block = (name) => { const i = main.indexOf('const ' + name + ' = {'); let d = 0, j = main.indexOf('{', i), k = j; for (; k < main.length; k++) { if (main[k] === '{') d++; else if (main[k] === '}') { d--; if (!d) break; } } return main.slice(j, k); };
const keysOf = (b) => { const s = new Set(); let m; const r = /^\s{4}([A-Za-z0-9_]+)\s*:/gm; while ((m = r.exec(b))) s.add(m[1]); const r2 = /[,{]\s*([A-Za-z0-9_]+)\s*:\s*\(/g; while ((m = r2.exec(b))) s.add(m[1]); return s; };
const hAct = keysOf(block('actions')), hChg = keysOf(block('changes'));
log('\nUI data-action tanpa handler :', JSON.stringify([...used].filter((x) => !hAct.has(x))));
log('handler actions tanpa UI     :', JSON.stringify([...hAct].filter((x) => !used.has(x) && !['sfx'].includes(x))));
log('UI data-change tanpa handler :', JSON.stringify([...usedC].filter((x) => !hChg.has(x))));
log('handler changes tanpa UI     :', JSON.stringify([...hChg].filter((x) => !usedC.has(x))));
// data-action di main.js (hc / hold)
const dataHc = new Set(); uiFiles.forEach((f) => { let m; const r = /data-hc=\\?"([a-z]+)\\?"/g; while ((m = r.exec(src[f]))) dataHc.add(m[1]); }); const holdBtn = /holdBtn\('([a-z]+)'/g; let mm; uiFiles.forEach((f) => { while ((mm = holdBtn.exec(src[f]))) dataHc.add(mm[1]); });
log('aksi tombol tahan (holdBtn) tanpa handler actions:', JSON.stringify([...dataHc].filter((x) => !hAct.has(x))));
// 6) mode, level, persona
log('\nMODE config:', Object.keys(HC.Modes).join(','), '| default:', HC.Config.mode);
log('LEVEL NPC:', JSON.stringify(HC.NPC.LEVELS), '| PERSONALITIES:', JSON.stringify(Object.keys(HC.NPC.PERSONALITIES || {})));
// 7) kata kunci ID/nama lama di seluruh proyek
const old = ['totalsurveillance', 'Total Surveillance', 'Omniscience', 'omniscience', 'imperial', 'absolute', 'Imperial', 'Last Gambit', 'lastgambit', 'Pillager', 'Penetration', 'koin', 'Koin', 'Hidden Coin'];
log('\nKemunculan istilah lama/ambigu per file (js/):');
old.forEach((w) => { const hit = files.map((f) => [f, (src[f].match(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length]).filter((x) => x[1]); log('  ' + w.padEnd(20) + hit.map((x) => x.join(':')).join(' ')); });
console.log(out.join('\n'));
