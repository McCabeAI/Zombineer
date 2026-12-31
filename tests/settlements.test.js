import test from 'node:test';
import assert from 'node:assert/strict';
import {box,district,intersects} from '../src/districts.js';
import {streets} from '../src/streets.js';
import {createKit} from '../src/kit.js';
import {residence} from '../src/neighborhood.js';
import {storefront} from '../src/downtown.js';
import {townhouse,highrise} from '../src/urban-art.js';
import {green} from '../src/green.js';

// Check the footprints against actual meshes, including projecting awnings,
// roof overhangs and the different silhouettes used at each level of detail.
const models={residence,storefront,townhouse,highrise,green};
const bounds=new Map();
function dimensions({type,variant}){
  const key=type+':'+variant;
  if(!bounds.has(key)){
    let w=0,d=0,h=0;
    for(let lod=0;lod<3;lod++){
      const k=createKit();
      models[type](k,lod,variant);
      const geo=k.finish();
      assert(geo.index.count>0,key);
      geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      w=Math.max(w,-min.x,max.x);
      d=Math.max(d,-min.z,max.z);
      h=Math.max(h,max.y);
      geo.dispose();
    }
    bounds.set(key,{w,d,h});
  }
  return bounds.get(key);
}
const radius=p=>Math.hypot(p.x,p.z);
const address=p=>p.type+' at '+p.x.toFixed(1)+','+p.z.toFixed(1);
function footprint(p){
  const {w,d}=dimensions(p);
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const corners=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>
    [p.x+(c*u+s*v)*p.scale,p.z+(c*v-s*u)*p.scale]);
  return {...p,corners,axes:[[c,-s],[s,c]],radius:Math.hypot(w,d)*p.scale};
}
function separate(a,b){
  if(Math.hypot(a.x-b.x,a.z-b.z)>a.radius+b.radius)return true;
  return [...a.axes,...b.axes].some(([u,v])=>{
    const dot=([x,z])=>x*u+z*v;
    const p=a.corners.map(dot),q=b.corners.map(dot);
    return Math.min(...p)>=Math.max(...q)||Math.max(...p)<=Math.min(...q);
  });
}

function distanceToSegment([x,z],[a,b],[u,v]){
  const dx=u-a,dz=v-b;
  const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-a-t*dx,z-b-t*dz);
}
// Check both ends and the intervening strip. This catches the round caps of
// curved sidewalks as well as lots whose centre looks clear but one corner clips.
function offStreet(p,{path,r,walk}){
  const curb=r+walk;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    if(distanceToSegment([p.x,p.z],a,b)>p.radius+curb)continue;
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const strip={x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,radius:Math.hypot(curb,len/2),
      axes:[[dx/len,dz/len],[-dz/len,dx/len]],corners:[]};
    for(const [x,z] of [a,b])for(const s of [-1,1])
      strip.corners.push([x+s*curb*dz/len,z-s*curb*dx/len]);
    if(!separate(p,strip))return false;
    for(const end of [a,b])for(let j=0;j<4;j++){
      if(distanceToSegment(end,p.corners[j],p.corners[(j+1)%4])<curb)return false;
    }
  }
  return true;
}

const towns=['mill','ford','larch','heath','bell'];
for(const id of [...towns,'city']){
  test(id+' connects every local street and outbound route at shared knots',()=>{
    const {roads,routes}=streets[id];
    const seen=new Set(['0,0']);
    let before;
    do{
      before=seen.size;
      for(const {path} of roads)if(path.some(p=>seen.has(String(p))))
        for(const p of path)seen.add(String(p));
    }while(before!==seen.size);
    for(const {path} of roads){
      for(let i=1;i<path.length;i++){
        assert(seen.has(String(path[i])),String(path[i]));
        assert.notDeepEqual(path[i],path[i-1]);
      }
    }
    for(const direction of ['n','s','e','w']){
      const route=routes[direction];
      assert(route.length>1);
      assert.equal(String(route[0]),'0,0');
      for(const p of route)assert(seen.has(String(p)),direction);
    }
  });

  test(id+' has clear building footprints and unobstructed streets',()=>{
    const {lots,items,roads,common}=district(id);
    const paths=[box(common.x,common.z,0,common.w+7,.87),
      box(common.x,common.z+.5,0,1,common.d+8.5)];
    const buildings=items.filter(p=>Object.hasOwn(models,p.type)).map(footprint);
    assert.equal(buildings.length,lots.length+1);
    for(const lot of lots){
      const {w,d}=dimensions(lot);
      assert(w*lot.scale<=lot.w&&d*lot.scale<=lot.d,address(lot)+' exceeds reserved lot');
      assert(!paths.some(path=>intersects(lot,path)),address(lot)+' blocks a path into the common');
    }
    for(const [i,p] of buildings.entries()){
      for(const q of buildings.slice(0,i))assert(separate(p,q),address(p)+' overlaps '+address(q));
      for(const road of roads)assert(offStreet(p,road),address(p)+' crosses '+road.kind+' pavement');
    }
  });
}

for(const id of towns){
  test(id+' has a small commercial centre and mixed housing beyond it',()=>{
    const {lots}=district(id);
    const shops=lots.filter(p=>p.type==='storefront');
    const homes=lots.filter(p=>radius(p)>50);
    assert(shops.length>=3&&shops.length<lots.length/4);
    assert(shops.every(p=>radius(p)<55));
    assert(new Set(shops.map(p=>p.variant)).size>=2);
    assert(!lots.some(p=>p.type==='highrise'));
    assert(homes.some(p=>p.type==='townhouse'));
    assert(homes.filter(p=>p.type==='residence').length>homes.length/2);
    assert(new Set(homes.map(p=>p.yaw)).size>8);
  });
}

test('Eastport steps down in building height from the core through intermediate and outer neighborhoods',()=>{
  const {lots}=district('city');
  const meanHeight=a=>a.reduce((sum,p)=>sum+dimensions(p).h*p.scale,0)/a.length;
  const core=lots.filter(p=>radius(p)<50);
  const middle=lots.filter(p=>radius(p)>=50&&radius(p)<105);
  const edge=lots.filter(p=>radius(p)>=140);
  assert(core.some(p=>p.type==='highrise'));
  assert(middle.some(p=>p.type==='townhouse'));
  assert(edge.every(p=>p.type!=='highrise'));
  assert(edge.filter(p=>p.type==='residence').length>edge.length/2);
  assert(meanHeight(core)>meanHeight(middle)&&meanHeight(middle)>meanHeight(edge));
});
