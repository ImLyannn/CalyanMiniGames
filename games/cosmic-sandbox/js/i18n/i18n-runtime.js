'use strict';
/*
 * Language switch (Bahasa Indonesia / English): key-based translator, DOM translation, number formatting.
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function I18N_INIT(sim){
const D=I18N_DATA,EX=new Map(Object.entries(D.exact)),NAMES=D.names,ATTRS=[`title`,`aria-label`,`placeholder`];
const nameRx=new RegExp(`\\b(${Object.keys(NAMES).sort((a,b)=>b.length-a.length).join(`|`)})\\b`,`g`);
const nameTr=v=>NAMES[v]??v,fill=(t,a)=>t.replace(/\$([nu]?)(\d)/g,(_,k,i)=>{const v=a[+i]??``;return k===`n`?nameTr(v):k===`u`?(EX.get(v)??nameTr(v)):v});
const full=[],part=[];for(const[r,t]of D.patterns){if(r.startsWith(`^`)&&r.endsWith(`$`))full.push([new RegExp(r),t]);else part.push([new RegExp(r,`g`),t])}
for(const t of[`Earth temperature vs time`,`Earth–Sun distance`,`Earth orbital velocity`,`System energy: drift from the starting value`,`Stability index (100 = stable)`,`Collision risk (heuristic)`])if(EX.has(t))part.unshift([new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g,`\\$&`)}(?=\\. )`,`g`),EX.get(t)]);
const NUM=/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+/g,num=x=>x.replace(NUM,v=>v.replace(/[.,]/g,c=>c===`,`?`.`:`,`));
let lang=`en`;const cache=new Map();
function tr(src){if(typeof src!==`string`||!src)return src;if(lang!==`id`)return src;let c=cache.get(src);if(c!==undefined)return c;
 const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(src),key=m[2].replace(/\s+/g,` `);let out=key;
 if(key){const h=EX.get(key);if(h!==undefined)out=h;else{let ch=!1;for(const[rx,t]of full)if(rx.test(key)){out=key.replace(rx,(...a)=>fill(t,a));ch=!0;break}if(!ch)out=key;
  for(const[rx,t]of part){rx.lastIndex=0;if(rx.test(out)){rx.lastIndex=0;out=out.replace(rx,(...a)=>fill(t,a));ch=!0}}if(ch)out=out.replace(nameRx,x=>NAMES[x])}out=num(out)}
 c=m[1]+out+m[3];if(cache.size>6000)cache.clear();cache.set(src,c);return c}
// ---- key based translator (dictionary is separate from the physics code)
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,`_`).replace(/^_|_$/g,``).slice(0,48),KEYS=new Map(),ALIAS={'controls.gravity':`Gravity strength`,'controls.timeScale':`Time scale`,'panel.simulation':`Simulation`,'panel.visualization':`Visualization`,'panel.objects':`Objects`,'panel.presets':`Presets`,'panel.collisions':`Collisions`,'panel.grid':`Grid & measure`,'panel.interact':`Interact & create`,'button.play':`Play`,'button.pause':`Pause`,'button.step':`Step`,'button.reset':`Reset`,'status.running':`Running`,'status.paused':`Paused`,'nav.graphs':`Graphs`,'nav.debug':`Debug`,'nav.help':`How it works`};
for(const en of EX.keys()){let k=`ui.${slug(en)}`;if(KEYS.has(k))k+=`_${KEYS.size}`;KEYS.set(k,en)}for(const[k,en]of Object.entries(ALIAS))KEYS.set(k,en);
function t(key,params){const en=KEYS.get(key);let v=en===undefined?key:(lang===`id`?(EX.get(en)??en):en);if(en!==undefined&&lang===`id`)v=num(v);if(params)v=v.replace(/\{(\w+)\}/g,(_,n)=>params[n]??`{${n}}`);return v}
// ---- DOM translation (text nodes + title/aria-label/placeholder); original text is stored so switching back restores it exactly
const W=new WeakMap(),AT=new WeakMap();let busy=!1;
const skip=n=>{const p=n.parentElement;return!p||!!p.closest(`script,style,textarea,[data-no-i18n]`)};
function procText(n){if(skip(n))return;const cur=n.nodeValue,r=W.get(n);
 if(lang!==`id`){if(r&&cur===r.out&&r.src!==r.out)n.nodeValue=r.src;W.delete(n);return}
 if(r&&cur===r.out)return;const out=tr(cur);W.set(n,{src:cur,out});if(out!==cur)n.nodeValue=out}
function procEl(el){if(el.closest&&el.closest(`[data-no-i18n]`))return;for(const a of ATTRS){const v=el.getAttribute(a);if(v==null)continue;const m=AT.get(el)||{},r=m[a];
 if(lang!==`id`){if(r&&v===r.out&&r.src!==r.out)el.setAttribute(a,r.src);delete m[a];continue}
 if(r&&v===r.out)continue;const out=tr(v);m[a]={src:v,out};AT.set(el,m);if(out!==v)el.setAttribute(a,out)}}
function walk(root){if(root.nodeType===1)procEl(root);const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);let n;while(n=tw.nextNode())n.nodeType===3?procText(n):procEl(n)}
const mo=new MutationObserver(recs=>{if(busy)return;busy=!0;try{for(const r of recs){if(r.type===`childList`){for(const n of r.addedNodes){if(n.nodeType===3)procText(n);else if(n.nodeType===1)walk(n)}}else if(r.type===`characterData`)procText(r.target);else if(r.type===`attributes`)procEl(r.target)}}finally{mo.takeRecords();busy=!1}});
// ---- canvas text (graphs): translated when drawn
const P2D=CanvasRenderingContext2D.prototype;for(const f of[`fillText`,`strokeText`]){const o=P2D[f];P2D[f]=function(s,...r){return o.call(this,lang===`id`?tr(String(s)):s,...r)}}const mt=P2D.measureText;P2D.measureText=function(s){return mt.call(this,lang===`id`?tr(String(s)):s)};
const TITLE={en:document.title,id:`Cosmic Sandbox — Observatorium Ilmiah`};
function setLang(l){if(l!==`id`&&l!==`en`)l=`en`;lang=l;document.documentElement.lang=l;document.title=TITLE[l];try{localStorage.setItem(`cosmic.lang`,l)}catch(e){}
 busy=!0;mo.disconnect();try{walk(document.body)}finally{busy=!1}
 if(l===`id`)mo.observe(document.body,{subtree:!0,childList:!0,characterData:!0,attributes:!0,attributeFilter:ATTRS});
 const sel=document.getElementById(`lang-select`);if(sel)sel.value=l;window.dispatchEvent(new Event(`resize`))}
const bar=document.querySelector(`.top-actions`),sel=document.createElement(`select`);sel.id=`lang-select`;sel.className=`btn`;sel.setAttribute(`data-no-i18n`,``);sel.setAttribute(`aria-label`,`Language / Bahasa`);sel.title=`Language / Bahasa`;sel.style.cssText=`color:inherit;font:inherit;padding:0 10px;min-height:36px;cursor:pointer`;
sel.innerHTML=`<option value="id">Bahasa Indonesia</option><option value="en">English</option>`;sel.onchange=e=>setLang(e.target.value);bar?.prepend(sel);
let init=`en`;try{init=localStorage.getItem(`cosmic.lang`)||``}catch(e){}if(init!==`id`&&init!==`en`)init=(navigator.languages||[navigator.language||`en`]).some(x=>/^id\b/i.test(x))?`id`:`en`;
sim.i18n={t,translate:t,tr,setLang,get lang(){return lang},keys:KEYS};window.cosmic.i18n=sim.i18n;setLang(init)}
