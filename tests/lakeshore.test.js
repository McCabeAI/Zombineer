import test from 'node:test';
import assert from 'node:assert/strict';
import {estates,landing,drives} from '../src/lakeshore.js';
import {plots,landmarkBuildings,landmarkModels} from '../src/landmarks.js';
import {byLink,eachLink,waterline,south} from '../src/region.js';
import {regionChunk} from '../src/wilds.js';
import {TILE} from '../src/valley.js';
import {createKit} from '../src/kit.js';

const addresses=[...estates,landing];
const sites=addresses.map((_,i)=>plots.find(p=>p.id===(i<estates.length?'shore-'+i:'landing')));
function world(p,x,z){
 const s=Math.sin(p.yaw)*p.scale,c=Math.cos(p.yaw)*p.scale;
 return [p.x+x*c+z*s,p.z-x*s+z*c];
}

test('the 31 rotated estates and marina follow the waterline, with dry buildings and working pier landings',()=>{
 assert.equal(estates.length,31);
 const bounds=new Map();
 for(const [i,site] of sites.entries()){
  const {x,z,yaw}=addresses[i];
  assert.deepEqual([site.x,site.z,site.yaw],[x,z,yaw]);
  assert(Math.abs(waterline(x,z))<.01,site.id+' displaced from shore');
  for(const other of sites.slice(0,i))
   assert(Math.hypot(x-other.x,z-other.z)>245,site.id+' overlaps '+other.id);
  const items=landmarkBuildings.filter(p=>p.site===site.id);
  const marina=site.id==='landing';
  for(const type of (marina?['boatClub','slips']:['lakePier','lakeManor','lakePool']))
   assert.equal(items.filter(p=>p.type===type).length,marina?2:1,site.id+' '+type);
  for(const p of items)for(let l=0;l<3;l++){
   const key=[p.type,p.variant,l].join('/');
   if(!bounds.has(key)){
    const kit=createKit();landmarkModels[p.type](kit,l,p.variant);
    const mesh=kit.finish();mesh.computeBoundingBox();
    bounds.set(key,mesh.boundingBox);mesh.dispose();
   }
   const {min,max}=bounds.get(key);
   if(p.type==='lakePier'||p.type==='slips'){
    // The shore is curved and its normal differs for each address. Test
    // the gangway itself rather than the empty corners beside the berth.
    assert(waterline(...world(p,0,min.z))>4,site.id+' gangway misses land');
    assert(waterline(...world(p,0,max.z))< -15,site.id+' berth misses the lake');
    assert(waterline(p.x,p.z)< -4,site.id+' pier faces inland');
   }else for(const dx of [min.x,max.x])for(const dz of [min.z,max.z]){
    const pos=world(p,dx,dz);
    assert(waterline(...pos)>7,site.id+' '+key+' too close to water');
    assert(!byLink(...pos,drives,0),site.id+' '+key+' in the driveway');
   }
  }
 }
});

test('each drive reaches the lake road from its own entrance with dry, unobstructed shoulders',()=>{
 const rim=south.rim.map((p,i)=>[...p,...south.rim[(i+1)%south.rim.length],.02]);
 const checked=new Set();
 for(const [i,{drive}] of addresses.entries()){
  const site=sites[i];
  assert.deepEqual(drive[0],world({...site,scale:1},0,-75));
  assert(byLink(...drive.at(-1),rim,0),site.id+' misses lake road');
  assert(byLink(...drive.at(-1),eachLink,-2.8),site.id+' misses public network');
  for(let j=1;j<drive.length;j++){
   const [x,z]=drive[j-1],[u,v]=drive[j],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
   assert(len>0&&drives.some(([a,b,c,d,r])=>a===x&&b===z&&c===u&&d===v&&r>=2.5));
   const n=Math.ceil(len/4);
   for(let k=0;k<=n;k++)for(const side of [-1,1]){
    const a=x+dx*k/n+side*dz*2.9/len,b=z+dz*k/n-side*dx*2.9/len;
    assert(waterline(a,b)>5,site.id+' submerged shoulder');
    const cx=Math.floor(a/TILE),cz=Math.floor(b/TILE),key=cx+','+cz;
    if(checked.has(key))continue;
    checked.add(key);
    for(const p of regionChunk(cx,cz))
     assert(!byLink(p.x,p.z,drives,0),site.id+' '+p.type+' growing in driveway');
   }
  }
 }
});
