// One address drives the map pin, the ground plan, the vegetation boundary
// and all the buildings, in both renderers. Local +Z faces the highway.
import {busStop} from './port-queue.js';
import {houseHill,turbine} from './headwaters.js';
import {groundsModels,groundsShadows,groundsPlan,paintGrounds,powerhousePlan} from './grounds.js';
import {cabins,paintApproaches,hillDrive} from './mirror-shore.js';
import {cabinModels,cabinShadows,cabinPlan,paintCabin} from './cabins.js';
import {lodge} from './lodge.js';
import {fireLookout,picnicTable} from './lookout.js';
import {estatePlan,paintEstate,estateModels,estateShadows} from './estate.js';
import {neighborhoodModels,neighborhoodShadows,neighborhoodPlan,paintNeighborhood} from './junction.js';
import {fairModels,fairPlan,fairShadows,paintFair} from './fair.js';
import {estates,bridgePlan,marinaPlan,paintLanding,lakeModels,lakeShadows,driveways,landing} from './lakeshore.js';
import {bend,mainStreet} from './southern.js';
import {makeBackroads} from './backroads.js';
import {remnantModels,remnantShadows,paintRemnant} from './remnants.js';
import {countySites,eachLink,crossing,nearCamp,hydro,spans,lakes} from './region.js';
import {retailPlan,paintRetail,retailModels} from './retail.js';
import {fortPlan,paintFort,fortModels} from './forts.js';
import {portPlan,paintPort,portModels} from './harbor.js';

import {lumberModels,lumberPlan,lumberShadows,paintLumber} from './lumber.js';
import {worksModels,worksPlan,worksShadows,paintWorks} from './works.js';
import {damModels,damPlan,damShadows,paintDam} from './hydro.js';
import {mesaModels,outcropPlan,mesaPlan,mesaShadows,paintMesa} from './mesa.js';
import {cutover,sandTrack,paintTrack,groundDetail} from './sand-track.js';

export const landmarkModels={...remnantModels,...groundsModels,...cabinModels,...neighborhoodModels,...estateModels,...fairModels,...lakeModels,...lumberModels,...worksModels,...damModels,...mesaModels,...retailModels,...fortModels,...portModels,lodge,fireLookout,picnicTable};
export const landmarks=[],plots=[];
export const landmarkBuildings=[];

function place(id,name,kind,x,z,yaw,plan,paint){
 const {w,d,items}=plan,c=Math.cos(yaw),s=Math.sin(yaw);
 const width=Math.abs(w*c)+Math.abs(d*s),depth=Math.abs(w*s)+Math.abs(d*c);
 const site={id,name,kind,x,z,yaw,c,s,w,d,width,depth,paint,clear:plan.clear};
 plots.push(site);
 if(name)landmarks.push(site);
 for(const p of items){
  landmarkBuildings.push({...p,site:id,unlisted:!name,x:x+p.x*c+p.z*s,z:z-p.x*s+p.z*c,yaw:yaw+p.yaw});
 }
 return site;
}
function roadside(id,name,kind,startX,startZ,frac){
 // Address a specific road section, so the shoulder stays parallel on bends.
 const link=eachLink.find(([x,z])=>x===startX&&z===startZ);
 const [a,b,u,v]=link,dx=u-a,dz=v-b;
 const yaw=-Math.atan2(dz,dx)+(dx<0?Math.PI:0);
 const fort=kind==='outpost'||kind==='base';
 const [plan,paint]=kind==='lumber'?[lumberPlan(),paintLumber]:
  kind==='works'?[worksPlan(),paintWorks]:fort?[fortPlan(kind),paintFort]:[retailPlan(kind),paintRetail];
 const edge=plan.d/2+4;
 const x=a+dx*frac-edge*Math.sin(yaw),z=b+dz*frac-edge*Math.cos(yaw);
 const site=place(id,name,kind,x,z,yaw,plan,paint);
 site.link=link;
}
// The Millbank to Eastport road, west approach to Briar and coastal highway.
roadside('mall','Outlet Mall','mall',25600,-25900,.78);
roadside('outpost','Briar Outpost','outpost',-34600,5390,.27);
roadside('base','Overrun Base','base',39340,-7000,.71);

