// How smooth is looking around? node checks/speed-check.mjs <checkout>
// Visits places, drags across them and zooms. Reports the game's own script
// time per frame, every stall, and how much there is to draw. Drawing itself is
// done in software here, so these are for comparing two builds, not phone times.
import {play} from './phone.mjs';
const g=await play({dir:process.argv[2]??process.cwd(),extra:['land','lay']});await g.sleep(2500);await g.blind(250);await g.frames();
const spots={camp:[0,0,45],woods:[1500,1454,60],mountain:[-21379,-43635,70],river:[60,-400,60],city:[39100,-7000,90],wide:[3000,1000,220]};
let bad=0;
for(const [name,[x,z,span]] of Object.entries(spots)){
 await g.ev(([x,z,s])=>Z_go({x,z,zoom:402/s}),[x,z,span]);await g.sleep(900);const first=await g.frames();
 for(const [a,b] of [[[320,600],[60,600]],[[200,650],[200,250]],[[60,300],[330,600]]])await g.drag([a,b],500);
 await g.pinch(200,430,80,220);await g.pinch(200,430,220,80);
 const f=await g.frames(),s=await g.ev(()=>Z_stats());bad+=f.long.length;
 console.log(name.padEnd(9),'arrive max',first.max,'ms · moving p50',f.p50,'p95',f.p95,'max',f.max,'ms · stalls over 100 ms:',f.long.length,'·',s.calls,'draws',s.triangles,'triangles');
}
console.log('memory',await g.ev(()=>Math.round((performance.memory?.usedJSHeapSize??0)/1e6)),'MB · errors',g.errors.length,g.errors[0]??'');await g.close();
