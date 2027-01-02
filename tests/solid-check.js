// Reads what is drawn at Iron Ridge and finds anything sharing a space. It
// looks at the drawn parts, not at what the crew thinks is there.
import {excavator,heapOf,overlaps,person,scenery,vehicle} from '../src/solids.js';
import {x,z} from '../src/dig-site.js';

export function drawn(site,player=null){
 const list=[...excavator(site.parts,site),...scenery(site)];let n=0;
 for(const p of site.parts){
  const q={...p,x:p.x-x,z:p.z-z};
  if(p.type==='driver')list.push(...person(q,'person '+ ++n));
  if(p.type==='crewPickup'){list.push(...vehicle('pickup',q,'pickup'));for(const r of p.riders)list.push(...person(r,'rider '+ ++n))}
  if(p.type==='dumpTruck'&&p.scale)list.push(...vehicle(p.type,q,'truck'));
  if(p.type==='spoilHeap')list.push(...heapOf(q,p.scale));
 }
 if(site.dozer){const p=site.dozer.pose;list.push(...vehicle('bulldozer',{...p,x:p.x-x,z:p.z-z}))}
 if(player)list.push(...person({...player,x:player.x-x,z:player.z-z},'player'));
 return list;
}
// In the bed, or climbing over the tailgate.
const aboard=s=>s.who&&(String(s.of).startsWith('rider')||s.lo>.05);
const name=s=>s.of.type??s.of;
// The bulldozer runs on real physics, which lets heavy things press together
// by a few inches. Everything else gets two.
export function faults(site,player){
 const found=overlaps(drawn(site,player)).filter(({a,b,depth})=>!(aboard(a)&&b.of==='pickup'||aboard(b)&&a.of==='pickup')&&depth>(a.of==='bulldozer'||b.of==='bulldozer'?.15:.05))
  .map(({a,b,depth})=>name(a)+' is '+depth.toFixed(2)+' m into '+name(b)+' at '+[a.x,a.z,b.x,b.z].map(v=>v.toFixed(1)));
 // Nobody is under the arm or the bucket at any height, or under falling dirt.
 const all=drawn(site),people=all.filter(s=>s.who&&!String(s.of).startsWith('player')),arm=all.filter(s=>s.of==='excavator'&&s.r);
 for(const p of people){
  for(const a of arm){const d=p.r+a.r-Math.hypot(p.x-a.x,p.z-a.z);if(d>.05){found.push(name(p)+' is '+d.toFixed(2)+' m under the arm at '+[p.x,p.z].map(v=>v.toFixed(1)));break}}
  for(const q of site.parts)if(q.type==='digClod'&&q.scale>0&&Math.hypot(q.x-x-p.x,q.z-z-p.z)<p.r+.35)found.push(name(p)+' is under falling dirt');
 }
 // Dirt is solid too. None of it stands inside the tracks.
 const {soil}=site;
 for(const [u,v] of [[0,0],[1.3,1.8],[-1.3,1.8],[1.3,-1.8],[-1.3,-1.8]]){
  const c=Math.cos(-1.2),s=Math.sin(-1.2),h=soil.height(u*c+v*s,v*c-u*s);if(h>.25)found.push('dirt '+h.toFixed(2)+' m deep in the excavator');
 }
 return found;
}
