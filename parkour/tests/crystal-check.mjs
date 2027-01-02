import {capsuleContact,placeColliders} from '../js/physics.js';
import {LEVELS,buildLevel} from '../js/levels.js';
let n=0,bad=[];
for(let i=0;i<10;i++){const l=buildLevel(i);for(const c of l.crystals){n++;let ok=false;
 for(let t=0;t<10&&!ok;t+=0.1){placeColliders(l.colliders,t);
  for(const p of l.colliders){ if(p.kind!=='platform') continue; const top=p.y+p.hy;
   if(Math.hypot(c.x-p.x,c.z-p.z)<Math.min(p.hx,p.hz)+1 && c.y-top>0 && c.y-top<0.9+1.76+0.9){
     // standing or jumping straight up at the crystal must not be inside a wall
     if(!l.colliders.some(w=>w.kind==='wall'&&capsuleContact(c.x,top+0.01,c.z,w)&&c.y-top<1.6)) ok=true;}}}
 if(!ok) bad.push([i+1,c.x.toFixed(1),c.y.toFixed(1),c.z.toFixed(1)]);}}
console.log(n,'crystals',bad.length,'unreachable',JSON.stringify(bad.slice(0,8)));
