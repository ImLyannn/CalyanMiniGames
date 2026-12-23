'use strict';
/*
 * Collision detection on the drawn or physical radii, realistic response model (impact angle, hit-and-run, partial and catastrophic disruption, airburst, tidal disruption), classic modes, explosion effects, events panel, impactor launcher.
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function COLLIDE(sim){
const ph=sim.physics,sm=sim.stateManager,scene=sim.sceneManager.scene,I=sim.interact,G=66743e-24,stage=document.getElementById(`stage`);
const reduce=matchMedia(`(prefers-reduced-motion: reduce)`).matches;
const S={mode:`realistic`,contact:`drawing`,airburst:!0,tidal:!0,e:.5,frag:10,q:1e5,particles:!reduce,shake:!reduce,cap:200};
const log=[],queue=[],orig=new Map(),deact=new Set(),grace=new Map(),rp=new Map();sim.collisionLog=log;let seq=0,fseq=0;
sim.collisionSettings=()=>({...S});sim.collisionApply=o=>{for(const k of[`mode`,`contact`,`airburst`,`tidal`,`e`,`frag`,`q`,`particles`,`shake`])if(o&&k in o&&typeof o[k]==typeof S[k])S[k]=o[k];sync()};
const note=(level,title,message)=>{try{window.cosmic.ui.notifications.notify({level,title,message,key:`col:${title}`,cooldownMs:0})}catch(e){}};
const rng=sd=>()=>{sd|=0;sd=sd+1831565813|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// ---------- visual effects (pooled; hard limits on particles and active effects)
const SOFT=(()=>{const c=document.createElement(`canvas`);c.width=c.height=64;const g=c.getContext(`2d`),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,`rgba(255,255,255,1)`);gr.addColorStop(.35,`rgba(255,255,255,.55)`);gr.addColorStop(1,`rgba(255,255,255,0)`);g.fillStyle=gr;g.fillRect(0,0,64,64);const t=new Aa(c);t.colorSpace=Ct;return t})();
const FX=[],MAXFX=4;const mk=()=>{const fg=new fi();fg.setAttribute(`position`,new ei(3,3));const fm=new Sa({map:SOFT,color:16775392,size:260,sizeAttenuation:!1,transparent:!0,depthWrite:!1,depthTest:!1,blending:2}),flash=new Da(fg,fm);
 const N=320,dg=new fi();dg.setAttribute(`position`,new ei(N*3,3));const dm=new Sa({map:SOFT,color:16757605,size:8,sizeAttenuation:!1,transparent:!0,depthWrite:!1,depthTest:!1,blending:2}),deb=new Da(dg,dm);
 const rp=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;rp.push(Math.cos(a),0,Math.sin(a))}const rg=new fi();rg.setAttribute(`position`,new ei(rp,3));const rm=new la({color:16764057,transparent:!0,depthWrite:!1,depthTest:!1}),ring=new _a(rg,rm);
 const el=document.createElement(`div`);el.className=`label is-selected`;el.style.display=`none`;stage.appendChild(el);
 for(const o of[flash,deb,ring]){o.frustumCulled=!1;o.visible=!1;scene.add(o)}return{flash,deb,ring,fm,dm,rm,el,N,vel:new Float32Array(N*3),t:1e9,dur:3,life:0,pos:new K(),sc:1,n:0,geos:[fg,dg,rg]}};
let shakeT=0,shakeA=0,shakeD=.5,off=new K();
function fx(pos,ref,kind,text,dirHint,sv){sv=Math.min(1,Math.max(0,sv??.4));let e=FX.find(x=>x.t>=x.dur);if(!e){if(FX.length<MAXFX){e=mk();FX.push(e)}else e=FX.reduce((a,b)=>a.t>b.t?a:b)}
 e.t=0;e.s=sv;e.dur=2.5+3.5*sv;e.pos.copy(pos);e.ref=ref;e.maxFlash=140+420*sv;e.fireDur=.8+1.8*sv;e.ringR=ref*(.8+6*sv*sv);e.ringDur=1+1.4*sv;
 e.n=S.particles?Math.min(e.N,Math.round((40+280*sv)*(kind===`bounce`?.5:kind===`airburst`?.3:1))):0;e.kind=kind;e.dm.size=6+4*sv;
 const r=rng(Math.floor(performance.now())),a=e.deb.geometry.attributes.position.array;
 for(let i=0;i<e.n;i++){let x=r()*2-1,y=r()*2-1,z=r()*2-1;const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;if(dirHint&&kind===`impact`){x+=dirHint.x*1.2;y+=dirHint.y*1.2;z+=dirHint.z*1.2}const sp=ref*(.6+r()*(1.2+2.4*sv));e.vel[i*3]=x*sp;e.vel[i*3+1]=y*sp;e.vel[i*3+2]=z*sp;a[i*3]=pos.x;a[i*3+1]=pos.y;a[i*3+2]=pos.z}
 e.deb.geometry.setDrawRange(0,e.n);e.deb.geometry.attributes.position.needsUpdate=!0;e.flash.geometry.attributes.position.array.set([pos.x,pos.y,pos.z]);e.flash.geometry.attributes.position.needsUpdate=!0;
 e.flash.visible=!0;e.deb.visible=e.n>0;e.ring.visible=kind!==`bounce`;e.ring.position.copy(pos);e.el.textContent=text;e.el.style.display=``;
 if(S.shake){shakeD=.3+.9*sv;shakeT=shakeD;shakeA=Math.min(1.2,(.05+.9*sv)*Math.min(2,ref/1.5))}}
let lastT=performance.now();const tmp=new K();
sim.onFrame(()=>{const now=performance.now(),dt=Math.min(.1,(now-lastT)/1e3);lastT=now;const c=sim.cameraManager.camera,W=sim.sceneManager.width,H=sim.sceneManager.height;
 for(const e of FX){if(e.t>=e.dur)continue;e.t+=dt;const u=e.t/e.dur;if(u>=1){e.flash.visible=e.deb.visible=e.ring.visible=!1;e.el.style.display=`none`;continue}
  const g=Math.min(1,e.t/e.fireDur);e.fm.size=40+(e.maxFlash-40)*Math.sqrt(g);e.fm.opacity=Math.max(0,1-g)**1.1;e.fm.color.setHex(g<.2?16777200:g<.55?16746496:11870208);e.flash.visible=g<1;
  const a=e.deb.geometry.attributes.position.array;for(let i=0;i<e.n;i++){a[i*3]+=e.vel[i*3]*dt;a[i*3+1]+=e.vel[i*3+1]*dt;a[i*3+2]+=e.vel[i*3+2]*dt}e.deb.geometry.attributes.position.needsUpdate=!0;e.dm.opacity=Math.max(0,1-u)**1.1;
  const q=Math.min(1,e.t/e.ringDur),rr=e.ref*.6+(e.ringR-e.ref*.6)*(1-(1-q)*(1-q));e.ring.scale.setScalar(rr);e.rm.opacity=Math.max(0,.9*(1-q));e.ring.visible=e.kind!==`bounce`&&q<1;
  tmp.copy(e.pos).project(c);if(tmp.z>1||Math.abs(tmp.x)>1.1||Math.abs(tmp.y)>1.1)e.el.style.opacity=0;else{e.el.style.opacity=Math.max(0,1-u*u);e.el.style.transform=`translate(${(tmp.x*.5+.5)*W}px,${(-tmp.y*.5+.5)*H}px) translate(-50%,-160%)`}}
 c.position.sub(off);off.set(0,0,0);if(shakeT>0){shakeT-=dt;const k=Math.max(0,shakeT/shakeD)*shakeA;off.set((Math.random()-.5)*k,(Math.random()-.5)*k,(Math.random()-.5)*k);c.position.add(off)}
 // fragments become collidable again once they no longer overlap anything
 if(grace.size)for(const[id,g]of[...grace]){const b=ph.byId.get(id);if(!b){grace.delete(id);continue}if(ph.clock.simulationTime<g)continue;let free=!0;for(const o of ph.activeBodies)if(o!==b&&o.collidable&&(S.contact===`drawing`?o.group.position.distanceTo(b.group.position)<=(CR(o)+CR(b))*1.05:o.position.distanceTo(b.position)<=(o.radius+b.radius)*1.05)){free=!1;break}if(free){b.collidable=!0;grace.delete(id)}}
 for(const id of pend.splice(0)){const k=`${id}.enabled`;if(F[k]&&sm.state.params[k])try{sim.setParam(k,!1)}catch(x){}}});
const pend=[],dpairs=new Map(),prevVis=new Map();
function scan(){const act=ph.activeBodies,found=[];if(S.contact!==`drawing`){dpairs.clear();prevVis.clear();return found}
 for(let i=0;i<act.length;i++){const a=act[i];if(!a.collidable||a.held)continue;for(let j=i+1;j<act.length;j++){const b=act[j];if(!b.collidable||b.held)continue;
  if(related(a,b))continue;const key=a.id<b.id?`${a.id}|${b.id}`:`${b.id}|${a.id}`,R=CR(a)+CR(b),pa=a.group.position,pb=b.group.position,qa=prevVis.get(a.id),qb=prevVis.get(b.id),d=pa.distanceTo(pb);let dm=d;
  if(qa&&qb){const rx=qb.x-qa.x,ry=qb.y-qa.y,rz=qb.z-qa.z,dx=pb.x-pa.x-rx,dy=pb.y-pa.y-ry,dz=pb.z-pa.z-rz,l2=dx*dx+dy*dy+dz*dz,t=l2>0?Math.min(1,Math.max(0,-(rx*dx+ry*dy+rz*dz)/l2)):1;dm=Math.min(d,Math.hypot(rx+dx*t,ry+dy*t,rz+dz*t))}
  const on=dpairs.has(key);if(dm<=R&&!on){dpairs.set(key,1);found.push({type:`start`,aId:a.id,bId:b.id,time:ph.clock.simulationTime,distance:d,sumRadius:R,relativeSpeed:a.velocity.distanceTo(b.velocity),drawing:!0,beta:Math.min(1,dm/R)})}else if(on&&d>R*1.1)dpairs.delete(key)}}
 for(const b of act){const v=prevVis.get(b.id);if(v)v.copy(b.group.position);else prevVis.set(b.id,b.group.position.clone())}return found}
sim.onFrame(()=>{for(const ev of scan()){const a=ph.byId.get(ev.aId),b=ph.byId.get(ev.bId);if(!a||!b||!a.active||!b.active)continue;try{respond(a,b,ev)}catch(x){console.error(`Collision response failed`,x);note(`WARNING`,`Collision response failed`,String(x.message||x))}}});
// ---------- physics responses
const J=(m,v)=>.5*m*(v*1e3)**2;
function remove(b,heir){for(const c of ph.bodies)if(c.parentId===b.id){if(!rp.has(c.id))rp.set(c.id,c.parentId);c.parentId=heir.id;for(const o of sim.orbitRenderer.orbits)if(o.body===c)o.parent=heir;for(const o of sim.trailRenderer.trails)if(o.body===c)o.parent=heir}
 if(b.custom){I.remove(b);return}
 b.active=!1;b.setActive(!1);const i=ph.activeBodies.indexOf(b);if(i>=0)ph.activeBodies.splice(i,1);ph.collisions.forget(b,ph.bodies);deact.add(b.id);pend.push(b.id)}
function track(b){if(!orig.has(b.id))orig.set(b.id,{m:b.mass,r:b.radius})}
function merge(a,b){const big=a.mass>=b.mass?a:b,sm2=big===a?b:a,M=a.mass+b.mass,v=a.velocity.clone().multiplyScalar(a.mass).addScaledVector(b.velocity,b.mass).divideScalar(M),p=a.position.clone().multiplyScalar(a.mass).addScaledVector(b.position,b.mass).divideScalar(M);
 track(big);big.mass=M;big.radius=Math.cbrt(a.radius**3+b.radius**3);big.velocity.copy(v);big.position.copy(p);big.syncPrevious();big.syncVisualSize();remove(sm2,big);return{big,small:sm2,M,v,out:`${sm2.name} merged into ${big.name} (mass ${M.toExponential(3)} kg, radius ${big.radius.toFixed(1)} km)`,after:M*v.length()}}
function bounce(a,b,ev){const M=a.mass+b.mass,R=a.radius+b.radius,dt=ph.clock.fixedTimestep;
 if(ev.drawing){const d=b.position.clone().sub(a.position),dk=d.length(),n=dk>0?d.clone().divideScalar(dk):new K(1,0,0),vn=a.velocity.clone().sub(b.velocity).dot(n);if(vn<=0)return{out:`Bodies were already separating; no response`,skip:!0};
  const j=(1+S.e)*vn/(1/a.mass+1/b.mass);a.velocity.addScaledVector(n,-j/a.mass);b.velocity.addScaledVector(n,j/b.mass);const dv=a.group.position.distanceTo(b.group.position),need=CR(a)+CR(b);
  if(dv>0&&dv<need){const push=dk*(need/dv)*1.02-dk;a.position.addScaledVector(n,-push*b.mass/M);b.position.addScaledVector(n,push*a.mass/M)}a.syncPrevious();b.syncPrevious();
  return{out:`Bounced (restitution ${S.e.toFixed(2)}); ${(.5*(a.mass*b.mass/M)*(1-S.e*S.e)*(vn*1e3)**2).toExponential(2)} J dissipated`,after:null}}
 // find the moment of first contact inside the step (fast bodies can pass each other within one step)
 const r0=b.previousPosition.clone().sub(a.previousPosition),dd=b.position.clone().sub(a.position).sub(r0),A=dd.lengthSq(),B2=2*r0.dot(dd),C=r0.lengthSq()-R*R;let tc=0;
 if(C>0&&A>0){const disc=B2*B2-4*A*C;tc=disc>=0?(-B2-Math.sqrt(disc))/(2*A):-B2/(2*A)}tc=Math.min(1,Math.max(0,tc));
 const pa=a.previousPosition.clone().lerp(a.position,tc),pb=b.previousPosition.clone().lerp(b.position,tc),d=pb.clone().sub(pa),dist=d.length(),n=dist>0?d.clone().divideScalar(dist):new K(1,0,0),vn=a.velocity.clone().sub(b.velocity).dot(n);
 if(vn<=0)return{out:`Bodies were already separating; no response`,skip:!0};
 const j=(1+S.e)*vn/(1/a.mass+1/b.mass);a.velocity.addScaledVector(n,-j/a.mass);b.velocity.addScaledVector(n,j/b.mass);
 a.position.copy(pa).addScaledVector(a.velocity,(1-tc)*dt);b.position.copy(pb).addScaledVector(b.velocity,(1-tc)*dt);
 const d2=b.position.clone().sub(a.position),ov=R-d2.length();if(ov>0){const n2=d2.length()>0?d2.normalize():n;a.position.addScaledVector(n2,-ov*b.mass/M);b.position.addScaledVector(n2,ov*a.mass/M)}
 a.syncPrevious();b.syncPrevious();
 return{out:`Bounced (restitution ${S.e.toFixed(2)}); ${(.5*(a.mass*b.mass/M)*(1-S.e*S.e)*(vn*1e3)**2).toExponential(2)} J dissipated`,after:null}}
function fragment(a,b,ev,Kcom,lr){const big=a.mass>=b.mass?a:b,M=a.mass+b.mass,n=Math.max(3,Math.min(S.frag,S.cap-ph.bodies.length+2));if(n<3)return null;
 const r=rng(Math.floor(ev.time)+7),com=a.position.clone().multiplyScalar(a.mass).addScaledVector(b.position,b.mass).divideScalar(M),V=a.velocity.clone().multiplyScalar(a.mass).addScaledVector(b.velocity,b.mass).divideScalar(M);
 const w=Array.from({length:n},()=>.15+r()**2),W=w.reduce((x,y)=>x+y,0),ms=lr>0?(()=>{const q=w.slice(1),Q2=q.reduce((x,y)=>x+y,0);return[lr*M,...q.map(x=>(1-lr)*M*x/Q2)]})():w.map(x=>M*x/W),rho=M/(4/3*Math.PI*(a.radius**3+b.radius**3)),rs=ms.map(m=>Math.cbrt(3*m/(4*Math.PI*rho)));
 const ph0=r()*6.28,dirs=[];for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,rr=Math.sqrt(1-y*y),t=i*2.399963+ph0;dirs.push(new K(Math.cos(t)*rr+(r()-.5)*.2,y+(r()-.5)*.2,Math.sin(t)*rr+(r()-.5)*.2).normalize())}
 const u=dirs.map(d=>d.clone());const Pm=u.reduce((p,x,i)=>p.addScaledVector(x,ms[i]),new K()).divideScalar(M);for(const x of u)x.sub(Pm);
 const Kraw=u.reduce((k,x,i)=>k+.5*ms[i]*x.lengthSq(),0)*1e6,Kt=.5*Kcom,sc=Kraw>0?Math.sqrt(Kt/Kraw):0;for(const x of u)x.multiplyScalar(sc);
 const R=Math.max((a.radius+b.radius)*1.05,2.2*Math.max(...rs)*Math.cbrt(n)),par=ph.byId.get(big.parentId)?.active?big.parentId:`sun`,col=big.config.color??11579568;
 const made=[];for(let i=0;i<n;i++){const f=I.create({name:`${big.name} fragment ${++fseq}`,kind:`Fragment`,label:`Collision fragment (simulation)`,type:`planet`,mass:ms[i],radius:rs[i],parentId:par,color:col,gravity:!0,collidable:!0,pos:com.clone().addScaledVector(dirs[i],R).toArray(),vel:V.clone().add(u[i]).toArray(),noHistory:!0,quiet:!0});if(f){f.config.fragment=!0;f.collidable=!1;grace.set(f.id,ph.clock.simulationTime+ph.clock.fixedTimestep*10);made.push(f)}}
 if(made.length<3){for(const f of made)I.remove(f);return null}
 const mSum=made.reduce((x,f)=>x+f.mass,0),Pa=made.reduce((p,f)=>p.addScaledVector(f.velocity,f.mass),new K());
 const heir=made.reduce((x,y)=>x.mass>y.mass?x:y);track(a);track(b);remove(a,heir);remove(b,heir);
 return{out:`Fragmented into ${made.length} pieces (largest ${(heir.mass/M*100).toFixed(0)}% of the mass); about ${(Kt/Kcom*100).toFixed(0)}% of the collision energy became fragment motion, the rest dissipated`,after:Pa.length(),M:mSum,heir}}
const ATM={earth:{P:1e5,g:9.81,r0:1.2,H:8500},venus:{P:9.2e6,g:8.87,r0:65,H:15900},mars:{P:610,g:3.71,r0:.02,H:11100},titan:{P:1.47e5,g:1.35,r0:5.3,H:21000}},GAS=new Set([`jupiter`,`saturn`,`uranus`,`neptune`]);
// impact parameter as a fraction of the contact distance: 0 = head-on, 1 = grazing
function geoBeta(a,b,ev){const r=b.position.clone().sub(a.position),v=b.velocity.clone().sub(a.velocity),sp=v.length();if(!(sp>1e-9))return 0;const bp=r.cross(v).length()/sp,R=ev.drawing?(CR(a)+CR(b))/ph.modeConfig.visualOrbitScale.planet:a.radius+b.radius;return Math.min(1,bp/R)}
function spawnDebris(src,mass,n,speed,ev){const r=rng(Math.floor(ev.time)+23),rho=src.mass/(4/3*Math.PI*src.radius**3),w=Array.from({length:n},()=>.2+r()**2),W=w.reduce((x,y)=>x+y,0),ms=w.map(x=>mass*x/W),rs=ms.map(m=>Math.cbrt(3*m/(4*Math.PI*rho)));
 const dirs=ms.map(()=>new K(r()*2-1,r()*2-1,r()*2-1).normalize());let u=dirs.map(d=>d.clone().multiplyScalar(speed*(.4+r()*.8)));const Pm=u.reduce((p,x,i)=>p.addScaledVector(x,ms[i]),new K()).divideScalar(mass);u=u.map(x=>x.sub(Pm));
 const par=ph.byId.get(src.parentId)?.active?src.parentId:`sun`,col=src.config.color??11579568,made=[];
 for(let i=0;i<n;i++){const f=I.create({name:`${src.name} debris ${++fseq}`,kind:`Fragment`,label:`Collision fragment (simulation)`,type:`planet`,mass:ms[i],radius:rs[i],parentId:par,color:col,gravity:!0,collidable:!0,pos:src.position.clone().addScaledVector(dirs[i],src.radius*(1.2+r()*.6)+rs[i]).toArray(),vel:src.velocity.clone().add(u[i]).toArray(),noHistory:!0,quiet:!0});if(f){f.config.fragment=!0;f.collidable=!1;grace.set(f.id,ph.clock.simulationTime+ph.clock.fixedTimestep*10);made.push(f)}}
 return made}
function hitrun(tgt,prj,ev,Qr,vesc,ang){const M=tgt.mass+prj.mass,d=prj.position.clone().sub(tgt.position),dl=d.length(),n=dl>0?d.clone().divideScalar(dl):new K(1,0,0),vn=tgt.velocity.clone().sub(prj.velocity).dot(n);
 if(vn>0){const e=Math.min(.5,S.e),j=(1+e)*vn/(1/tgt.mass+1/prj.mass);tgt.velocity.addScaledVector(n,-j/tgt.mass);prj.velocity.addScaledVector(n,j/prj.mass)}
 const fp=Math.min(.9,Math.max(.02,.05+.8*Qr)),nd=Math.min(5,Math.max(2,S.frag>>1));let txt=`Hit-and-run at ${ang} degrees: both bodies survive`;
 if(S.cap-ph.bodies.length>nd+1){track(prj);const dm=fp*prj.mass;prj.mass-=dm;prj.radius*=Math.cbrt(1-fp);prj.syncVisualSize();spawnDebris(prj,dm,nd,vesc,ev);txt+=`; ${prj.name} lost ${(fp*100).toFixed(0)}% of its mass as debris`}
 if(ev.drawing){const dv=tgt.group.position.distanceTo(prj.group.position),need=CR(tgt)+CR(prj);if(dv>0&&dv<need){const push=dl*(need/dv)*1.02-dl;tgt.position.addScaledVector(n,-push*prj.mass/M);prj.position.addScaledVector(n,push*tgt.mass/M)}}
 else{const ov=tgt.radius+prj.radius-dl;if(ov>0){tgt.position.addScaledVector(n,-ov*prj.mass/M);prj.position.addScaledVector(n,ov*tgt.mass/M)}}
 tgt.syncPrevious();prj.syncPrevious();return{out:txt,after:null}}
function erode(tgt,prj,ev,Kn,f,vesc){const M=tgt.mass+prj.mass,Md=(1-f)*M,Mr=f*M,n=Math.max(2,Math.min(8,S.frag>>1));if(S.cap-ph.bodies.length<n+1)return null;
 const r=rng(Math.floor(ev.time)+11),V=tgt.velocity.clone().multiplyScalar(tgt.mass).addScaledVector(prj.velocity,prj.mass).divideScalar(M),C=tgt.position.clone().multiplyScalar(tgt.mass).addScaledVector(prj.position,prj.mass).divideScalar(M);
 const w=Array.from({length:n},()=>.2+r()**2),W=w.reduce((x,y)=>x+y,0),ms=w.map(x=>Md*x/W),rho=M/(4/3*Math.PI*(tgt.radius**3+prj.radius**3)),rs=ms.map(m=>Math.cbrt(3*m/(4*Math.PI*rho))),Rr=Math.cbrt(3*Mr/(4*Math.PI*rho));
 const nrm=prj.position.clone().sub(tgt.position);if(nrm.length()>0)nrm.normalize();else nrm.set(1,0,0);
 const dirs=ms.map(()=>new K(r()*2-1,r()*2-1,r()*2-1).normalize().addScaledVector(nrm,.9).normalize());
 let u=dirs.map(d=>d.clone().multiplyScalar(vesc*(.4+r()*1.1)));const Ke=u.reduce((k,x,i)=>k+.5*ms[i]*x.lengthSq(),0)*1e6,cap=.5*Kn;if(Ke>cap&&Ke>0){const q=Math.sqrt(cap/Ke);u=u.map(x=>x.multiplyScalar(q))}
 const pos=dirs.map((d,i)=>C.clone().addScaledVector(d,Rr*1.15+rs[i]*1.2)),Pd=u.reduce((p,x,i)=>p.addScaledVector(x,ms[i]),new K()),Cd=pos.reduce((p,x,i)=>p.addScaledVector(x,ms[i]),new K());
 const vr=V.clone().sub(Pd.clone().divideScalar(Mr)),cr=C.clone().multiplyScalar(M).sub(Cd).divideScalar(Mr),par=ph.byId.get(tgt.parentId)?.active?tgt.parentId:`sun`,col=tgt.config.color??11579568,made=[];
 for(let i=0;i<n;i++){const fg=I.create({name:`${tgt.name} debris ${++fseq}`,kind:`Fragment`,label:`Collision fragment (simulation)`,type:`planet`,mass:ms[i],radius:rs[i],parentId:par,color:col,gravity:!0,collidable:!0,pos:pos[i].toArray(),vel:V.clone().add(u[i]).toArray(),noHistory:!0,quiet:!0});if(fg){fg.config.fragment=!0;fg.collidable=!1;grace.set(fg.id,ph.clock.simulationTime+ph.clock.fixedTimestep*10);made.push(fg)}}
 const Pa=made.reduce((p,x)=>p.addScaledVector(x.velocity,x.mass),new K()).addScaledVector(vr,Mr);
 track(tgt);tgt.mass=Mr;tgt.radius=Rr;tgt.velocity.copy(vr);tgt.position.copy(cr);tgt.syncPrevious();tgt.syncVisualSize();remove(prj,tgt);
 return{out:`Partial disruption: ${tgt.name} keeps ${(f*100).toFixed(1)}% of the combined mass and throws off ${made.length} fragments (${((1-f)*100).toFixed(1)}%)`,after:Pa.length()}}
function realistic(a,b,ev,beta,Kn){const tgt=a.mass>=b.mass?a:b,prj=tgt===a?b:a,M=a.mass+b.mass,vrel=a.velocity.distanceTo(b.velocity),Rc=Math.cbrt(a.radius**3+b.radius**3),vesc=Math.sqrt(2*G*M/(tgt.radius+prj.radius)),Ub=.6*G*M/Rc*1e6,Qd=Math.max(S.q,Ub),Qr=Kn/M/Qd,ang=Math.round(Math.asin(Math.min(1,beta))*180/Math.PI);
 const merged=(txt,prefix,regime,kind=`impact`)=>{const r=merge(a,b);if(txt)r.out=txt;return{res:r,kind,prefix,regime}};
 if(a.config.fragment||b.config.fragment){const r=merge(a,b);r.out+=` (fragments accrete instead of breaking again)`;return{res:r,kind:`merge`,prefix:`Merger`,regime:`accretion`}}
 if(tgt.type===`star`){const r=merge(a,b);r.out+=` (the Sun absorbs bodies in every mode)`;return{res:r,kind:`impact`,prefix:`Impact`,regime:`absorbed by the star`}}
 if(S.airburst&&prj.mass<tgt.mass*1e-4){const D=2*prj.radius*1e3,rho=prj.mass/(4/3*Math.PI*prj.radius**3)/1e9;
  if(GAS.has(tgt.id))return merged(`${prj.name} was absorbed deep in the atmosphere of ${tgt.name}; no surface impact`,`Atmospheric entry`,`absorbed in a gas giant`,`airburst`);
  const at=ATM[tgt.id];if(at&&D<15*(at.P/at.g)/rho){const v=vrel*1e3,h=at.H*Math.log(Math.max(1,at.r0*v*v/5e6))/1e3;return merged(`${prj.name} (${D<1e3?D.toFixed(D<10?1:0)+` m`:(D/1e3).toFixed(1)+` km`} across) exploded in the atmosphere of ${tgt.name}; breakup begins near ${h.toFixed(0)} km altitude; no crater`,`Airburst`,`airburst`,`airburst`)}}
 if(beta>tgt.radius/(tgt.radius+prj.radius)){
  if(vrel>=1.2*vesc){const r=hitrun(tgt,prj,ev,Qr,vesc,ang);if(r.skip)return{res:r,kind:`bounce`,prefix:`Hit-and-run`,regime:`hit-and-run`};return{res:r,kind:`impact`,prefix:`Hit-and-run`,regime:`hit-and-run`}}
  return merged(`Slow grazing impact at ${ang} degrees: the bodies merged after the glancing contact`,`Graze`,`graze-and-merge`)}
 if(Qr<.01)return merged(`${prj.name} was absorbed (cratering impact at ${ang} degrees)`,`Impact`,`cratering`);
 if(Qr<1){const f=1-.5*Qr;if(1-f<.002)return merged(`${prj.name} was absorbed (cratering impact at ${ang} degrees)`,`Impact`,`cratering`);const r=erode(tgt,prj,ev,Kn,f,vesc);if(r)return{res:r,kind:`impact`,prefix:`Partial disruption`,regime:`partial disruption`};return merged(null,`Impact`,`cratering`)}
 const f=.5*Math.pow(Qr,-1.5),r=fragment(a,b,ev,Kn,f>.02?f:0);if(r)return{res:r,kind:`fragment`,prefix:`Catastrophic disruption`,regime:`catastrophic disruption`};
 const m2=merge(a,b);m2.out+=` (body limit reached, merged instead)`;return{res:m2,kind:`merge`,prefix:`Merger`,regime:`accretion`}}
// tidal disruption: a body that stays inside the Roche limit of a much heavier body for about its own free-fall time breaks apart
const tdw=new Map();let lastSimT=null;
function tidalScan(){if(!S.tidal)return;const act=ph.activeBodies,t=ph.clock.simulationTime,dt=lastSimT==null?0:Math.max(0,t-lastSimT);lastSimT=t;if(act.length<2)return;
 for(const x of[...act]){if(!x.active||x.type===`star`||x.held||x.config.fragment||!(x.mass>0)||!(x.radius>0))continue;const rx=x.mass/(4/3*Math.PI*x.radius**3);let hit=null,dR=0;
  for(const p of act){if(p===x||p.mass<100*x.mass||!(p.radius>0))continue;const d=x.position.distanceTo(p.position),rp=p.mass/(4/3*Math.PI*p.radius**3),lim=1.26*p.radius*Math.cbrt(rp/rx);if(d<lim&&d>p.radius+x.radius){hit=p;dR=lim;break}}
  if(hit){const vr=x.velocity.distanceTo(hit.velocity),tt=(tdw.get(x.id)||0)+Math.min(dt,2*dR/Math.max(vr,1e-6)),tff=Math.sqrt(3*Math.PI/(32*G*rx));if(tt>=tff){tdw.delete(x.id);try{tidalBreak(x,hit)}catch(e){console.error(e)}}else tdw.set(x.id,tt)}else tdw.delete(x.id)}}
function tidalBreak(x,p){const n=Math.max(4,Math.min(S.frag,12));if(S.cap-ph.bodies.length<n+1)return;const tm=ph.clock.simulationTime,r=rng(Math.floor(tm)+5),rho=x.mass/(4/3*Math.PI*x.radius**3),vself=Math.sqrt(G*x.mass/x.radius);
 const w=Array.from({length:n},()=>.25+r()**2),W=w.reduce((q,v)=>q+v,0),ms=w.map(q=>x.mass*q/W),rs=ms.map(m=>Math.cbrt(3*m/(4*Math.PI*rho))),axis=p.position.clone().sub(x.position).normalize();
 let u=ms.map((m,i)=>axis.clone().multiplyScalar((i-(n-1)/2)/n*vself*1.2).add(new K(r()*2-1,r()*2-1,r()*2-1).multiplyScalar(vself*.3)));const Pm=u.reduce((q,v,i)=>q.addScaledVector(v,ms[i]),new K()).divideScalar(x.mass);u=u.map(v=>v.sub(Pm));
 const par=x.parentId&&ph.byId.get(x.parentId)?.active?x.parentId:`sun`,col=x.config.color??11579568,made=[];
 for(let i=0;i<n;i++){const off=axis.clone().multiplyScalar((i-(n-1)/2)*x.radius*4.4/n).add(new K(r()-.5,r()-.5,r()-.5).multiplyScalar(x.radius*.4)),f=I.create({name:`${x.name} fragment ${++fseq}`,kind:`Fragment`,label:`Collision fragment (simulation)`,type:`planet`,mass:ms[i],radius:rs[i],parentId:par,color:col,gravity:!0,collidable:!0,pos:x.position.clone().add(off).toArray(),vel:x.velocity.clone().add(u[i]).toArray(),noHistory:!0,quiet:!0});if(f){f.config.fragment=!0;f.collidable=!1;grace.set(f.id,tm+ph.clock.fixedTimestep*10);made.push(f)}}
 if(made.length<3){for(const f of made)I.remove(f);return}
 const heir=made.reduce((q,v)=>q.mass>v.mass?q:v),Eb=.6*G*x.mass**2/x.radius*1e6,sv=Math.min(.6,Math.max(0,(Math.log10(Math.max(1,Eb))-18)/16)),lvl=sv<.3?`minor`:sv<.55?`moderate`:`major`,mt=Eb/4.184e15,mtText=mt<1e-3?`<0.001`:mt<1e4?mt.toPrecision(3):mt.toExponential(2),vis=x.group.position.clone(),ref=Math.max(.25,CR(x)),nm=x.name,pn=p.name;
 track(x);remove(x,heir);ph.energy.rebaseline();ph.orbits.reset();
 const out=`${nm} broke apart inside the Roche limit of ${pn} into ${made.length} fragments`;
 log.push({id:++seq,time:tm,timeText:bf(tm),a:nm,b:pn,massA:x.mass,massB:p.mass,relativeSpeedKmS:x.velocity.distanceTo(p.velocity),collisionEnergyJ:Eb,mode:`tidal`,contact:S.contact,result:out,severity:lvl,severityIndex:+sv.toFixed(3),tntMegatons:mt,energyText:mtText,regime:`tidal disruption`,impactAngleDeg:0});if(log.length>100)log.shift();render();
 fx(vis,ref,`fragment`,`Tidal disruption: ${nm} (${lvl}, ${mtText} Mt TNT)`,null,sv);note(`WARNING`,`Tidal disruption`,`${out}.`)}
sim.onFrame(tidalScan);
function respond(a,b,ev){const m1=a.mass,m2=b.mass,M=m1+m2,mu=m1*m2/M,vrel=a.velocity.distanceTo(b.velocity),Kcom=J(mu,vrel),P0=a.velocity.clone().multiplyScalar(m1).addScaledVector(b.velocity,m2),isSun=a.type===`star`||b.type===`star`,beta=geoBeta(a,b,ev),cosT=Math.sqrt(1-beta*beta),Ke=S.mode===`realistic`?J(mu,vrel*cosT)+.15*J(mu,vrel*beta):Kcom;
 const vis=new K().addVectors(a.group.position.clone().multiplyScalar(CR(b)),b.group.position.clone().multiplyScalar(CR(a))).divideScalar(CR(a)+CR(b)),big=m1>=m2?a:b,sm3=big===a?b:a,dir=sm3.group.position.clone().sub(big.group.position).normalize(),ref=Math.max(.25,CR(big)),sv=Math.min(1,Math.max(0,(Math.log10(Math.max(1,Ke))-18)/16)),lvl=sv<.3?`minor`:sv<.55?`moderate`:sv<.8?`major`:`catastrophic`,mt=Ke/4.184e15,mtText=mt<1e-3?`<0.001`:mt<1e4?mt.toPrecision(3):mt.toExponential(2);
 let mode=S.mode,res,kind=`merge`;const names=[a.name,b.name];
 let pre=null,regime=null;
 if(mode===`realistic`){const Rz=realistic(a,b,ev,beta,Ke);res=Rz.res;kind=Rz.kind;pre=Rz.prefix;regime=Rz.regime}
 else if(mode===`visual`){res={out:`Visual effect only; the physics was not changed`};kind=`visual`}
 else if(mode===`bounce`){res=bounce(a,b,ev);kind=`bounce`}
 else if(mode===`merge`||isSun){res=merge(a,b);if(isSun&&mode!==`merge`)res.out+=` (the Sun absorbs bodies in every mode)`}
 else if(mode===`impact`){res=merge(a,b);kind=`impact`;if(Math.min(m1,m2)/Math.max(m1,m2)>.01)res.out+=`; masses are comparable, treated as a full merge`}
 else if(a.config.fragment||b.config.fragment){res=merge(a,b);kind=`merge`;res.out+=` (fragments accrete instead of breaking again)`}
 else{const Q=Kcom/M,Rc=Math.cbrt(a.radius**3+b.radius**3),Ub=.6*G*M/Rc*1e6,Qd=Math.max(S.q,Ub);if(Q>=Qd){res=fragment(a,b,ev,Kcom);kind=`fragment`;if(!res){res=merge(a,b);res.out+=` (body limit reached, merged instead)`;kind=`merge`}}else{res=merge(a,b);kind=`impact`;res.out+=`; impact energy per mass ${Q.toExponential(1)} J/kg is below the disruption threshold ${Qd.toExponential(1)} J/kg (the larger of the set value and the gravitational binding energy per mass)`}}
 if(!res.skip){ph.energy.rebaseline();ph.orbits.reset()}
 const rec={id:++seq,time:ev.time,timeText:bf(ev.time),a:names[0],b:names[1],massA:m1,massB:m2,relativeSpeedKmS:vrel,collisionEnergyJ:Kcom,mode:S.mode,contact:S.contact,result:res.out,momentumBefore:P0.length()*1,momentumAfter:res.after??null,severity:lvl,severityIndex:+sv.toFixed(3),tntMegatons:mt,energyText:mtText,impactAngleDeg:+(Math.asin(beta)*180/Math.PI).toFixed(1),impactParameter:+beta.toFixed(3),regime,effectiveEnergyJ:Ke};
 if(res.after!=null&&P0.length()>0)rec.momentumRelError=Math.abs(res.after-P0.length())/P0.length();log.push(rec);if(log.length>100)log.shift();render();
 if(!res.skip||S.mode===`visual`){fx(vis,ref,kind,`${pre||(kind===`impact`?`Impact`:kind===`fragment`?`Fragmentation`:kind===`bounce`?`Collision`:kind===`visual`?`Collision`:`Merger`)}: ${names[0]} + ${names[1]} (${lvl}, ${mtText} Mt TNT)`,dir,sv)}
 note(`CRITICAL`,`Collision`,`${names[0]} and ${names[1]}: ${res.out}.`)}
const related=(a,b)=>!!a&&!!b&&((a.parentId===b.id&&b.type!==`star`)||(b.parentId===a.id&&a.type!==`star`)||(!!a.parentId&&a.parentId===b.parentId&&ph.byId.get(a.parentId)?.type!==`star`));
ph.collisions.onEvent(ev=>{if(ev.type!==`start`)return;if(S.contact===`physical`||related(ph.byId.get(ev.aId),ph.byId.get(ev.bId)))queue.push(ev)});
ph.onStep(()=>{let n=0;while(queue.length&&n++<8){const ev=queue.shift(),a=ph.byId.get(ev.aId),b=ph.byId.get(ev.bId);if(!a||!b||!a.active||!b.active)continue;try{respond(a,b,ev)}catch(x){console.error(`Collision response failed`,x);note(`WARNING`,`Collision response failed`,String(x.message||x))}}queue.length=0});
const origInit=ph.initialize.bind(ph);ph.initialize=()=>{for(const[cid,pid]of rp){const c=ph.byId.get(cid),pr=ph.byId.get(pid);if(c&&pr){c.parentId=pid;for(const o of sim.orbitRenderer.orbits)if(o.body===c)o.parent=pr;for(const o of sim.trailRenderer.trails)if(o.body===c)o.parent=pr}}rp.clear();for(const[id,o]of orig){const b=ph.byId.get(id);if(b){b.mass=o.m;b.radius=o.r;b.syncVisualSize()}}orig.clear();for(const id of deact){const b=ph.byId.get(id),k=`${id}.enabled`;if(b&&(!(k in sm.state.params)||sm.state.params[k]!==!1)){b.active=!0;b.setActive(!0)}}deact.clear();grace.clear();queue.length=0;dpairs.clear();prevVis.clear();origInit();log.length=0;render()};
// ---------- panel
const host=document.getElementById(`sidebar-body`),sec=document.createElement(`details`);sec.className=`panel-section`;
const css=`background:#0b111e;color:inherit;border:1px solid var(--edge);border-radius:8px;min-height:36px;padding:0 8px;font:inherit;width:100%`;
const sw=(id,l,c)=>`<label class="switch"><input type="checkbox" id="${id}"${c?` checked`:``}><span class="switch-track"></span><span class="switch-label">${l}</span></label>`;
sec.innerHTML=`<summary><span>Collisions</span></summary><div class="section-body">
<div class="field"><label for="k-contact">Contact size</label><select id="k-contact" style="${css}"><option value="drawing">Match the drawing (collide when you see them touch)</option><option value="physical">Physical radius (accurate; real bodies are tiny)</option></select><p class="field-help" id="k-chelp"></p></div>
<div class="field"><label for="k-mode">Collision response</label><select id="k-mode" style="${css}"><option value="realistic">Realistic (impact angle, hit-and-run, partial damage)</option><option value="visual">Visual only (physics unchanged)</option><option value="merge">Merge (conserves mass and momentum)</option><option value="bounce">Bounce (restitution)</option><option value="impact">Impact event (small body absorbed)</option><option value="fragment">Fragmentation (approximate)</option></select><p class="field-help" id="k-help"></p></div>
<div class="field"><div class="field-head"><label for="k-e">Restitution</label><output class="field-value" id="k-e-o">0.50</output></div><input type="range" id="k-e" min="0" max="1" step=".05" value=".5"></div>
<div class="field"><div class="field-head"><label for="k-n">Fragments</label><output class="field-value" id="k-n-o">10</output></div><input type="range" id="k-n" min="3" max="24" step="1" value="10"></div>
<div class="field"><label for="k-q">Disruption threshold (J/kg)</label><input id="k-q" value="1e5" style="${css}"></div>
${sw(`k-p`,`Particle effects`,!reduce)}${sw(`k-s`,`Camera shake`,!reduce)}${sw(`k-ab`,`Airburst in atmospheres`,!0)}${sw(`k-td`,`Tidal disruption (Roche limit)`,!0)}
<div class="field"><label for="k-pre">Experiment preset</label><select id="k-pre" style="${css}"><option value="">Choose a preset...</option><option value="asteroid">Asteroid impact on Earth</option><option value="moonsize">Planet-sized impactor hits Earth (fragmentation)</option><option value="belt2">Two asteroids collide (bounce)</option></select></div>
<h3 style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)">Impactor launcher</h3>
<div class="field"><label for="k-isize">Impactor size</label><select id="k-isize" style="${css}"><option value="0.0005">Meteoroid (1 m)</option><option value="0.005">Meteor (10 m)</option><option value="0.05">Small asteroid (100 m)</option><option value="5" selected>Asteroid (10 km)</option><option value="50">Large asteroid (100 km)</option><option value="1737">Moon-sized body</option><option value="5000">Planet-sized body</option></select></div>
<div class="field"><div class="field-head"><label for="k-speed">Impact speed</label><output class="field-value" id="k-speed-o">25 km/s</output></div><input type="range" id="k-speed" min="5" max="70" step="1" value="25"></div>
<div class="field"><div class="field-head"><label for="k-beta">Impact parameter (0 = head-on, 1 = grazing)</label><output class="field-value" id="k-beta-o">0.00</output></div><input type="range" id="k-beta" min="0" max="1.1" step=".05" value="0"></div>
<div class="row"><button class="btn btn-primary" id="k-launch" type="button">Launch at selected object</button></div>
<h3 style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)">Collision events</h3>
<ol id="k-log" role="log" aria-live="polite" aria-label="Collision events" style="margin:0;padding-left:18px;max-height:230px;overflow:auto;font-size:12px;color:var(--muted)"></ol><div class="row"><button class="btn" id="k-clear" type="button">Clear log</button><button class="btn" id="k-test" type="button">Preview explosion</button></div>
<p class="field-help">Responses use the physical radii (not the enlarged drawings). Fragmentation is an approximation: mass and momentum are conserved, angular momentum and material strength are not modelled. Energy lost to heat is not tracked.</p></div>`;
const data=[...host.querySelectorAll(`details`)].find(d=>d.textContent.startsWith(`Data`));host.insertBefore(sec,data||null);
const $=i=>document.getElementById(i);
const HELP={realistic:`Uses the impact angle and speed: slow head-on hits merge or make craters, harder hits throw off debris or destroy the target, glancing fast hits are hit-and-run (both bodies survive), and small bodies can explode in an atmosphere. Approximate model.`,visual:`Bodies pass through each other; only the effect and the log entry are added (the original behaviour).`,merge:`Two bodies become one: mass, momentum and volume are conserved.`,bounce:`Bodies rebound along the line of centres; momentum is conserved, some energy is lost.`,impact:`A much lighter body is absorbed by the heavier one with an impact effect.`,fragment:`Above the disruption threshold (never below the gravitational binding energy per mass) both bodies break into fragments; below it the lighter body is absorbed.`};
const CH={drawing:`Sandbox mode: bodies collide when their enlarged drawings touch, so what you see is what happens. This is not astronomically accurate.`,physical:`Bodies collide only when their real radii touch. Planets are enlarged in the drawing, so touching drawings do not collide.`};
/* parent-child and sibling pairs (a moon and its planet, two moons of one planet) always use physical radii, because their drawn orbits use their own enlarged scale */
function sync(){$(`k-ab`).checked=S.airburst;$(`k-td`).checked=S.tidal;$(`k-contact`).value=S.contact;$(`k-chelp`).textContent=CH[S.contact];$(`k-mode`).value=S.mode;$(`k-help`).textContent=HELP[S.mode];$(`k-e`).value=S.e;$(`k-e-o`).textContent=S.e.toFixed(2);$(`k-n`).value=S.frag;$(`k-n-o`).textContent=S.frag;$(`k-q`).value=S.q;$(`k-p`).checked=S.particles;$(`k-s`).checked=S.shake}
function render(){const ol=$(`k-log`);if(!ol)return;ol.textContent=``;for(const r of[...log].reverse().slice(0,25)){const li=document.createElement(`li`);li.style.marginBottom=`6px`;
 li.textContent=`${r.timeText}: ${r.a} + ${r.b}, ${r.relativeSpeedKmS.toFixed(2)} km/s, masses ${r.massA.toExponential(2)} and ${r.massB.toExponential(2)} kg. ${r.result}. Collision energy ${r.energyText} Mt TNT (${r.severity}).${r.regime?` Impact angle ${Math.round(r.impactAngleDeg)} degrees (${r.regime}).`:``}${r.momentumRelError!=null?` Momentum error ${r.momentumRelError.toExponential(1)}.`:``}`;ol.appendChild(li)}if(!log.length){const li=document.createElement(`li`);li.textContent=`No collisions yet.`;ol.appendChild(li)}}
