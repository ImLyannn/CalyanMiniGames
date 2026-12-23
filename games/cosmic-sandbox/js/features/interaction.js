'use strict';
/*
 * Drag / throw / set-velocity / place modes, object creation and deletion, undo, save and load of experiments.
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function DRAG(sim){
const ph=sim.physics,sm=sim.stateManager,G=66743e-24,AU=149597870.7,canvas=sim.sceneManager.domElement,stage=document.getElementById(`stage`),scene=sim.sceneManager.scene;
const MODE={mode:`camera`,plane:`ecliptic`},hist=[],snap=new Map();let seq=0,hover=null,dr=null;
const note=(level,title,message)=>{try{window.cosmic.ui.notifications.notify({level,title,message,key:`drag:${title}`,cooldownMs:0})}catch(e){}};
const grab=b=>({pos:b.position.toArray(),vel:b.velocity.toArray()});
const takeSnap=()=>{for(const b of ph.bodies)snap.set(b.id,grab(b))};
// ---- helpers
const camera=()=>sim.cameraManager.camera,ctl=()=>sim.cameraManager.controls;
const rayOf=(cx,cy)=>{const r=canvas.getBoundingClientRect(),c=camera(),o=c.position.clone(),p=new K((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height)*2+1,.5).unproject(c);return{o,d:p.sub(o).normalize()}};
const hitPlane=(cx,cy,pt,nm)=>{const{o,d}=rayOf(cx,cy),dn=d.dot(nm);if(Math.abs(dn)<1e-6)return null;const t=pt.clone().sub(o).dot(nm)/dn;return t>0?o.clone().add(d.multiplyScalar(t)):null};
const planeNormal=()=>{if(MODE.plane===`ecliptic`)return new K(0,1,0);return ctl().target.clone().sub(camera().position).normalize()};
const scaleOf=b=>sim.scaleFor(b);
// magnet: when the pointer is close to another object on screen, the held object snaps onto it so it can be dropped onto it
const snapTo=(cx,cy,b)=>{const c=camera(),r=canvas.getBoundingClientRect();let best=null,bd=34;for(const o of ph.activeBodies){if(o===b||!o.collidable||!o.group)continue;const q=o.group.position.clone().project(c);if(q.z>1)continue;const d=Math.hypot(r.left+(q.x*.5+.5)*r.width-cx,r.top+(-q.y*.5+.5)*r.height-cy);if(d<bd){bd=d;best=o}}return best};
const parentOf=b=>b.parentId?sm.getBody(b.parentId):null;
const vis2phys=(b,v)=>{const pr=parentOf(b);if(pr)return pr.position.clone().add(v.clone().sub(pr.group.position).divideScalar(scaleOf(b)));return v.clone().divideScalar(ph.modeConfig.visualOrbitScale.planet)};
const circ=(b,pr)=>Math.sqrt(G*(pr.mass+b.mass)/Math.max(1,b.position.distanceTo(pr.position)));
const settle=b=>{b.syncPrevious();ph.orbits.reset();ph.energy.rebaseline();ph.analysisTick();sim.trailRenderer.clear(b.id,ph.clock.simulationTime)};
// ---- arrow + tooltip
const ag=new fi();ag.setAttribute(`position`,new ei(6,3));const arrow=new _a(ag,new la({color:16766720,depthTest:!1,transparent:!0}));arrow.frustumCulled=!1;arrow.visible=!1;arrow.renderOrder=20;scene.add(arrow);
const tip=document.createElement(`div`);tip.className=`label`;tip.style.cssText=`display:none;pointer-events:none;font-size:12px;z-index:5`;stage.appendChild(tip);
const showTip=(x,y,t)=>{const r=stage.getBoundingClientRect();tip.style.display=``;tip.textContent=t;tip.style.transform=`translate(${x-r.left+14}px,${y-r.top+14}px)`};
const setArrow=(a,b)=>{ag.attributes.position.array.set([a.x,a.y,a.z,b.x,b.y,b.z]);ag.attributes.position.needsUpdate=!0;ag.computeBoundingSphere();arrow.visible=!0};
// ---- pointer handling (capture phase on the stage so the camera controls and click-select never see a body drag)
stage.addEventListener(`pointerdown`,e=>{
 if(e.button!==0||e.target!==canvas||MODE.mode===`camera`)return;
 const b=sim.pickBody(e.clientX,e.clientY);
 if(MODE.mode===`place`){if(b)return;e.stopPropagation();e.preventDefault();const n=planeNormal(),h=hitPlane(e.clientX,e.clientY,MODE.plane===`ecliptic`?new K(0,0,0):ctl().target,n);if(!h)return;canvas.setPointerCapture(e.pointerId);dr={kind:`place`,start:h,cur:h,x0:e.clientX,y0:e.clientY,t0:performance.now(),moved:!1};return}
 if(!b)return;e.stopPropagation();e.preventDefault();
 const kind=MODE.mode;if(kind===`velocity`&&!parentOf(b)){note(`INFO`,`Set Velocity`,`${b.name} has no parent body; choose another object.`);return}
 canvas.setPointerCapture(e.pointerId);
 dr={kind,b,x0:e.clientX,y0:e.clientY,t0:performance.now(),moved:!1,pre:{...grab(b),grav:b.affectedByGravity},start:b.group.position.clone(),n:planeNormal(),samples:[],cur:b.group.position.clone()};
 b.affectedByGravity=!1;b.held=!0;b.velocity.set(0,0,0);b.halo.visible=!0;canvas.style.cursor=`grabbing`;
},{capture:!0});
const speedOf=(b,vec)=>{const pr=parentOf(b),vc=pr?circ(b,pr):0;return{vc,speed:vec}};
const velFromArrow=(b,end)=>{ // arrow length of 25% of the parent distance (visual) = circular speed
 const pr=parentOf(b),r=b.group.position.clone().sub(pr.group.position).length()||1,dv=end.clone().sub(b.group.position),sp=circ(b,pr)*dv.length()/(.25*r);return{dir:dv.length()>0?dv.normalize():dv,speed:sp,vc:circ(b,pr)}};
const moveBody=(b,v)=>{const pp=vis2phys(b,v);b.position.copy(pp);b.previousPosition.copy(pp);b.renderPosition.copy(pp);b.velocity.set(0,0,0)};
window.addEventListener(`pointermove`,e=>{
 if(!dr){if(MODE.mode===`camera`){tip.style.display=`none`;return}
  if(e.target!==canvas){tip.style.display=`none`;return}
  const b=sim.pickBody(e.clientX,e.clientY);if(hover&&hover!==b&&hover.id!==sm.state.selectedBodyId)hover.halo.visible=!1;hover=b;
  if(b){if(b.id!==sm.state.selectedBodyId)b.halo.visible=!0;canvas.style.cursor=`grab`;const sun=sm.getBody(`sun`);showTip(e.clientX,e.clientY,`${b.name} (${b.config.classLabel||b.type}), ${(b.position.distanceTo(sun.position)/AU).toFixed(3)} AU from the Sun`)}
  else{canvas.style.cursor=`crosshair`;tip.style.display=`none`}return}
 if(Math.hypot(e.clientX-dr.x0,e.clientY-dr.y0)>5)dr.moved=!0;
 const pt=dr.start;let h=hitPlane(e.clientX,e.clientY,pt,dr.kind===`place`?planeNormal():dr.n);if(!h)return;
 if(dr.kind===`position`||dr.kind===`throw`){const sn=snapTo(e.clientX,e.clientY,dr.b);if(sn)h=sn.group.position.clone()}dr.cur=h;
 if(dr.kind===`place`){if(dr.moved){setArrow(dr.start,h);showTip(e.clientX,e.clientY,`New object: drag sets the start velocity`)}return}
 const b=dr.b;
 if(dr.kind===`velocity`){setArrow(b.group.position,h);const v=velFromArrow(b,h);showTip(e.clientX,e.clientY,`${v.speed.toFixed(2)} km/s (${(v.speed/v.vc).toFixed(2)}x circular)`);return}
 moveBody(b,h);dr.samples.push({t:performance.now(),v:h.clone()});while(dr.samples.length>2&&dr.samples[0].t<performance.now()-150)dr.samples.shift();
 if(dr.kind===`throw`&&dr.samples.length>1){const a=dr.samples[0],z=dr.samples.at(-1),dt=Math.max(.016,(z.t-a.t)/1e3),dv=z.v.clone().sub(a.v).divideScalar(dt);setArrow(h,h.clone().add(dv.multiplyScalar(.4)));
  const km=dv.length()/scaleOf(b)/(3600*ph.clock.timeScale);showTip(e.clientX,e.clientY,`Throw: about ${km.toFixed(2)} km/s`)}
});
const finish=(e,cancel)=>{
 if(!dr)return;const d=dr;dr=null;arrow.visible=!1;tip.style.display=`none`;canvas.style.cursor=MODE.mode===`camera`?``:`crosshair`;
 try{canvas.releasePointerCapture(e.pointerId)}catch(x){}
 if(d.kind===`place`){if(cancel)return;const spec=readForm();if(!spec)return;
  const pr=sm.getBody(spec.parentId);let vel,pos=vis2phys({parentId:spec.parentId,type:spec.type},d.start);
  if(d.moved){const tmp={position:pos,mass:spec.mass,group:{position:d.start},parentId:spec.parentId,type:spec.type};const v=velFromArrow(tmp,d.cur);vel=pr.velocity.clone().add(v.dir.multiplyScalar(v.speed))}
  else{const rel=pos.clone().sub(pr.position),t=new K(0,1,0).cross(rel).normalize();vel=pr.velocity.clone().add(t.multiplyScalar(Math.sqrt(G*(pr.mass+spec.mass)/Math.max(1,rel.length()))))}
  spec.pos=pos.toArray();spec.vel=vel.toArray();const nb=create(spec);if(nb)note(`SUCCESS`,`Object placed`,`${nb.name}${d.moved?` with a drag velocity`:` on a circular orbit`}.`);return}
 const b=d.b;b.held=!1;b.halo.visible=b.id===sm.state.selectedBodyId;
 const restore=()=>{b.position.fromArray(d.pre.pos);b.velocity.fromArray(d.pre.vel);b.affectedByGravity=d.pre.grav;settle(b)};
 if(cancel){restore();return}
 if(!d.moved&&performance.now()-d.t0<400){restore();sim.selectBody(b.id);return}
 hist.push({type:`move`,id:b.id,...d.pre});if(hist.length>30)hist.shift();
 b.affectedByGravity=d.pre.grav;const pr=parentOf(b);let msg;
 if(d.kind===`position`){b.velocity.fromArray(d.pre.vel);msg=`${b.name} moved; it keeps its previous velocity.`}
 else if(d.kind===`throw`){let v=new K();if(d.samples.length>1){const a=d.samples[0],z=d.samples.at(-1),dt=Math.max(.016,(z.t-a.t)/1e3);v=z.v.clone().sub(a.v).divideScalar(dt).divideScalar(scaleOf(b)*3600*ph.clock.timeScale)}
  let sp=v.length();if(sp>200){v.multiplyScalar(200/sp);sp=200;note(`WARNING`,`Throw limited`,`The throw speed was limited to 200 km/s for numerical stability.`)}
  b.velocity.copy(v);if(pr)b.velocity.add(pr.velocity);msg=`${b.name} thrown at ${sp.toFixed(2)} km/s${pr?` relative to ${pr.name} (${(sp/circ(b,pr)).toFixed(2)}x circular)`:``}.`}
 else{const v=velFromArrow(b,d.cur);let sp=Math.min(v.speed,500);b.velocity.copy(pr.velocity).add(v.dir.multiplyScalar(sp));b.position.fromArray(d.pre.pos);msg=`${b.name} velocity set to ${sp.toFixed(2)} km/s relative to ${pr.name} (${(sp/v.vc).toFixed(2)}x circular).`}
 settle(b);$(`d-msg`).textContent=msg};
window.addEventListener(`pointerup`,e=>finish(e,!1));window.addEventListener(`pointercancel`,e=>finish(e,!0));
window.addEventListener(`keydown`,e=>{if(e.key===`Escape`&&dr)finish(e,!0)});
// ---- body creation / removal
function validate(sp){const bad=[],num=(v,n)=>{if(!Number.isFinite(v))bad.push(`${n} must be a finite number`);return v};
 const m=num(sp.mass,`Mass`),r=num(sp.radius,`Radius`);if(m<=0)bad.push(`Mass must be greater than 0`);else if(m>1e32)bad.push(`Mass above 1e32 kg is not allowed`);
 if(r<=0)bad.push(`Radius must be greater than 0`);else if(r>1e6)bad.push(`Radius above 1,000,000 km is not allowed`);
 for(const v of sp.pos)if(!Number.isFinite(v)||Math.abs(v)>1e12)bad.push(`Position must be finite and within 1e12 km`);
 for(const v of sp.vel)if(!Number.isFinite(v)||Math.abs(v)>5e3)bad.push(`Velocity must be finite and within 5000 km/s`);
 const pr=sm.getBody(sp.parentId);if(!pr||!pr.active)bad.push(`Parent must be an active body`);
 if(!(sp.name||``).trim())bad.push(`Name is required`);return[...new Set(bad)]}
function create(sp){const bad=validate(sp);if(bad.length){$(`d-msg`).textContent=bad[0];note(`WARNING`,`Cannot create object`,bad.join(`; `));return null}
 const warn=[];if(sp.mass>2e30)warn.push(`mass above the Sun`);if(Math.hypot(...sp.vel)>300)warn.push(`speed above 300 km/s`);if(warn.length)note(`WARNING`,`Extreme value`,`This object has ${warn.join(` and `)}; the simulation may become unstable.`);
 let id;do{id=`custom-${++seq}`}while(ph.byId.has(id));const pr=sm.getBody(sp.parentId),rel=new K(...sp.pos).sub(pr.position),per=2*Math.PI*Math.sqrt(Math.pow(Math.max(1,rel.length()),3)/(G*pr.mass));
 const cfg={id,name:String(sp.name).trim().slice(0,40),type:sp.type===`moon`?`moon`:`planet`,classLabel:sp.label||`${sp.kind||`Custom object`} (user experiment)`,dataNote:`Simulation object created by the user; not an astronomical fact`,custom:!0,mass:sp.mass,radius:sp.radius,temperature:150,albedo:.3,greenhouse:0,thermalTime:0,orbitRadius:Math.max(1,rel.length()),parentId:sp.parentId,rotationPeriod:0,rotationAxis:[0,1,0],rotationDirection:1,color:sp.color,active:!0,affectedByGravity:sp.gravity!==!1,collidable:sp.collidable!==!1,seed:300+seq,initialPhase:0,velocityFactor:1,trailSampleSeconds:Math.max(600,Math.round(per/300)),orbitColor:sp.color,orbitOpacity:.4,noClimateLook:!0};
 const b=new fp[cfg.type](cfg);b.custom=!0;scene.add(b.group);sim.orbitRenderer.addOrbit(b,pr);sim.trailRenderer.addTrail(b,pr);sim.labels.add(b);
 b.position.fromArray(sp.pos);b.velocity.fromArray(sp.vel);b.setActive(!0);b.syncPrevious();
 ph.bodies.push(b);ph.byId.set(id,b);ph.activeBodies.push(b);ph.collisions.clearMarks(b);ph.orbits.reset();ph.energy.rebaseline();
 sm.setBodies([...sm.state.bodies,b]);
 // place the drawn position right away: bodies reparented to this one are updated before it in the next frame
 if(pr&&pr.group)b.group.position.copy(b.position).sub(pr.position).multiplyScalar(sim.scaleFor(b)).add(pr.group.position);else b.group.position.copy(b.position).multiplyScalar(ph.modeConfig.visualOrbitScale.planet);
 b.renderPosition.copy(b.position);sim.syncBodyVisuals?.();if(!sp.quiet)ph.analysisTick();snap.set(id,grab(b));if(!sp.noHistory){hist.push({type:`create`,id});if(hist.length>30)hist.shift()}
 b.group.scale.setScalar(1);return b}
function remove(b){for(const c of[...ph.bodies])if(c.parentId===b.id&&c.custom)remove(c);if(sm.state.selectedBodyId===b.id)sim.selectBody(null);if(sm.state.followedBodyId===b.id)sim.releaseFollow();
 const ix=ph.bodies.indexOf(b);if(ix>=0)ph.bodies.splice(ix,1);const ia=ph.activeBodies.indexOf(b);if(ia>=0)ph.activeBodies.splice(ia,1);ph.byId.delete(b.id);ph.collisions.forget(b,ph.bodies);ph.orbits.reset();ph.energy.rebaseline();
 sim.orbitRenderer.orbits=sim.orbitRenderer.orbits.filter(o=>{if(o.body!==b)return!0;o.line.removeFromParent();o.line.geometry.dispose();o.line.material.dispose();return!1});
 sim.trailRenderer.trails=sim.trailRenderer.trails.filter(o=>{if(o.body!==b)return!0;o.line.removeFromParent();o.line.geometry.dispose();o.line.material.dispose();return!1});
 sim.labels.items=sim.labels.items.filter(o=>{if(o.body!==b)return!0;o.element.remove();return!1});
 sm.setBodies(sm.state.bodies.filter(x=>x!==b));b.dispose();ph.analysisTick();snap.delete(b.id)}
const origInit=ph.initialize.bind(ph);ph.initialize=()=>{for(const b of[...ph.bodies])if(b.custom)remove(b);hist.length=0;origInit();takeSnap()};takeSnap();
// ---- panel
const host=document.getElementById(`sidebar-body`),sec=document.createElement(`details`);sec.className=`panel-section`;
const css=`background:#0b111e;color:inherit;border:1px solid var(--edge);border-radius:8px;min-height:36px;padding:0 8px;font:inherit;width:100%`;
const fld=(id,l,v,ex=``)=>`<div class="field"><label for="${id}">${l}</label><input id="${id}" value="${v}" ${ex} style="${css}"></div>`;
sec.innerHTML=`<summary><span>Interact &amp; create</span></summary><div class="section-body">
<div class="field"><label for="d-mode">Interaction mode</label><select id="d-mode" style="${css}"><option value="camera">Camera only (no object drag)</option><option value="position">Drag Position</option><option value="throw">Drag and Throw</option><option value="velocity">Set Velocity</option><option value="place">Place Object</option></select><p class="field-help" id="d-help"></p></div>
<div class="field"><label for="d-plane">Drag plane</label><select id="d-plane" style="${css}"><option value="ecliptic">Ecliptic (solar system plane)</option><option value="camera">Camera-facing plane</option></select></div>
<div class="row"><button class="btn" id="d-undo" type="button">Undo</button><button class="btn" id="d-reset-obj" type="button">Reset object</button><button class="btn" id="d-dup" type="button">Duplicate</button><button class="btn" id="d-del" type="button">Delete</button></div>
<p class="field-help" id="d-msg" role="status" aria-live="polite">Select an object, or hold and drag it in a drag mode.</p>
<h3 style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)">Create object</h3>
${fld(`c-name`,`Name`,`Asteroid X`)}<div class="field"><label for="c-kind">Type</label><select id="c-kind" style="${css}"><option>Asteroid</option><option>Comet</option><option>Dwarf planet</option><option>Planet</option><option>Moon</option><option>Custom object</option></select></div>
<div class="grid">${fld(`c-mass`,`Mass (kg)`,`1e15`)}${fld(`c-rad`,`Radius (km)`,`5`)}</div>
<div class="grid"><div class="field"><label for="c-par">Parent</label><select id="c-par" style="${css}"></select></div>${fld(`c-col`,`Colour`,`#b0a090`,`type="color"`)}</div>
<div class="grid">${fld(`c-dist`,`Distance (AU)`,`1.5`)}${fld(`c-ph`,`Phase (deg)`,`90`)}</div>
<label class="switch"><input type="checkbox" id="c-grav" checked><span class="switch-track"></span><span class="switch-label">Affected by gravity</span></label>
<label class="switch"><input type="checkbox" id="c-col2" checked><span class="switch-track"></span><span class="switch-label">Can collide</span></label>
<details><summary class="field-help" style="cursor:pointer">Advanced: exact position and velocity</summary><div class="grid">${fld(`c-x`,`X (km)`,``)}${fld(`c-y`,`Y (km)`,``)}${fld(`c-z`,`Z (km)`,``)}${fld(`c-vx`,`Vx (km/s)`,``)}${fld(`c-vy`,`Vy (km/s)`,``)}${fld(`c-vz`,`Vz (km/s)`,``)}</div><p class="field-help">Leave empty to use a circular orbit at the distance and phase above. Values are absolute (Sun-centred coordinates).</p></details>
<div class="row"><button class="btn btn-primary" id="c-make" type="button">Create</button></div>
<h3 style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)">Edit selected</h3>
<div class="grid">${fld(`e-mass`,`Mass (kg)`,``)}${fld(`e-rad`,`Radius (km)`,``)}</div><div class="row"><button class="btn" id="e-apply" type="button">Apply</button></div>
<h3 style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)">Experiment file</h3>
<div class="row"><button class="btn" id="f-save" type="button">Save JSON</button><button class="btn" id="f-load" type="button">Load JSON</button><button class="btn" id="f-reset" type="button">Reset simulation</button></div><input type="file" id="f-file" accept=".json,application/json" hidden>
<p class="field-help">Changing an initial-condition slider or resetting restarts the simulation and removes objects you created; save a file first to keep them.</p></div>`;
const data=[...host.querySelectorAll(`details`)].find(d=>d.textContent.startsWith(`Data`));host.insertBefore(sec,data||null);
function $(i){return document.getElementById(i)}
const HELP={camera:`Drags rotate the camera. Click an object to select it.`,position:`Hold an object and drag to move it; it keeps its old velocity on release. Drop it onto another object to collide with it.`,throw:`Hold, drag and release quickly to throw. The arrow shows the throw direction and speed. Throw or drop it onto another object to collide with it.`,velocity:`Hold an object and drag an arrow from it. Arrow length of 25% of its parent distance equals circular speed.`,place:`Click empty space to place the object below on a circular orbit, or click and drag to give it a start velocity.`};
$(`d-help`).textContent=HELP.camera;
$(`d-mode`).onchange=e=>{MODE.mode=e.target.value;$(`d-help`).textContent=HELP[MODE.mode];canvas.style.cursor=MODE.mode===`camera`?``:`crosshair`};$(`d-plane`).onchange=e=>MODE.plane=e.target.value;
let psig=``;const fillParents=()=>{const act=sm.getActiveBodies(),g=act.map(b=>b.id).join();if(g===psig)return;psig=g;const el=$(`c-par`),cur=el.value;el.innerHTML=act.map(b=>`<option value="${b.id}">${b.name}</option>`).join(``);el.value=act.some(b=>b.id===cur)?cur:`sun`};
sim.onFrame(()=>{fillParents();const b=sm.getBody(sm.state.selectedBodyId);const on=!!(b&&b.active);for(const i of[`d-reset-obj`,`d-dup`,`d-del`,`e-apply`])$(i).disabled=!on;$(`d-undo`).disabled=!hist.length});
function readForm(){const n=i=>$(i).value.trim(),f=i=>n(i)===``?NaN:Number(n(i)),pr=sm.getBody($(`c-par`).value);
 const sp={name:n(`c-name`),kind:$(`c-kind`).value,type:$(`c-kind`).value===`Moon`?`moon`:`planet`,mass:f(`c-mass`),radius:f(`c-rad`),parentId:$(`c-par`).value,color:parseInt($(`c-col`).value.slice(1),16)||11579568,gravity:$(`c-grav`).checked,collidable:$(`c-col2`).checked};
 const adv=[`c-x`,`c-y`,`c-z`,`c-vx`,`c-vy`,`c-vz`].map(i=>n(i));
 if(adv.some(v=>v!==``)){if(adv.some(v=>v===``)){const m=`Fill all six position and velocity fields, or leave them all empty.`;$(`d-msg`).textContent=m;note(`WARNING`,`Incomplete vectors`,m);return null}sp.pos=adv.slice(0,3).map(Number);sp.vel=adv.slice(3).map(Number)}
 else if(pr){const d=f(`c-dist`)*AU,a=Number($(`c-ph`).value)*Math.PI/180;if(!(d>0)||!Number.isFinite(a)){const m=`Distance must be greater than 0 and phase must be a number.`;$(`d-msg`).textContent=m;note(`WARNING`,`Invalid orbit`,m);return null}
  const rel=new K(Math.cos(a)*d,0,-Math.sin(a)*d),t=new K(-Math.sin(a),0,-Math.cos(a)),v=Math.sqrt(G*(pr.mass+(sp.mass||0))/d);sp.pos=rel.add(pr.position).toArray();sp.vel=t.multiplyScalar(v).add(pr.velocity).toArray()}
 else{sp.pos=[NaN,NaN,NaN];sp.vel=[NaN,NaN,NaN]}return sp}
$(`c-make`).onclick=()=>{const sp=readForm();if(!sp)return;const b=create(sp);if(b){$(`d-msg`).textContent=`${b.name} created.`;sim.selectBody(b.id)}};
$(`d-undo`).onclick=()=>{const h=hist.pop();if(!h)return;const b=ph.byId.get(h.id);if(!b)return;if(h.type===`create`){remove(b);$(`d-msg`).textContent=`Creation undone.`}else{b.position.fromArray(h.pos);b.velocity.fromArray(h.vel);settle(b);$(`d-msg`).textContent=`${b.name} restored to its previous position and velocity.`}};
$(`d-reset-obj`).onclick=()=>{const b=sm.getBody(sm.state.selectedBodyId),x=b&&snap.get(b.id);if(!b||!x)return;hist.push({type:`move`,id:b.id,...grab(b)});b.position.fromArray(x.pos);b.velocity.fromArray(x.vel);settle(b);$(`d-msg`).textContent=`${b.name} reset to its starting state.`};
$(`d-del`).onclick=()=>{const b=sm.getBody(sm.state.selectedBodyId);if(!b)return;if(b.custom){remove(b);$(`d-msg`).textContent=`Object deleted.`}else if(F[`${b.id}.enabled`]&&b.id!==`moon`){sim.setParam(`${b.id}.enabled`,!1);$(`d-msg`).textContent=`${b.name} disabled (it can be enabled again in the sidebar).`}else{$(`d-msg`).textContent=`${b.name} is a core body and cannot be deleted.`}};
$(`d-dup`).onclick=()=>{const b=sm.getBody(sm.state.selectedBodyId),pr=b&&parentOf(b);if(!b||!pr){$(`d-msg`).textContent=`Select an object that orbits a parent to duplicate it.`;return}
 const ang=6*Math.PI/180,rot=v=>{const x=v.x*Math.cos(ang)+v.z*Math.sin(ang),z=-v.x*Math.sin(ang)+v.z*Math.cos(ang);return new K(x,v.y,z)};
 const rel=rot(b.position.clone().sub(pr.position)),vr=rot(b.velocity.clone().sub(pr.velocity));const nb=create({name:`${b.name} copy`,kind:`Custom object`,type:b.type===`moon`?`moon`:`planet`,mass:b.mass,radius:b.radius,parentId:pr.id,color:b.config.color??11579568,gravity:b.affectedByGravity,collidable:b.collidable,pos:rel.add(pr.position).toArray(),vel:vr.add(pr.velocity).toArray()});if(nb)$(`d-msg`).textContent=`${nb.name} created 6 degrees further along the orbit.`};
$(`e-apply`).onclick=()=>{const b=sm.getBody(sm.state.selectedBodyId);if(!b)return;const m=$(`e-mass`).value.trim(),r=$(`e-rad`).value.trim();try{if(m!==``){const v=Number(m);if(!(v>0)||!Number.isFinite(v)||v>1e32)throw Error(`Mass must be between 0 and 1e32 kg`);ph.setBodyMass(b.id,v);b.setup.mass=v}
 if(r!==``){const v=Number(r);if(!(v>0)||!Number.isFinite(v)||v>1e6)throw Error(`Radius must be between 0 and 1,000,000 km`);ph.setBodyRadius(b.id,v);b.setup.radius=v;b.syncVisualSize?.()}$(`d-msg`).textContent=`${b.name} updated.`}catch(x){$(`d-msg`).textContent=x.message;note(`WARNING`,`Invalid value`,x.message)}};
$(`f-reset`).onclick=()=>sim.resetSimulation();
$(`f-save`).onclick=()=>{const doc={format:`cosmic-sandbox-experiment`,version:1,note:`Simulation time is not a calendar date.`,mode:sm.state.physicsMode,timeScale:sm.state.timeScale,simulationTimeSeconds:ph.clock.simulationTime,params:{...sm.state.params},collisionSettings:sim.collisionSettings?.()??null,collisionLog:sim.collisionLog??[],bodies:ph.bodies.map(b=>({id:b.id,name:b.name,custom:!!b.custom,active:b.active,massKg:b.mass,radiusKm:b.radius,parentId:b.parentId,kind:b.config.classLabel,color:b.config.color,gravity:b.affectedByGravity,collidable:b.collidable,positionKm:b.position.toArray(),velocityKmS:b.velocity.toArray()}))};
 const a=document.createElement(`a`);a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:`application/json`}));a.download=`cosmic-sandbox-experiment-${new Date().toISOString().slice(0,19).replace(/[:T]/g,`-`)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2e3);$(`d-msg`).textContent=`Experiment saved (${doc.bodies.length} bodies).`};
$(`f-load`).onclick=()=>$(`f-file`).click();
$(`f-file`).onchange=async e=>{const f=e.target.files[0];e.target.value=``;if(!f)return;try{if(f.size>5e6)throw Error(`File is too large`);const d=JSON.parse(await f.text());loadDoc(d);$(`d-msg`).textContent=`Experiment loaded from ${f.name}.`}catch(x){$(`d-msg`).textContent=`Could not load: ${x.message}`;note(`WARNING`,`Load failed`,x.message)}};
function loadDoc(d){if(!d||d.format!==`cosmic-sandbox-experiment`||d.version!==1||!Array.isArray(d.bodies))throw Error(`Not a Cosmic Sandbox experiment file (version 1)`);
 const fin=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);for(const b of d.bodies)if(!fin(b.positionKm)||!fin(b.velocityKmS)||typeof b.id!==`string`)throw Error(`Invalid body data`);
 if(d.mode&&(d.mode===`educational`||d.mode===`physics`))sim.setPhysicsMode(d.mode);
 for(const[k,v]of Object.entries(d.params||{}))if(F[k])try{sim.setParam(k,v)}catch(x){}
 for(const b of d.bodies.filter(x=>x.custom)){const pr=ph.byId.get(b.parentId);if(!pr)continue;create({name:b.name,kind:`Custom object`,type:b.kind&&/moon/i.test(b.kind)?`moon`:`planet`,mass:b.massKg,radius:b.radiusKm,parentId:b.parentId,color:b.color??11579568,gravity:b.gravity,collidable:b.collidable,pos:b.positionKm,vel:b.velocityKmS})}
 const cs=d.bodies.filter(x=>x.custom);let i=0;for(const b of ph.bodies.filter(x=>x.custom)){const src=cs[i++];if(src){b.position.fromArray(src.positionKm);b.velocity.fromArray(src.velocityKmS)}}
 for(const b of d.bodies.filter(x=>!x.custom)){const t=ph.byId.get(b.id);if(t&&t.active){t.position.fromArray(b.positionKm);t.velocity.fromArray(b.velocityKmS)}}
 if(d.collisionSettings)sim.collisionApply?.(d.collisionSettings);if(Number.isFinite(d.simulationTimeSeconds))ph.clock.simulationTime=d.simulationTimeSeconds;for(const b of ph.bodies)b.syncPrevious();ph.orbits.reset();ph.energy.rebaseline();ph.analysisTick();sim.trailRenderer.clear(null,ph.clock.simulationTime);takeSnap()}
sim.interact={MODE,create,remove,hist,loadDoc,readForm};
window.addEventListener(`pagehide`,()=>{ag.dispose();arrow.material.dispose()})}
