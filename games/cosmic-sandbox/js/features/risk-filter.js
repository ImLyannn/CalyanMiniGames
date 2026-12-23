'use strict';
/*
 * Filters false "collision course" warnings for bodies orbiting the same parent.
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function RISKOK(B,a,b,tti){if(a.parentId&&a.parentId===b.parentId){const p=B.find(x=>x.id===a.parentId);if(p&&p.mass>0){const r=Math.min(a.position.distanceTo(p.position),b.position.distanceTo(p.position)),P=2*Math.PI*Math.sqrt(r*r*r/(66743e-24*p.mass));return tti<.05*P}}return!0}
