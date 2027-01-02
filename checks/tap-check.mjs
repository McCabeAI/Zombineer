// Does a tap land where it looks, and does the ground stick to the finger when
// dragging and pinching on hills? node checks/tap-check.mjs <checkout>
import path from 'node:path';import {pathToFileURL} from 'node:url';
const dir=path.resolve(process.argv[2]??'.'),mod=f=>import(pathToFileURL(path.join(dir,'src',f+'.js')));
const C=await mod('camera'),{land}=await mod('land'),w=402,h=874;
let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647,stat={};
const add=(k,v,at)=>{const b=stat[k]??={n:0,bad:0,max:0,at:''};b.n++;if(v>8)b.bad++;if(v>b.max){b.max=v;b.at=at}};
const places=[['camp',0,0,10],['meadow',1500,1454,400],['mountain',-21379,-43635,3000],['anywhere',0,0,50000]];
for(const [name,x,z,far] of places)for(let i=0;i<1500;i++){
 const cam={x:x+(r()-.5)*2*far,z:z+(r()-.5)*2*far,zoom:402/(20+r()*100)},sx=30+r()*342,sy=60+r()*700,d={cam,w,h};
 const p=C.worldAt(cam,sx,sy,w,h),[u,v]=C.screenAt(p,d),at=[cam.x,cam.z,cam.zoom].map(n=>n.toFixed(1)).join(',');
 add(name+': tap misses by (px)',Math.hypot(u-sx,v-sy),at);
 const to={x:sx+(r()-.5)*200,y:sy+(r()-.5)*300,span:1},m=C.moveCamera(cam,{x:sx,y:sy,span:1},to,w,h),[a,b]=C.screenAt(p,{cam:m,w,h});
 add(name+': drag slips from the finger by (px)',Math.hypot(a-to.x,b-to.y),at);
 const k=C.moveCamera(cam,{x:sx,y:sy,span:100},{x:sx,y:sy,span:150},w,h),[e,f]=C.screenAt(p,{cam:k,w,h});
 add(name+': pinch slips by (px)',Math.hypot(e-sx,f-sy),at);
}
for(const [k,b] of Object.entries(stat))console.log((b.bad?'FAIL ':'ok   ')+k,'worst',b.max.toFixed(1),'· over 8 px',(100*b.bad/b.n).toFixed(1)+'% · worst at',b.at);
