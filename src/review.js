// An opt-in camera guide. Keep the original plots unnamed so this never
// changes what either renderer reveals in an ordinary game.
import {landmarkBuildings,plots,landmarks} from './landmarks.js';
import {lakes,nearCamp,routeNodes} from './region.js';

export function reviewGuide(options){
 if(options.get('review')!=='1')return null;
 const plot=(id,name,view={})=>{
  const p=plots.find(site=>site.id===id);
  return {...p,name,...view};
 };
 const venue=(type,name,width)=>{
  // One camera target for the whole field of racks.
  const items=landmarkBuildings.filter(p=>p.type===type);
  const center=k=>items.reduce((sum,p)=>sum+p[k],0)/items.length;
  const x=center('x'),z=center('z');
  return {id:type,name,x,z,width,depth:width*.77};
 };
 const mesa=plot('cutover','Dunes Facility',{width:242,depth:210});
 const town=plot('junction','Green Town');
 // The main street runs along the south side of the park.
 town.z-=49;
 const fair=plot('midway','Amusement Park');
 const lake={id:'lake-loop',name:'Lake Loop',x:lakes[1].x,z:lakes[1].z,width:14700,depth:18600};
 const shore=[plot('landing','Marina'),plot('span-0','Inlet Bridge'),plot('span-1','Outlet Bridge')];
 const houses=plots.filter(p=>p.kind==='estate').map((p,i)=>({...p,name:'Lake House '+(i+1),short:String(i+1)}));
 const groups=[
  ['Quick visits',[mesa,town,fair,lake,...shore]],
  ['Close views',[venue('rockPortal','Facility Entrance',108),venue('solarRack','Solar Field',166),
    venue('gardenBridge','Town Park',189),venue('cinema','Cinema',130),venue('ballroom','Grand Ballroom',147),
    venue('icePalace','Ice Rink',151),venue('orbitWheel','Ferris Wheel',149)]],
  ['Region',routeNodes.filter(p=>!nearCamp.includes(p))]
 ];
 const byId=new Map([...groups.flatMap(([,sites])=>sites),...nearCamp,...landmarks,...houses].map(p=>[p.id,p]));
 const key=options.get('site');
 return {start:byId.has(key)?key:'valley',byId,groups,houses,shore,
   overview:[{...mesa,short:'Facility'},town,{...fair,short:'Fun Park'},lake]};
}
