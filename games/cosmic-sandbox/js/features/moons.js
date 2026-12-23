'use strict';
/*
 * Per-parent visual scale for moons, automatic parent activation, adaptive fixed timestep.
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function MS(sim,e){const c=MS.c??={},ph=sim.physics,pr=ph.getBody(e.parentId),base=ph.modeConfig.visualOrbitScale.moon;
 let d=c[e.parentId];if(!d){d=c[e.parentId]=Math.min(...ph.bodies.filter(b=>b.parentId===e.parentId&&b.type===`moon`).map(b=>b.setup.orbitRadius))}
 return Math.max(base,1.3*CR(pr)/d)}
function MOONS(sim){const ph=sim.physics,G=66743e-24,sp=sim.setParam.bind(sim),up=ph.update.bind(ph);
 sim.setParam=(k,v)=>{const m=/^(\w+)\.enabled$/.exec(k);if(m){const b=ph.getBody(m[1]);if(b&&b.parentId&&b.type===`moon`&&v){const pr=ph.getBody(b.parentId);if(pr&&!pr.active)sp(`${pr.id}.enabled`,!0)}
  if(!v)for(const c of ph.bodies)if(c.parentId===m[1]&&c.type===`moon`&&c.active)sp(`${c.id}.enabled`,!1)}return sp(k,v)};
 let last=0;const adapt=()=>{let want=ph.modeConfig.fixedTimestep;for(const b of ph.activeBodies){if(b.type!==`moon`||!b.parentId)continue;const pr=ph.getBody(b.parentId);if(!pr||!pr.active)continue;const a=b.setup.orbitRadius,P=2*Math.PI*Math.sqrt(a*a*a/(G*(pr.mass+b.mass)));want=Math.min(want,P/200)}
  want=Math.max(1,want);if(Math.abs(want-ph.clock.fixedTimestep)>1e-9){ph.clock.setFixedTimestep(want);ph.energy.rebaseline();sim.adaptiveStep=want}};
 ph.update=dt=>{adapt();return up(dt)};adapt()}