// Break up the long open stretches, including the other routes to the towns.
roadside('west-fuel','West Highway Gas','fuel',-59709.72,11000,.66);
roadside('west-rest','Ridge Rest Area','rest',-45100,6960,.52);
roadside('west-store','Briar Road Mart','store',-26300,5920,.61);
roadside('valley-fuel','Valley Gas','fuel',-9100,8110,.66);
roadside('east-rest','Lakes Road Rest Area','rest',8700,5300,.68);
roadside('east-store','East Approach Mart','store',23800,300,.47);
roadside('north-store','Northpine Mart','store',-26500,-24800,.47);
roadside('north-rest','North Loop Rest Area','rest',27000,-41900,.49);
roadside('south-fuel','Lowford Gas','fuel',19900,22900,.61);
roadside('south-rest','South Loop Rest Area','rest',34000,42700,.53);
roadside('dust-fuel','Red Wells Gas','fuel',-24900,27500,.46);
roadside('dunes-store','Dunes Mart','store',...bend,6/13);

const [dock,shore]=crossing.at(-1);
const harbor=portPlan();
place('port','Port','port',dock+harbor.cx,shore+harbor.cz,0,harbor,paintPort);

roadside('northwood','Northwood Lumber','lumber',27000,-41900,.975);
roadside('works','Lowford Works','works',41850,48550,.5);
place('dam','Lowford Dam','dam',hydro.x,hydro.z,0,damPlan(),paintDam);
for(const [i,p] of spans.entries()){
 place('span-'+i,null,'span',p.x,p.z,p.yaw,bridgePlan(p),()=>{});
}
place('hill',null,'grounds',houseHill.x,houseHill.z,0,groundsPlan(),paintGrounds);
place('runner',null,'runner',turbine.x,turbine.z,0,powerhousePlan(),()=>{});
for(const [i,p] of cabins.entries()){
 place('cabin-'+i,null,'cabin',p.x,p.z,p.yaw,cabinPlan(p.v),g=>paintCabin(g,p.v));
}
place('landing',null,'landing',landing.x,landing.z,landing.yaw,marinaPlan,paintLanding);
for(const [i,p] of estates.entries()){
 place('shore-'+i,null,'estate',p.x,p.z,p.yaw,estatePlan(p.v),g=>paintEstate(g,p.v));
}
place('junction',null,'junction',mainStreet.x,mainStreet.z,0,neighborhoodPlan(),paintNeighborhood);
const fair=fairPlan();
place('midway',null,'fair',mainStreet.x+570,mainStreet.z-fair.d/2-4,0,fair,paintFair);
for(const [i,[x,z,angle]] of [[-44190,51530,.23],[-43290,50640,.4],[-41790,51460,.84],
 [-39950,51060,.63],[-35200,52550,.78],[-30280,53120,.4],[-50330,46700,.31]].entries())
 place('seam-'+i,null,'desert',x,z,angle,outcropPlan(),()=>{});
const mesa=place('cutover',null,'desert',cutover.x,cutover.z,0,mesaPlan(),paintMesa);
export const wheelRuts=sandTrack(landmarks.find(p=>p.id==='dunes-store'),mesa.w/2);
export const byways=makeBackroads(plots,wheelRuts);
export function inLot(p,x,z,r=0){
 const dx=x-p.x,dz=z-p.z;
 return Math.abs(dx*p.c-dz*p.s)<p.w/2+r && Math.abs(dx*p.s+dz*p.c)<p.d/2+r;
}
// The rectangular frame is for the camera. Curbs, yards and approach
// lanes reserve only the parts of that frame actually used by the site.
export function builtGround(p,x,z,r=0){
 if(!inLot(p,x,z,r))return false;
 if(!p.clear)return true;
 const u=x-p.x,v=z-p.z;
 return p.clear(u*p.c-v*p.s,u*p.s+v*p.c,r);
}
export function paintLandmarks(g,box,s){
 if(s<.065)return;
 if(s>=groundDetail)for(const p of byways.buildings){
  if(p.x<box.x0-12||p.x>box.x1+12||p.z<box.z0-12||p.z>box.z1+12)continue;
  g.save();g.translate(p.x,p.z);g.rotate(-p.yaw);
  paintRemnant(g,p.type,p.variant);g.restore();
 }
 paintTrack(g,box,s,wheelRuts);
 if(s>=groundDetail&&box.z0< -16000)paintApproaches(g,box);
 if(s>=groundDetail&&box.x1>15000&&box.x0<30000&&box.z1>28000&&box.z0<42000)driveways(g,box);
 for(const p of s<groundDetail?landmarks:plots){
  if(p.x+p.width/2+12<box.x0||p.x-p.width/2-12>box.x1||
     p.z+p.depth/2+12<box.z0||p.z-p.depth/2-12>box.z1)continue;
  g.save();
  g.translate(p.x,p.z);g.rotate(-p.yaw);
  p.paint(g,p.kind);
  g.restore();
 }
}