$(`k-mode`).onchange=e=>{S.mode=e.target.value;sync()};$(`k-contact`).onchange=e=>{S.contact=e.target.value;sync()};$(`k-e`).oninput=e=>{S.e=+e.target.value;sync()};$(`k-n`).oninput=e=>{S.frag=+e.target.value;sync()};
$(`k-q`).onchange=e=>{const v=Number(e.target.value);if(v>0&&Number.isFinite(v))S.q=v;else note(`WARNING`,`Invalid threshold`,`Enter a positive number of J/kg.`);sync()};
$(`k-ab`).onchange=e=>S.airburst=e.target.checked;$(`k-td`).onchange=e=>S.tidal=e.target.checked;$(`k-p`).onchange=e=>S.particles=e.target.checked;$(`k-s`).onchange=e=>S.shake=e.target.checked;$(`k-clear`).onclick=()=>{log.length=0;render()};
$(`k-beta`).oninput=e=>{$(`k-beta-o`).textContent=Number(e.target.value).toFixed(2)};$(`k-speed`).oninput=e=>{$(`k-speed-o`).textContent=`${e.target.value} km/s`};
$(`k-launch`).onclick=()=>{const tg=sm.getBody(sm.state.selectedBodyId),T=tg&&tg.active?tg:sm.getBody(`earth`),R=Number($(`k-isize`).value),spd=Number($(`k-speed`).value),lab=$(`k-isize`).selectedOptions[0].textContent,kk=ph.modeConfig.visualOrbitScale.planet;
 if(!T||!T.active||!(R>0)||!(spd>0))return;const r=rng(Math.floor(performance.now())),th=r()*Math.PI*2,ph2=(r()-.5)*.4,dir=new K(Math.cos(th)*Math.cos(ph2),Math.sin(ph2),Math.sin(th)*Math.cos(ph2)),vrI=Math.max(.15,R*(sim.sizes?.unitsPerKm()??3e-4)),d=Math.max(3e6,(CR(T)+vrI+1.5)/kk),m=4/3*Math.PI*R**3*3e12;
 const b=I.create({name:lab.replace(/ \(.*\)$/,``)+` impactor`,kind:`Impactor`,type:`planet`,mass:m,radius:R,parentId:`sun`,color:10526880,pos:T.position.clone().addScaledVector(dir,d).addScaledVector(new K(0,1,0).cross(dir).normalize(),Number($(`k-beta`).value)*(S.contact===`drawing`?(CR(T)+vrI)/kk:T.radius+R)).toArray(),vel:T.velocity.clone().addScaledVector(dir,-spd).toArray(),noHistory:!0});
 if(b){sm.setPaused?.(!1);note(`INFO`,`Impactor launched`,`${b.name} is heading for ${T.name} at ${spd} km/s. Press Play if paused.`)}};
