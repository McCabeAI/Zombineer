// A dozer blade working real soil. Dirt it meets is moved to the ground just
// ahead, where it heaps up, spills round the ends and drops into ditches.
// Nothing is carried out of sight, so every pound stays on the map.
// low and high are how far the arms move the edge from its level at the tracks.
export const BLADE={half:1.78,face:2.74,up:.1,low:-.4,high:.6,carry:.45};
const g=9.81,rub=.7,tear=50000; // drag on loose dirt, pascals to cut firm earth
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function createBlade(soil,allowed=()=>true,raise=BLADE.carry){
 let mode='up',grade=0,last=null,drag=0,load=0,set=false;
 const blade={get mode(){return mode},get load(){return load},get raise(){return raise},aim,step,hold,
  set mode(m){mode=m;last=null;set=false},
  // An operator working to a plan gives the height wanted at each spot.
  set guide(f){guide=f;last=null}};
 let guide=null;
 // Hold the level the machine sets off from, or six inches under it.
 function aim(height){grade=height-(mode==='cut'?.15:0);last=null}
 // The edge's height with the arms level. They reach only so far from it.
 const level=p=>p.lift+BLADE.up-BLADE.face*Math.sin(p.pitch);
 // Move the arms toward where the work wants them. Hydraulics take half a
 // second to set the blade down, then keep up with the ground.
 function hold(p,reverse,dt){
  const down=mode!=='up'&&!reverse&&!p.tipped&&allowed();
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw),to=down&&guide?guide(p.x+BLADE.face*s,p.z+BLADE.face*c):grade;
  const want=down?clamp(to-level(p),BLADE.low,BLADE.high):BLADE.carry;
  const far=want-raise,most=(down&&set?3:1.1)*dt;
  if(!down)set=false;
  if(Math.abs(far)<=most){raise=want;if(down)set=true}else raise+=Math.sign(far)*most;
  return down;
 }
 // One physics step. Returns whether soil moved and the force against it.
 function step(p,reverse,dt,idle=false){
  let moved=false,want=0;
  if(hold(p,reverse,dt)&&!idle){
   const s=Math.sin(p.yaw),c=Math.cos(p.yaw),flat=Math.cos(p.pitch);
   const x=p.x+BLADE.face*s*flat,z=p.z+BLADE.face*c*flat;
   const edge=level(p)+raise;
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
