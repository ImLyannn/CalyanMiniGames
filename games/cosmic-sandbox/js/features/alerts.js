'use strict';
/*
 * Sidebar alerts list that replaces the pop-up toasts.
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function ALERTS(sim){
// Pop-up toasts are replaced by a list in the sidebar (Alerts section): active warnings plus a log of recent events.
const st=document.createElement(`style`);st.textContent=`#toasts{display:none!important}`;document.head.appendChild(st);
const ph=sim.physics,log=[];let seq=0;
const warnList=document.querySelector(`li.warning`)?.parentElement;
if(!warnList)return;
const wrap=document.createElement(`div`);
wrap.innerHTML=`<h3 style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin:14px 0 6px">Recent events</h3><ol id="alert-log" role="log" aria-live="polite" aria-label="Recent events" style="list-style:none;margin:0;padding:0;display:grid;gap:6px;max-height:190px;overflow:auto"></ol><div class="row" style="margin-top:8px"><button class="btn" id="alert-clear" type="button">Clear</button></div>`;
warnList.after(wrap);
const secEl=warnList.closest(`details`);if(secEl&&secEl.parentElement)secEl.parentElement.prepend(secEl);
const ol=wrap.querySelector(`#alert-log`),clr=wrap.querySelector(`#alert-clear`);
const head=[...document.querySelectorAll(`#sidebar-body summary span`)].find(h=>h.textContent.trim()===`Alerts`)?.parentElement;let badge=null;
if(head){badge=document.createElement(`span`);badge.setAttribute(`data-no-i18n`,``);badge.setAttribute(`aria-hidden`,`true`);badge.style.cssText=`margin-left:8px;padding:1px 8px;border-radius:999px;background:#3b2a1d;color:#ffcf99;font-size:11px;letter-spacing:0;display:none`;head.appendChild(badge)}
function render(){ol.textContent=``;if(!log.length){const li=document.createElement(`li`);li.className=`warning is-none`;li.textContent=`No recent events.`;ol.appendChild(li)}
 for(const e of[...log].reverse()){const li=document.createElement(`li`);li.className=`warning is-${(e.level||`info`).toLowerCase()}`;const b=document.createElement(`strong`);b.textContent=e.level;li.append(b,` ${e.title}${e.message?`: ${e.message}`:``}`,e.count>1?` (x${e.count})`:``);const t=document.createElement(`div`);t.style.cssText=`font-size:11px;opacity:.7;margin-top:2px`;t.setAttribute(`data-no-i18n`,``);t.textContent=e.time;li.appendChild(t);ol.appendChild(li)}
 updBadge()}
const nWarn=()=>{try{return ph.getWarnings().length}catch(x){return 0}};
function updBadge(){if(!badge)return;const n=nWarn()+log.length;badge.textContent=String(n);badge.style.display=n?``:`none`}
const notif=window.cosmic.ui.notifications,orig=notif.notify.bind(notif);
notif.notify=n=>{try{const last=log.at(-1),msg=String(n.message??``),title=String(n.title??``);
  if(last&&last.title===title&&last.message===msg&&last.level===n.level)last.count++;else{log.push({id:++seq,level:String(n.level||`INFO`),title,message:msg,time:bf(ph.clock.simulationTime),count:1});if(log.length>25)log.shift()}render()}catch(x){}
 return orig(n)};
clr.onclick=()=>{log.length=0;render()};
let tick=0;sim.onFrame(()=>{if(++tick%30===0)updBadge()});
render();sim.alertLog=log}
