'use strict';
/*
 * Saturn rings (D, C, B, Cassini Division, A with Encke gap, F).
 * Part of the Cosmic Sandbox feature layer: loaded after js/core/engine.js, started from js/main.js.
 */
function RINGS(sim){const b=sim.physics.getBody(`saturn`);if(!b||!b.tiltGroup)return;
 const R0=58232,K0=(b.baseVisualRadius??b.visualRadius)/R0,IN=66900,OUT=141000,SEG=192;
 // radial opacity profile (km from Saturn's centre): D, C, B, Cassini Division, A (Encke gap), F ring. Approximate values.
 const sm=(a,b2,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b2-a)));return t*t*(3-2*t)};
 const prof=r=>{let a=0,c=[150,135,120];
  if(r<74500){a=.06;c=[120,110,100]}else if(r<92000){a=.2+.1*sm(74500,92000,r);c=[150,135,120]}
  else if(r<117580){a=.8+.15*sm(92000,100000,r);c=[226,202,162]}else if(r<122170){a=.05;c=[190,170,140]}
  else if(r<136775){a=.62;c=[206,186,156];if(Math.abs(r-133600)<35)a=.06}
  if(Math.abs(r-140180)<220)a=Math.max(a,.3);if(r>117580&&r<119500)a*=.5+.5*sm(117580,119500,r);return{a,c}};
 const W=2048,cv=document.createElement(`canvas`);cv.width=W;cv.height=4;const g=cv.getContext(`2d`),im=g.createImageData(W,4);
 for(let x=0;x<W;x++){const r=IN+(OUT-IN)*(x+.5)/W,{a,c}=prof(r),n=$u(r/700,.5,.5,31,3),m=$u(r/90,.2,.7,57,2),f=.82+n*.3,al=Math.max(0,Math.min(1,a*(.7+n*.6)*(.88+m*.24)));
  for(let y=0;y<4;y++){const o=(y*W+x)*4;im.data[o]=Math.min(255,c[0]*f);im.data[o+1]=Math.min(255,c[1]*f);im.data[o+2]=Math.min(255,c[2]*f);im.data[o+3]=al*255}}
 g.putImageData(im,0,0);const tex=new Aa(cv);tex.colorSpace=Ct;tex.anisotropy=8;
 const P=[],U=[],Nn=[],I=[];for(let i=0;i<=SEG;i++){const t=i/SEG*Math.PI*2,cs=Math.cos(t),sn=Math.sin(t);
  for(const r of[IN,OUT]){P.push(cs*r*K0,0,sn*r*K0);U.push((r-IN)/(OUT-IN),.5);Nn.push(0,1,0)}}
 for(let i=0;i<SEG;i++){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}
 const geo=new fi();geo.setAttribute(`position`,new ei(P,3));geo.setAttribute(`uv`,new ei(U,2));geo.setAttribute(`normal`,new ei(Nn,3));geo.setIndex(I);
 const mat=new qa({map:tex,transparent:!0,side:2,depthWrite:!1,roughness:1,metalness:0,emissive:3156255});
 const ring=new ta(geo,mat);ring.name=`saturn-rings`;ring.renderOrder=1;ring.raycast=()=>{};b.tiltGroup.add(ring);sim.rings={ring,K0};
 window.addEventListener(`pagehide`,()=>{geo.dispose();mat.dispose();tex.dispose()})}
