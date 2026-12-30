import test from 'node:test';
import assert from 'node:assert/strict';
import {eachLink,groundRoads,sites} from '../src/region.js';
import {streets} from '../src/streets.js';
import {campRoadCount} from '../src/valley.js';

function publicRoads(){
  const links=eachLink.map(([x,z,u,v])=>[x,z,u,v,'regional']);
  for(const [id,{roads}] of Object.entries(streets)){
    const {x,z,name}=sites[id];
    for(const {path} of roads){
      for(let i=1;i<path.length;i++){
        const [a,b]=path[i-1],[c,d]=path[i];
        links.push([x+a,z+b,x+c,z+d,name]);
      }
    }
  }
  // Include all camp roads. In villages select the residential lane,
  // its connector and trade road by half width, excluding farm drives and footpaths.
  groundRoads.forEach(([x,z,u,v,w],i)=>{
    if(i<campRoadCount||w===1.1||w===.89||w>=3)
      links.push([x,z,u,v,i<campRoadCount?'camp':'village']);
  });
  return links;
}

function looseEnds(links){
  // At every joint, count distinct directions of travel. A regional
  // road and the local copy of that road can overlap with different
  // subdivisions. Two segments leaving in the same direction count once.
  const points=new Map();
  function visit(x,z,u,v,label){
    const key=x+','+z;
    const p=points.get(key)??{x,z,label,arms:new Set()};
    points.set(key,p);
    const len=Math.hypot(u-x,v-z);
    assert(len>0,'Zero-length '+label+' segment at '+key);
    p.arms.add(Math.round((u-x)/len*1e6)+','+Math.round((v-z)/len*1e6));
  }
  for(const [x,z,u,v,label] of links){
    visit(x,z,u,v,label);
    visit(u,v,x,z,label);
  }
  // A T-junction need not have a vertex in the middle of the crossing road.
  const loose=[];
  for(const {x,z,label,arms} of points.values()){
    if(arms.size>1)continue;
    const through=links.some(([a,b,c,d])=>{
      const dx=c-a,dz=d-b,t=((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz);
      return t>0&&t<1&&Math.hypot(a+t*dx-x,b+t*dz-z)<1e-6;
    });
    if(!through)loose.push(label+' ('+x+', '+z+')');
  }
  return loose;
}

test('public roads meet other roads across local and regional map layers',()=>{
  const loose=looseEnds(publicRoads());
  assert.equal(loose.length,0,'Unconnected road ends in world metres: '+loose.join(', '));
});

test('a duplicate road cannot hide a spur and a mid-segment junction connects',()=>{
  const links=[[0,0,10,0,'main'],[5,0,5,8,'spur'],[5,8,5,3,'overlay']];
  assert.deepEqual(looseEnds(links),['main (0, 0)','main (10, 0)','spur (5, 8)']);
});
