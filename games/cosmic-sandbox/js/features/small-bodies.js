'use strict';
/*
 * Asteroid belt (synthetic population, Kepler orbits) and two comets.
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function BELT(sim){
const AU=149597870.7,G=66743e-24,TAU=Math.PI*2,sc=()=>sim.physics.modeConfig.visualOrbitScale.planet;
let seed=20260605;const rnd=()=>{seed|=0;seed=seed+1831565813|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const ray=s=>s*Math.sqrt(-2*Math.log(1-rnd()));
const gaps=[[2.50,.03],[2.82,.02],[2.96,.02],[3.27,.02]];
const MAX=20000,el=[];
for(let k=0;k<MAX;k++){let a;do{a=2.1+rnd()*1.2}while(gaps.some(([c,w])=>Math.abs(a-c)<w));
 el.push({a:a*AU,e:Math.min(.3,ray(.07)),i:Math.min(30,ray(6))*Math.PI/180,O:rnd()*TAU,w:rnd()*TAU,M0:rnd()*TAU})}
const kep=(M,e)=>{let E=e>.8?Math.PI:M;for(let n=0;n<(e>.8?40:6);n++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));return E};
const place=(o,t,gm,out,j)=>{const n=Math.sqrt(gm/(o.a*o.a*o.a)),E=kep((o.M0+n*t)%TAU,o.e),x=o.a*(Math.cos(E)-o.e),y=o.a*Math.sqrt(1-o.e*o.e)*Math.sin(E),u=Math.atan2(y,x)+o.w,r=Math.hypot(x,y),cO=Math.cos(o.O),sO=Math.sin(o.O),ci=Math.cos(o.i),k=sc();
 out[j]=r*(cO*Math.cos(u)-sO*Math.sin(u)*ci)*k;out[j+1]=r*Math.sin(u)*Math.sin(o.i)*k;out[j+2]=-r*(sO*Math.cos(u)+cO*Math.sin(u)*ci)*k};
const scene=sim.sceneManager.scene;
const geo=new fi();geo.setAttribute(`position`,new ei(MAX*3,3));const pos=geo.attributes.position.array;
const mat=new Sa({color:11250603,size:1.6,sizeAttenuation:!1,transparent:!0,opacity:.85,depthWrite:!1});
const pts=new Da(geo,mat);pts.frustumCulled=!1;pts.name=`asteroid-belt`;scene.add(pts);
const st={on:!0,count:4000};
// comets: [name, a(AU), e, i, Omega, omega, colour]
const C=[[`1P/Halley`,17.834,.96714,162.26,58.42,111.33,8900331],[`67P/Churyumov-Gerasimenko`,3.463,.6405,7.04,50.19,12.78,16766720]];
const cg=new fi();cg.setAttribute(`position`,new ei(C.length*3,3));const cpos=cg.attributes.position.array;
const cm=new Sa({color:8900331,size:6,sizeAttenuation:!1,depthWrite:!1});const cpts=new Da(cg,cm);cpts.frustumCulled=!1;scene.add(cpts);
const co=C.map(([n,a,e,i,O,w])=>({a:a*AU,e,i:i*Math.PI/180,O:O*Math.PI/180,w:w*Math.PI/180,M0:0}));
const lines=C.map((c,idx)=>{const o=co[idx],P=[];for(let q=0;q<=256;q++){const E=q/256*TAU,x=o.a*(Math.cos(E)-o.e),y=o.a*Math.sqrt(1-o.e*o.e)*Math.sin(E),u=Math.atan2(y,x)+o.w,r=Math.hypot(x,y),cO=Math.cos(o.O),sO=Math.sin(o.O),ci=Math.cos(o.i);P.push(r*(cO*Math.cos(u)-sO*Math.sin(u)*ci),r*Math.sin(u)*Math.sin(o.i),-r*(sO*Math.cos(u)+cO*Math.sin(u)*ci))}
 const g=new fi();g.setAttribute(`position`,new ei(new Float32Array(P),3));const l=new _a(g,new la({color:c[6],transparent:!0,opacity:.35}));l.userData.raw=P;l.frustumCulled=!1;scene.add(l);return l});
const sync=()=>{const k=sc();for(const l of lines){const a=l.geometry.attributes.position,r=l.userData.raw;for(let q=0;q<r.length;q++)a.array[q]=r[q]*k;a.needsUpdate=!0}};
let lastK=0,lastT=-1,lastN=-1;
let fr=0;const tick=()=>{if(st.count>6000&&(++fr%(st.count>12000?3:2)))return;const sun=sim.physics.getBody(`sun`),t=sim.physics.clock.simulationTime,k=sc();
 if(!sun||!(sun.mass>0))return;const gm=G*sun.mass;
 if(k!==lastK){sync();lastK=k;lastT=-1}
 if(t===lastT&&st.count===lastN)return;lastT=t;lastN=st.count;
 for(let j=0;j<st.count;j++)place(el[j],t,gm,pos,j*3);
 geo.setDrawRange(0,st.count);geo.attributes.position.needsUpdate=!0;
 C.forEach((c,idx)=>{const o=co[idx];o.M0=idx?2:3.0;place(o,t,gm,cpos,idx*3)});cg.attributes.position.needsUpdate=!0};
sim.onFrame(tick);
const sec=document.createElement(`details`);sec.className=`panel-section`;sec.innerHTML=`<summary><span>Small bodies</span></summary><div class="section-body">
<label class="switch"><input type="checkbox" id="belt-on" checked><span class="switch-track"></span><span class="switch-label">Asteroid belt (synthetic)</span></label>
<div class="field"><div class="field-head"><label for="belt-n">Belt objects</label><output class="field-value" id="belt-n-o">4000</output></div><input type="range" id="belt-n" min="0" max="${MAX}" step="500" value="4000"></div>
<div class="field"><div class="field-head"><label for="belt-s">Point size</label><output class="field-value" id="belt-s-o">1.6 px</output></div><input type="range" id="belt-s" min="1" max="4" step=".2" value="1.6"></div>
<label class="switch"><input type="checkbox" id="comet-on" checked><span class="switch-track"></span><span class="switch-label">Comets (Halley, 67P)</span></label>
<p class="field-help">Belt: statistical population (seeded, a 2.1-3.3 AU, Kirkwood gaps), drawn on Kepler orbits. Not real objects, and not part of the N-body gravity. Comet orbit elements are approximate; their start phase is arbitrary, not a calendar date.</p></div>`;
const host=document.getElementById(`sidebar-body`);const data=[...host.querySelectorAll(`details`)].find(d=>d.textContent.startsWith(`Data`));host.insertBefore(sec,data||null);
const $=i=>document.getElementById(i);
$(`belt-on`).onchange=e=>{pts.visible=e.target.checked};
$(`belt-n`).oninput=e=>{st.count=+e.target.value;$(`belt-n-o`).textContent=st.count};
$(`belt-s`).oninput=e=>{mat.size=+e.target.value;$(`belt-s-o`).textContent=mat.size.toFixed(1)+` px`};
$(`comet-on`).onchange=e=>{cpts.visible=lines[0].visible=lines[1].visible=e.target.checked};
sim.belt={st,pts,cpts,el};
window.addEventListener(`pagehide`,()=>{geo.dispose();mat.dispose();cg.dispose();cm.dispose();lines.forEach(l=>{l.geometry.dispose();l.material.dispose()})});
tick()}