// Temporary labels only. Keep them separate from the permanent landmarks
// so they never change the terrain, the trail or the buildings.
const pin=(id,name,framing={})=>({...plots.find(p=>p.id===id),name,...framing});
const southernSites=[
 pin('cutover','Facility',{width:242,depth:210}),
 pin('junction','Green Town',{z:mainStreet.z-49}),
 pin('midway','Amusement Park',{short:'Fun Park'}),
 {id:'lake-loop',name:'Lake Loop',x:lakes[1].x,z:lakes[1].z,width:14700,depth:18600},
 pin('landing','Marina'),pin('span-0','Inlet Bridge'),pin('span-1','Outlet Bridge'),
 ...plots.filter(p=>p.kind==='estate').map((p,i)=>({...p,name:'Lake House '+(i+1),short:String(i+1)}))
];

const nearHill=(id,name,x,z,width,depth)=>({id,name,x:houseHill.x+x,z:houseHill.z+z,width,depth,menuOnly:true});
const northernSites=[
 pin('hill','Estate',{x:houseHill.x-19,width:277,depth:236}),
 nearHill('mansion','Mansion',0,-34,101,98),
 nearHill('gate','Guard Towers',0,70,68,60),
 nearHill('solar','Solar & Wind',46,-43,118,124),
 pin('runner','River Turbine',{short:'Turbine',x:turbine.x+6,width:74,depth:76}),
 {id:'mirror',name:'Mirror Lake',x:lakes[0].x,z:lakes[0].z,width:32800,depth:36000,menuOnly:true},
 pin('span-3','North Bridge'),pin('span-2','South Bridge'),
 {id:'turnoff',name:'Estate Turnoff',x:hillDrive[0][0],z:hillDrive[0][1]-10,width:90,depth:86,menuOnly:true}
];
const cottages=plots.filter(p=>p.kind==='cabin').map((p,i)=>({...p,name:'Cottage '+(i+1),short:String(i+1),width:86,depth:91}));
const portCrash={id:'port-crash',name:'Port Crash',kind:'port',...busStop,width:39,depth:30,menuOnly:true};
export const temporarySites=[...southernSites,...northernSites,...cottages,portCrash];

// A fixed list makes closely spaced sites reachable even on a phone when
// map labels would collide. Selecting the same destination twice re-centres it.
export function populateSites(select){
 const options=[...nearCamp,...landmarks,portCrash];
 const groups=[['Near camp',['park','village','deposit']],['Landmarks',['mall','outpost','base','port']],['Industry',['lumber','works','dam']],['Gas stations',['fuel']],
  ['Rest stops',['rest']],['Convenience stores',['store']]];
 const sections=groups.map(([title,kinds])=>[title,options.filter(p=>kinds.includes(p.kind))]);
 sections.unshift(['Towns and villages',countySites],['Southern sites',southernSites.filter(p=>p.kind!=='estate')],['Mirror Lake',northernSites]);
 sections.push(['Lake houses',southernSites.filter(p=>p.kind==='estate')],['Mirror Lake cottages',cottages]);
 select.innerHTML='<option value="" disabled selected>Sites</option>'+sections.map(([title,sites])=>
   '<optgroup label="'+title+'">'+sites.map(p=>
    '<option value="'+p.id+'">'+p.name+'</option>').join('')+'</optgroup>').join('');
}
export const shadows={...remnantShadows,...groundsShadows,...cabinShadows,
 ...neighborhoodShadows,...estateShadows,...fairShadows,...lakeShadows,
 ...lumberShadows,...worksShadows,...damShadows,...mesaShadows,
 lodge:[9,7],fireLookout:[3.8,3.8],picnicTable:[1.45,1.03],
 outletDome:[12,12],outletAnchor:[18,13],outletTree:[3,3],
 outlet:[11,10],outletGate:[12,11],outletWing:[12,8],fuelRoof:[10,5],
 highwayShop:[9,5],restHall:[10,5],restPorch:[5,4],
 fortWard:[6,5],fortBlock:[13,6],
 fortHQ:[8,6],fortHall:[6,4],fortGate:[6,3],fortWatch:[2.5,2.5],fortHangar:[15,13],
 wharfRow:[4,4],pub:[7,6],saltHouse:[4,5],autoSales:[9,6],fishShop:[5,5],iceWorks:[13,9],towShop:[7,4],
 quayShed:[15,11],harborOffice:[11,9],light:[7,7]
};
