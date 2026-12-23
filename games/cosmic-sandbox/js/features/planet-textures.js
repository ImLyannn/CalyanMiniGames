'use strict';
/*
 * Procedural textures for the planets and moons (generated lazily on first use).
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function RAMP(c,st,t){t=td(t)*(st.length-1);const i=Math.min(st.length-2,Math.floor(t));nd(c,st[i],st[i+1],t-i)}
function CRAT(sd,n,str){return(g,w,h)=>{const r=ed(sd*977+13);for(let k=0;k<n;k++){const cx=r()*w,cy=h*(.08+r()*.84),R=2+r()**3*(w/20),gr=g.createRadialGradient(cx,cy,R*.1,cx,cy,R);gr.addColorStop(0,`rgba(0,0,0,${.3*str})`);gr.addColorStop(.75,`rgba(0,0,0,${.12*str})`);gr.addColorStop(1,`rgba(255,255,255,${.1*str})`);g.fillStyle=gr;g.beginPath();g.arc(cx,cy,R,0,Math.PI*2);g.fill()}}}
function SPOT(g,w,h,lon,lat,rx,ry,col,al){const cx=lon/360*w,cy=(.5-lat/180)*h;g.save();g.translate(cx,cy);g.scale(1,ry/rx);const gr=g.createRadialGradient(0,0,0,0,0,rx);gr.addColorStop(0,`rgba(${col},${al})`);gr.addColorStop(1,`rgba(${col},0)`);g.fillStyle=gr;g.beginPath();g.arc(0,0,rx,0,Math.PI*2);g.fill();g.restore()}
function PT(id,sd,col,small){
 const N=(x,y,z,f,off,oc)=>$u(x*f,y*f,z*f,sd+off,oc||4),W=small?256:[`jupiter`,`saturn`,`uranus`,`neptune`,`venus`,`mars`,`titan`,`io`,`pluto`].includes(id)?384:256,H=W/2,k=W/512;
 const tint=Math.min(255,Math.round((col>>16&255)*1.4))<<16|Math.min(255,Math.round((col>>8&255)*1.4))<<8|Math.min(255,Math.round((col&255)*1.4));
 const T=(fn,ov)=>({map:rd(W,H,fn,ov),tint:16777215});
 switch(id){
 case`jupiter`:{const P=[[240,228,205],[205,160,115],[160,108,76],[236,214,180],[184,128,90]];return T((x,y,z,s,c)=>{const w=N(x,y,z,2.4,1)-.5,b=Math.sin(s*12+w*4.5)*.5+.5,f=N(x,y*3,z,9,5,3);RAMP(c,P,b*.85+f*.3);const q=.9+N(x,y*3,z,14,9,3)*.2;c[0]*=q;c[1]*=q;c[2]*=q},(g,w,h)=>{SPOT(g,w,h,300,-22,60*k,32*k,`176,76,52`,.85);SPOT(g,w,h,300,-22,38*k,20*k,`200,100,70`,.6)})}
 case`saturn`:{const P=[[236,216,168],[214,190,140],[240,228,190],[200,172,126]];return T((x,y,z,s,c)=>{const w=N(x,y,z,2,1)-.5,b=Math.sin(s*16+w*2)*.5+.5;RAMP(c,P,b*.7+N(x,y*3,z,8,4,3)*.3)})}
 case`uranus`:return T((x,y,z,s,c)=>{RAMP(c,[[135,205,215],[158,222,228],[148,214,222]],.5+.5*Math.sin(s*3)+(N(x,y,z,3,1,3)-.5)*.3)});
 case`neptune`:{const P=[[40,70,170],[60,100,205],[90,135,230]];return T((x,y,z,s,c)=>{const w=N(x,y,z,2.2,1)-.5,b=Math.sin(s*10+w*2.5)*.5+.5;RAMP(c,P,b*.8+N(x,y*3,z,7,4,3)*.25)},(g,w,h)=>{SPOT(g,w,h,200,-20,40*k,22*k,`15,25,90`,.8);SPOT(g,w,h,215,-35,26*k,6*k,`235,245,255`,.5);SPOT(g,w,h,150,25,30*k,5*k,`235,245,255`,.4)})}
 case`venus`:return T((x,y,z,s,c)=>{const w=N(x,y,z,2.2,1,5),u=$u(x*3+w*2,y*5+w,z*3,sd+2,5);RAMP(c,[[236,208,150],[250,236,196],[208,168,108],[246,226,180]],u)});
 case`mars`:return T((x,y,z,s,c)=>{const n=N(x,y,z,1.8,1,5),d=td((n-.5)/.1);nd(c,[196,106,62],[112,66,52],d*.8);const f=.9+N(x,y,z,10,4,3)*.2;c[0]*=f;c[1]*=f;c[2]*=f;const p=td((Math.abs(s)-1.27)/.08);nd(c,c.slice(),[240,244,250],p)},CRAT(sd,60*k+20,.5));
 case`io`:return T((x,y,z,s,c)=>{RAMP(c,[[236,214,96],[224,150,52],[240,226,150]],N(x,y,z,3,1,5));const v=td((N(x,y,z,9,4,3)-.7)/.05);nd(c,c.slice(),[58,40,32],v)});
 case`europa`:return T((x,y,z,s,c)=>{RAMP(c,[[225,215,195],[238,230,214]],N(x,y,z,3,1));const r=Math.abs(N(x,y,z,6,3)-.5),l=td(1-r/.025)*.75;nd(c,c.slice(),[150,108,80],l)});
 case`ganymede`:return T((x,y,z,s,c)=>{RAMP(c,[[116,104,92],[178,172,162]],td((N(x,y,z,2.5,1,5)-.4)/.25));const f=.92+N(x,y,z,12,4,3)*.16;c[0]*=f;c[1]*=f;c[2]*=f},CRAT(sd,70*k+20,.7));
 case`titan`:return T((x,y,z,s,c)=>{RAMP(c,[[198,138,58],[226,172,88],[210,150,70]],N(x,y,z,2,1,4)*.7+.15*Math.sin(s*5))});
 case`enceladus`:return T((x,y,z,s,c)=>{nd(c,[246,248,252],[232,238,246],N(x,y,z,4,1,3));const t=td((-s-.95)/.2)*(N(x,y,z,8,3)>.48?1:0);nd(c,c.slice(),[170,200,232],t*.8)});
 case`iapetus`:return T((x,y,z,s,c)=>{const m=td((x+.1)/.35);nd(c,[216,212,202],[68,56,46],m);const f=.9+N(x,y,z,6,1,4)*.2;c[0]*=f;c[1]*=f;c[2]*=f},CRAT(sd,60*k+20,.5));
 case`triton`:return T((x,y,z,s,c)=>{nd(c,[230,212,212],[178,148,150],td((N(x,y,z,7,1)-.5)/.1));nd(c,c.slice(),[245,225,222],td((-s-1)/.3)*.6)});
 case`pluto`:return T((x,y,z,s,c)=>{RAMP(c,[[120,84,64],[196,160,128],[226,200,170]],N(x,y,z,2.2,1,5))},(g,w,h)=>{SPOT(g,w,h,180,12,60*k,50*k,`246,234,218`,.85);SPOT(g,w,h,150,28,36*k,30*k,`246,234,218`,.7)});
 case`eris`:return T((x,y,z,s,c)=>{nd(c,[232,232,238],[204,204,212],N(x,y,z,3,1))});
 case`haumea`:return T((x,y,z,s,c)=>{nd(c,[236,239,245],[214,220,230],N(x,y,z,3,1))},(g,w,h)=>SPOT(g,w,h,120,5,22*k,14*k,`140,50,40`,.7));
 case`makemake`:return T((x,y,z,s,c)=>{RAMP(c,[[150,86,58],[196,128,88],[170,104,72]],N(x,y,z,3,1,5))});
 default:{const r=T((x,y,z,s,c)=>{const n=N(x,y,z,3,1,4),f=N(x,y,z,12,5,3),g=Math.round(255*(.42+.4*n+.1*(f-.5)));c[0]=g;c[1]=g;c[2]=g},CRAT(sd,40*k*2+20,.8));r.tint=tint;return r}}}
function TEX(sim){let q=0;const done=new Set();sim.tex={PT};
 sim.onFrame(()=>{for(const b of sim.physics.bodies){if(!b.active||done.has(b.id)||!b.bodyMesh||b.id===`sun`||b.id===`earth`||b.id===`moon`||b.id===`moonB`)continue;
  done.add(b.id);try{const r=PT(b.id,b.config.seed??7,b.config.color??16777215,b.radius<1000);const m=b.bodyMesh.material;m.map=r.map;m.color.setHex(r.tint);m.needsUpdate=!0;b.config.noClimateLook=!0;if(b.climateUniforms){b.climateUniforms.uIce.value=0;b.climateUniforms.uHeat.value=0}m.emissive&&m.emissive.setHex(0)}catch(e){console.warn(`Texture failed for ${b.id}`,e)}return}})}
