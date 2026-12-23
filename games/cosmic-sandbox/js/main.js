'use strict';
/*
 * Application bootstrap: creates the simulation and UI, then starts every feature module in order.
 * The order matters (features that add sidebar sections run before the language layer so their text is translated).
 */
var em=null,tm=null;try{em=new gp({viewport:document.getElementById(`viewport`),labelsRoot:document.getElementById(`labels`)}),tm=new Zp(em),em.start(),window.cosmic={simulation:em,ui:tm,state:em.stateManager.state},BELT(em),MOONS(em),SIZES(em),TEX(em),RINGS(em),GRID(em),DRAG(em),COLLIDE(em),ALERTS(em),I18N_INIT(em)}catch(e){console.error(e);try{tm?.dispose(),em?.dispose()}catch(e){console.error(e)}$p(e instanceof Su?e.message:Qp)}window.addEventListener(`pagehide`,()=>{tm?.dispose(),em?.dispose()});