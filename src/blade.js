// A dozer blade working real soil. Dirt it meets is moved to the ground just
// ahead, where it heaps up, spills round the ends and drops into ditches.
// Nothing is carried out of sight, so every pound stays on the map.
export const BLADE={half:1.78,face:2.74,up:.1};
const g=9.81,rub=.7,tear=50000; // drag on loose dirt, pascals to cut firm earth
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function createBlade(soil,allowed=()=>true){
 let mode='up',grade=0,last=null,drag=0,load=0;
 const blade={get mode(){return mode},get load(){return load},aim,step,
  set mode(m){mode=m;last=null}};
 // Hold the level the machine sets off from, or six inches under it.
 function aim(height){grade=height-(mode==='cut'?.15:0);last=null}
 // One physics step. Returns whether soil moved and the force against it.
 function step(p,reverse,dt){
  let moved=false,want=0;
  if(mode!=='up'&&!reverse&&!p.tipped&&allowed()){
   const s=Math.sin(p.yaw),c=Math.cos(p.yaw),flat=Math.cos(p.pitch);
   const x=p.x+BLADE.face*s*flat,z=p.z+BLADE.face*c*flat;
   // The arms only reach so far above and below the tracks.
   const low=p.lift+BLADE.up-BLADE.face*Math.sin(p.pitch),edge=clamp(grade,low-.4,low+.6);
   if(!last||Math.hypot(x-last.x,z-last.z)>.05||Math.abs(p.yaw-last.yaw)>.02){
    last={x,z,yaw:p.yaw};moved=soil.shove(x,z,p.yaw,edge)>0;
    const a=soil.ahead(x,z,p.yaw,edge);
    load=a.kg;last.force=a.kg*g*rub+tear*2*BLADE.half*a.firm;
   }
   want=last.force;
  }else{load=0;last=null}
  drag+=(want-drag)*Math.min(1,dt*10);
  return {moved,drag};
 }
 return blade;
}
