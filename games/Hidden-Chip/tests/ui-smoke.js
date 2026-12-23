// Smoke test alur UI (main.js) dengan DOM tiruan: pilih kartu, pilih efek, target, konfirmasi. Jalankan: node tests/ui-smoke.js
const path=require('path').join(__dirname,'..','js')+'/';
let handlers={};
const app={ innerHTML:'', addEventListener:(t,f)=>{handlers[t]=f;} };
let lastScroll=null;
globalThis.document={ getElementById:()=>app };
globalThis.window={ scrollTo(x,y){ lastScroll=y; }, addEventListener(){}, scrollY:0 };
['config','allocationSystem','economySystem','battleSystem','cardSystem','questSystem','gameState','battleReport','roundSystem','npcMemory','npc','gameSetup','fx','ui','main'].forEach(f=>require(path+f+'.js'));
const HC=globalThis.HC;
const click=(action,ds={})=>handlers.click({detail:1,target:{closest:(sel)=>sel==='[data-hold]'?null:(sel==='[data-action]'?{dataset:Object.assign({action},ds)}:null)}});
const change=(k,el)=>handlers.change({target:{closest:(sel)=>sel==='[data-change]'?{dataset:Object.assign({change:k},el.ds||{}),value:String(el.value)}:null}});
let stats={cardsUsed:0,modes:{},err:0};
function disabledConfirm(){ return /data-action="useCard" disabled/.test(app.innerHTML); }
// Verifikasi klik tombol di Game Setup tidak auto-scroll ke atas
click('menu'); click('setup');
globalThis.window.scrollY=240; click('mode',{mode:'complex'});
if(lastScroll!==240) throw new Error('klik tombol di Game Setup tidak boleh auto-scroll ke atas, dapat '+lastScroll);
globalThis.window.scrollY=0;
for(let g=0;g<40;g++){
  const k=2+(g%3);
  const mode=['normal','card','complex'][g%3];
  click('menu');click('setup');click('count',{n:k});for(let i=0;i<k;i++)click('seat',{i:String(i),type:'human'});click('mode',{mode});click('start');
  let guard=0;
  while(!/Game selesai/.test(app.innerHTML)&&guard++<400){
    const h=app.innerHTML;
    if(mode==='normal'&&/Card Phase/.test(h)) throw new Error('Normal Mode tidak boleh punya Card Phase');
    if(mode!=='complex'&&/Side Quest/.test(h)) throw new Error('Side Quest hanya di Complex Mode');
    if(mode==='complex'&&/Tahan untuk kunci/.test(h)){
      click('openHelp');
      if(!/Crown Hunter/.test(app.innerHTML)||!/Fungsi Keseluruhan Kartu/.test(app.innerHTML)) throw new Error('Tombol ? di Complex Mode harus menampilkan Side Quest & fungsi kartu');
      click('closeHelp');
    }
    if(/Serahkan perangkat/.test(h)) click('ready');
    else if(/Card Phase/.test(h)&&/Pilih satu kartu/.test(h)){
      // cari kartu AVAILABLE
      const ids=[...h.matchAll(/data-action="pickCard" data-id="(\w+)"/g)].map(m=>m[1]);
      if(ids.length&&Math.random()<0.8){
        const id=ids[Math.floor(Math.random()*ids.length)], card=HC.Cards.get(id);
        click('pickCard',{id}); if(/Pilih efek kartu|pickMode/.test(app.innerHTML)) throw new Error('tidak boleh ada pilihan efek: '+id);
        stats.modes[id]=1;
        // paksa pilihan sama pada dua target untuk menguji perbaikan otomatis
        if(/data-k="loc2"/.test(app.innerHTML)){ change('cp',{ds:{k:'loc'},value:0}); change('cp',{ds:{k:'loc2'},value:0}); if(disabledConfirm()) throw new Error('duplikat harus diperbaiki otomatis: '+id); }
        if(disabledConfirm()){ const why=(app.innerHTML.match(/bad-t">([^<]*)/)||[])[1]; if(!/chip yang hilang/.test(why)) throw new Error('confirm nonaktif tanpa alasan sah: '+id+' '+why); click('cancelPick'); continue; }
        click('useCard'); stats.cardsUsed++;
        if(/Informasi kartu/.test(app.innerHTML)) click('cardNext');
      } else click('skipCard');
    }
    else if(/Fase alokasi/.test(h)) click('lock');
    else if(/Hasil pertarungan/.test(h)) click('summary');
    else if(/Perubahan chip/.test(h)) click('next');
    else if(/Informasi kartu/.test(h)) click('cardNext');
    else throw new Error('layar tak dikenal: '+h.slice(0,200));
  }
  if(!/Game selesai/.test(app.innerHTML)) throw new Error('game tidak selesai');
}
console.log('UI smoke OK; kartu dipakai lewat UI:',stats.cardsUsed,'| jenis kartu teruji:',Object.keys(stats.modes).length);
