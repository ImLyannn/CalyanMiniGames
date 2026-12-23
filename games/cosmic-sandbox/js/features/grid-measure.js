'use strict';
/*
 * Adaptive distance rings, radial lines, unit selector, two-object ruler, visual-scale notice.
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function GRID(sim){
const AU=149597870.7,CKM=299792.458,scene=sim.sceneManager.scene,sm=sim.stateManager,kS=()=>sim.physics.modeConfig.visualOrbitScale.planet;
const st={rings:!0,radial:!0,labels:!0,ruler:!1,unit:`au`,step:0,k:0,a:`sun`,b:`earth`,N:0},NICE=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50],MAXAU=100;
const mat=o=>new la({color:12636415,transparent:!0,opacity:o,depthWrite:!1});
const rg=new fi(),rm=mat(.24),rl=new xa(rg,rm),dg=new fi(),dm=mat(.1),dl=new xa(dg,dm),lg=new fi(),lm=mat(.9),ln=new _a(lg,lm);
for(const o of[rl,dl,ln]){o.frustumCulled=!1;scene.add(o)}rl.name=`ref-rings`;dl.name=`ref-radial`;ln.name=`ruler-line`;ln.visible=!1;
lg.setAttribute(`position`,new ei(6,3));
const fmt=(km,u=st.unit)=>{if(!Number.isFinite(km))return`n/a`;if(u===`au`){const v=km/AU;return`${v.toFixed(v<.1?4:v<10?3:2)} AU`}if(u===`mkm`)return`${(km/1e6).toLocaleString(`en-US`,{maximumFractionDigits:km<1e7?3:1})} million km`;if(u===`bkm`)return`${(km/1e9).toFixed(3)} billion km`;return`${Math.round(km).toLocaleString(`en-US`)} km`};
const fmtT=sec=>sec<90?`${sec.toFixed(1)} s`:sec<5400?`${(sec/60).toFixed(1)} min`:`${(sec/3600).toFixed(2)} h`;
// UI
const host=document.getElementById(`sidebar-body`),stage=document.getElementById(`stage`),sec=document.createElement(`details`);sec.className=`panel-section`;
const sw=(id,l,c=!0)=>`<label class="switch"><input type="checkbox" id="${id}"${c?` checked`:``}><span class="switch-track"></span><span class="switch-label">${l}</span></label>`;
const sel=`background:#0b111e;color:inherit;border:1px solid var(--edge);border-radius:8px;min-height:36px;padding:0 8px;font:inherit;width:100%`;
sec.innerHTML=`<summary><span>Grid &amp; measure</span></summary><div class="section-body">${sw(`g-rings`,`Distance rings`)}${sw(`g-radial`,`Radial lines`)}${sw(`g-labels`,`Ring labels`)}
<div class="field"><div class="field-head"><label for="g-unit">Distance unit</label><output class="field-value" id="g-step"></output></div><select id="g-unit" style="${sel}"><option value="au">AU</option><option value="mkm">Million km</option><option value="bkm">Billion km</option><option value="km">km</option></select><p class="field-help">The value after the unit is the current ring spacing; it adapts to the zoom level. Zoom changes only the drawing, never the measured distances.</p></div>
${sw(`g-ruler`,`Ruler between two objects`,!1)}<div class="grid"><select id="g-a" style="${sel}" aria-label="Ruler object A"></select><select id="g-b" style="${sel}" aria-label="Ruler object B"></select></div>
<p class="field-help" id="g-ruler-out">Enable the ruler to measure the distance between two objects.</p><p class="field-help" id="g-sel-out"></p><p class="field-help" id="g-scale-out"></p></div>`;
const data=[...host.querySelectorAll(`details`)].find(d=>d.textContent.startsWith(`Data`));host.insertBefore(sec,data||null);
const $=i=>document.getElementById(i),lab=document.createElement(`div`);lab.style.cssText=`position:absolute;inset:0;pointer-events:none;overflow:hidden`;stage.appendChild(lab);
const chip=document.createElement(`p`);chip.id=`scale-chip`;chip.className=`hint`;chip.style.cssText=`left:auto;right:14px;bottom:12px;text-align:right;max-width:min(360px,45%)`;chip.textContent=`Visual scale: planet sizes are enlarged; orbit distances use the visualization scale.`;stage.appendChild(chip);
const pool=[];const L=i=>pool[i]??=(()=>{const d=document.createElement(`div`);d.className=`label`;d.style.cssText=`font-size:11px;color:#9fb0c8;background:none;padding:1px 4px`;lab.appendChild(d);return d})();
const rl2=document.createElement(`div`);rl2.className=`label is-selected`;rl2.style.cssText=`font-size:12px;display:none`;lab.appendChild(rl2);
$(`g-rings`).onchange=e=>st.rings=e.target.checked;$(`g-radial`).onchange=e=>st.radial=e.target.checked;$(`g-labels`).onchange=e=>st.labels=e.target.checked;
$(`g-ruler`).onchange=e=>{st.ruler=e.target.checked};$(`g-unit`).onchange=e=>st.unit=e.target.value;$(`g-a`).onchange=e=>st.a=e.target.value;$(`g-b`).onchange=e=>st.b=e.target.value;
const rebuild=(step,k)=>{const N=Math.min(40,Math.ceil(MAXAU/step)),R=n=>n*step*AU*k,SEG=128,P=[];st.N=N;
 for(let n=1;n<=N;n++){const r=R(n);for(let i=0;i<SEG;i++){const a=i/SEG*Math.PI*2,b=(i+1)/SEG*Math.PI*2;P.push(Math.cos(a)*r,0,Math.sin(a)*r,Math.cos(b)*r,0,Math.sin(b)*r)}}
 const D=[],ext=R(N);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;D.push(0,0,0,Math.cos(a)*ext,0,Math.sin(a)*ext)}
 rg.setAttribute(`position`,new ei(P,3));dg.setAttribute(`position`,new ei(D,3));rg.computeBoundingSphere();dg.computeBoundingSphere();st.step=step;st.k=k;
 $(`g-step`).textContent=`ring every ${fmt(step*AU)}`};
let sig=``;const syncOpts=()=>{const act=sm.getActiveBodies(),g=act.map(b=>b.id).join();if(g===sig)return;sig=g;for(const [id,key] of[[`g-a`,`a`],[`g-b`,`b`]]){const el=$(id);el.innerHTML=act.map(b=>`<option value="${b.id}">${b.name}</option>`).join(``);if(!act.some(b=>b.id===st[key]))st[key]=act[0].id;el.value=st[key]}};
const tmp=new K();
const proj=(x,y,z,c,W,H)=>{tmp.set(x,y,z).project(c);return tmp.z>1||Math.abs(tmp.x)>1.05||Math.abs(tmp.y)>1.05?null:[(tmp.x*.5+.5)*W,(-tmp.y*.5+.5)*H]};
let lastScale=``;
const tick=()=>{const k=kS(),c=sim.cameraManager.camera,W=sim.sceneManager.width,H=sim.sceneManager.height;if(!(W>0))return;
 const d=c.position.distanceTo(sim.cameraManager.controls.target),upp=2*d*Math.tan(c.fov*Math.PI/360)/H,raw=110*upp/(AU*k),step=NICE.find(x=>x>=raw)||50;
 if(step!==st.step||k!==st.k)rebuild(step,k);
 const g=sm.state.showGrid;rl.visible=g&&st.rings;dl.visible=g&&st.radial;
 let li=0;if(g&&st.rings&&st.labels){const every=Math.max(1,Math.ceil(st.N/14));for(let n=every;n<=st.N;n+=every){const p=proj(n*st.step*AU*k,0,0,c,W,H);if(!p)continue;const el=L(li++);el.style.display=``;const t=fmt(n*st.step*AU);if(el.textContent!==t)el.textContent=t;el.style.transform=`translate(${p[0]+4}px,${p[1]+2}px)`}}
 for(let i=li;i<pool.length;i++)pool[i].style.display=`none`;
 syncOpts();
 // ruler (physics km, not scene units)
 const a=sm.getBody(st.a),b=sm.getBody(st.b),ok=st.ruler&&a&&b&&a.active&&b.active&&a!==b;ln.visible=!!ok;rl2.style.display=`none`;
 if(ok){const dkm=a.position.distanceTo(b.position),pa=a.group.position,pb=b.group.position,arr=lg.attributes.position.array;arr.set([pa.x,pa.y,pa.z,pb.x,pb.y,pb.z]);lg.attributes.position.needsUpdate=!0;lg.computeBoundingSphere();
  const p=proj((pa.x+pb.x)/2,(pa.y+pb.y)/2,(pa.z+pb.z)/2,c,W,H),t=`${fmt(dkm)}`;if(p){rl2.style.display=``;if(rl2.textContent!==t)rl2.textContent=t;rl2.style.transform=`translate(${p[0]}px,${p[1]}px) translate(-50%,-130%)`}
  const o=`${a.name} to ${b.name}: ${fmt(dkm)} (${fmt(dkm,`km`)}); light time ${fmtT(dkm/CKM)}. Measured from simulation positions, not the drawing.`;if($(`g-ruler-out`).textContent!==o)$(`g-ruler-out`).textContent=o}
 else{const o=st.ruler?`Choose two different active objects.`:`Enable the ruler to measure the distance between two objects.`;if($(`g-ruler-out`).textContent!==o)$(`g-ruler-out`).textContent=o}
 // selected body: actual vs mean
 const sb=sm.getBody(sm.state.selectedBodyId),sun=sm.getBody(`sun`);let so=`Select an object to see its distance from the Sun.`;
 if(sb&&sb.active&&sun&&sb.id!==`sun`){const act=sb.position.distanceTo(sun.position);so=`${sb.name} to Sun, now: ${fmt(act)}.`;if(sb.parentId===`sun`){const vf=sb.setup.velocityFactor,q=sb.setup.orbitRadius;so+=vf*vf<2?` Mean orbit distance (semi-major axis of the starting orbit): ${fmt(q/(2-vf*vf))}.`:` Started on an unbound orbit: no mean distance.`}else so+=` Mean orbit distance: n/a (orbits ${sb.parentId?(sm.getBody(sb.parentId)?.name??sb.parentId):`nothing`}).`}
 if($(`g-sel-out`).textContent!==so)$(`g-sel-out`).textContent=so;
 const sz=sim.sizes?.st,sc=sz&&sz.mode===`proportional`?`Body sizes are enlarged x${sz.factor} (the same factor for every body, including the Sun; tiny bodies keep a minimum on-screen size). Orbit distances use the visualization scale (1 AU = ${(AU*k).toFixed(1)} scene units). Moon orbits of Mars and the giant planets are drawn enlarged.`:`Planet sizes are enlarged (not proportional to the Sun). Orbit distances use the visualization scale (1 AU = ${(AU*k).toFixed(1)} scene units). Moon orbits of Mars and the giant planets are drawn enlarged.`;if(sc!==lastScale){lastScale=sc;$(`g-scale-out`).textContent=sc}};
sim.onFrame(tick);sim.measure={st,fmt};
window.addEventListener(`pagehide`,()=>{for(const g2 of[rg,dg,lg])g2.dispose();for(const m of[rm,dm,lm])m.dispose()})}
