'use strict';
/*
 * Body sizes: every body is drawn at the same exaggeration of its real radius (Sun, planets, moons, small objects),
 * so the drawn sizes keep the real proportions (Sun about 109 x Earth, Jupiter about 11 x Earth, ...).
 * A minimum on-screen size keeps tiny bodies visible when the camera is far away; zooming in shows the true proportions.
 * "Enlarged (previous look)" restores the old per-type scales (Jupiter then looks larger than the Sun).
 *
 * Each body also gets a stable `contactRadius` (it does not change with the camera) used for drawn-contact collisions,
 * moon-orbit scaling and explosion size. Use CR(body) for it.
 */
function CR(b){return b.contactRadius??b.visualRadius}
function SIZES(sim){
const ph=sim.physics,sm=sim.stateManager,cam=()=>sim.cameraManager.camera,ctl=()=>sim.cameraManager.controls,k=()=>ph.modeConfig.visualOrbitScale.planet;
const st={mode:`proportional`,factor:40,minPx:4};
const LEG={radius:{...t.radius},minRadius:t.minRadius,focus:{...t.focusDistance},minFocus:t.minFocusDistance,near:cam().near,minDist:ctl().minDistance};
const last=new Map();let lastNear=0;
const unitsPerKm=()=>st.mode===`proportional`?st.factor*k():null;
function update(b,force){const userF=b.id===`sun`?(sm.state.params[`sun.visualRadius`]??1):1,u=b.radius*(t.radius[b.type]??t.radius.planet);let f=userF;
 if(st.mode===`proportional`&&st.minPx>0){const c=cam(),H=sim.sceneManager.height||800,floor=b.group.position.distanceTo(c.position)*2*Math.tan(c.fov*Math.PI/360)/H*st.minPx,base=Math.max(u*userF,1e-9);if(floor>base)f=userF*floor/base}
 b.contactRadius=st.mode===`proportional`?Math.max(.15,u*userF):Math.max(LEG.minRadius,u)*userF;
 const prev=last.get(b.id);if(force||prev===undefined||Math.abs(f/prev-1)>.03){b.setVisualScaleFactor(f);last.set(b.id,f)}
 if(st.mode===`proportional`)b.focusDistance=Math.max(t.minFocusDistance,u*userF*(t.focusDistance[b.type]??6))}
function apply(){
 if(st.mode===`proportional`){const u=st.factor*k();t.radius.star=u;t.radius.planet=u;t.radius.moon=u;t.minRadius=1e-5;t.minFocusDistance=.3;ctl().minDistance=.03}
 else{Object.assign(t.radius,LEG.radius);t.minRadius=LEG.minRadius;Object.assign(t.focusDistance,LEG.focus);t.minFocusDistance=LEG.minFocus;ctl().minDistance=LEG.minDist;cam().near=LEG.near;cam().updateProjectionMatrix();lastNear=0}
 last.clear();for(const b of ph.bodies)update(b,!0);readout()}
// ---- panel (below Visualization)
const host=document.getElementById(`sidebar-body`),sec=document.createElement(`details`);sec.className=`panel-section`;
const css=`background:#0b111e;color:inherit;border:1px solid var(--edge);border-radius:8px;min-height:36px;padding:0 8px;font:inherit;width:100%`;
sec.innerHTML=`<summary><span>Body sizes</span></summary><div class="section-body">
<div class="field"><label for="s-mode">Size mode</label><select id="s-mode" style="${css}"><option value="proportional">Proportional to real radii</option><option value="legacy">Enlarged (previous look)</option></select></div>
<div class="field"><div class="field-head"><label for="s-f">Size exaggeration</label><output class="field-value" id="s-f-o">40x</output></div><input type="range" id="s-f" min="5" max="300" step="5" value="40"></div>
<div class="field"><div class="field-head"><label for="s-px">Minimum on-screen radius</label><output class="field-value" id="s-px-o">4 px</output></div><input type="range" id="s-px" min="0" max="10" step="1" value="4"></div>
<p class="field-help" id="s-out"></p></div>`;
const vis=[...host.querySelectorAll(`details`)].find(d=>d.querySelector(`summary span`)?.textContent.trim()===`Visualization`);
if(vis)vis.after(sec);else host.appendChild(sec);
const $=i=>document.getElementById(i);
function readout(){const e=ph.byId.get(`earth`)?.radius,r=id=>(ph.byId.get(id)?.radius/e),o=$(`s-out`);if(!o||!e)return;
 o.textContent=st.mode===`proportional`?`Sizes follow the real radii: Sun ${r(`sun`).toFixed(1)}x Earth, Jupiter ${r(`jupiter`).toFixed(1)}x Earth, Saturn ${r(`saturn`).toFixed(1)}x Earth. Every body is enlarged by the same factor (x${st.factor}); tiny bodies keep a minimum on-screen size.`:`Previous look: planets and moons are enlarged much more than the Sun, so sizes are not proportional.`;
 $(`s-f`).disabled=$(`s-px`).disabled=st.mode!==`proportional`}
$(`s-mode`).onchange=e=>{st.mode=e.target.value;apply()};
$(`s-f`).oninput=e=>{st.factor=+e.target.value;$(`s-f-o`).textContent=`${st.factor}x`;apply()};
$(`s-px`).oninput=e=>{st.minPx=+e.target.value;$(`s-px-o`).textContent=`${st.minPx} px`;last.clear();readout()};
// ---- per frame: screen-space minimum size, camera near plane
sim.onFrame(()=>{for(const b of ph.activeBodies)update(b,!1);
 if(st.mode===`proportional`){const d=cam().position.distanceTo(ctl().target),n=Math.min(.5,Math.max(.005,d*.004));if(Math.abs(n/(lastNear||1)-1)>.05){cam().near=n;cam().updateProjectionMatrix();lastNear=n}}});
sim.sizes={st,apply,unitsPerKm,trueRadius:id=>{const b=ph.byId.get(id);return b&&b.radius*(t.radius[b.type]??t.radius.planet)}};
apply()}