$(`k-test`).onclick=()=>{const b=sm.getBody(sm.state.selectedBodyId)||sm.getBody(`earth`);fx(b.group.position.clone(),Math.max(.25,CR(b)),`impact`,`Explosion preview: ${b.name}`,new K(0,1,0))};
$(`k-pre`).onchange=e=>{const v=e.target.value;e.target.value=``;if(!v)return;sim.resetSimulation();const earth=ph.byId.get(`earth`),sun=ph.byId.get(`sun`),vh=earth.velocity.clone().sub(sun.velocity).normalize();
 const aim=(name,m,r,rel,d,off)=>I.create({name,kind:`Impactor`,type:`planet`,mass:m,radius:r,parentId:`sun`,color:11579568,pos:earth.position.clone().addScaledVector(vh,d).addScaledVector(new K(0,1,0),off).toArray(),vel:earth.velocity.clone().addScaledVector(vh,-rel).toArray()});
 const kk=ph.modeConfig.visualOrbitScale.planet,far=vr=>Math.max(3e6,(vr+1.2)/kk);
 if(v===`asteroid`){S.mode=`realistic`;aim(`Asteroid (10 km)`,1.57e15,5,20,far(CR(earth)+.15),0)}
 else if(v===`moonsize`){S.mode=`realistic`;S.frag=14;aim(`Impactor (planet-sized)`,3e24,5000,25,far(CR(earth)+1.5),0)}
 else{S.mode=`bounce`;const sp=ph.byId.get(`sun`);const a=I.create({name:`Asteroid A`,kind:`Asteroid`,type:`planet`,mass:1e18,radius:50,parentId:`sun`,color:12632256,pos:[2.5*149597870.7,0,0],vel:[0,0,-Math.sqrt(1.327e11/(2.5*149597870.7))]});
  if(a)I.create({name:`Asteroid B`,kind:`Asteroid`,type:`planet`,mass:1e18,radius:50,parentId:`sun`,color:10526880,pos:[2.5*149597870.7+1.2e6,0,0],vel:[-5,0,-Math.sqrt(1.327e11/(2.5*149597870.7))]})}
 sync();sim.stateManager.setPaused?.(!1);note(`INFO`,`Preset ready`,`Press Play and watch the collision. The mode was set to ${S.mode}.`)};
sync();render();
window.addEventListener(`pagehide`,()=>{SOFT.dispose();for(const e of FX){for(const g of e.geos)g.dispose();e.fm.dispose();e.dm.dispose();e.rm.dispose()}});
sim.collide={S,respond,log,FX}}
