import test from 'node:test';
import assert from 'node:assert/strict';
import {TILE,ChunkCache} from '../src/valley.js';
import {along,bank,byLink,channel,coast,crossing,eachLink,groundRoads,lakes,
  hydro,routeNodes,settlements,sites,spans,trip,waterline} from '../src/region.js';
import {scenery} from '../src/scenery.js';
import {regionChunk} from '../src/wilds.js';

test('the trade route reaches the coast after 120 km, three walking days or four driving hours',()=>{
  assert(Math.abs(trip.length-120000)<.01);
  assert(Math.abs(trip.days-3)<1e-6);
  assert(Math.abs(trip.hours-4)<1e-6);
  assert.deepEqual(along(crossing,0),crossing[0]);
  const [x,z]=along(crossing,trip.length+1);
  assert.equal(z,sites.city.z);
  assert(Math.abs(x-coast(z))<50);
  assert(waterline(x,z)>0);
});

test('regional roads share a connected network with camp, mine entrance and each settlement',()=>{
  const links=[...eachLink,...groundRoads];
  const seen=new Set([String(crossing[0])]);
  let before;
  do {
    before=seen.size;
    for(const [a,b,c,d] of links){
      const u=String([a,b]),v=String([c,d]);
      if(seen.has(u)||seen.has(v)){seen.add(u);seen.add(v)}
    }
  } while(seen.size>before);
  for(const [x,z,u,v] of eachLink){
    assert(seen.has(String([x,z]))&&seen.has(String([u,v])));
  }
  const reached=links.filter(([x,z])=>seen.has(String([x,z])));
  for(const p of [...settlements,sites.camp,sites.mine]){
    assert(byLink(p.x,p.z,reached,p.kind==='mine'?13:5),p.name);
    assert(waterline(p.x,p.z)>0,p.name);
  }
});

test('every road crossing lies on a deck with dry abutments',()=>{
  const z=8210,x=channel(z);
  assert.equal(spans.length,4);
  const decks=[
    [x-95,z,x+95,z,.0001],
    [hydro.x-112,hydro.z-6,hydro.x+112,hydro.z-6,.0001],
    ...spans.map(({x,z,dx,dz,count})=>[x-4*count*dx,z-4*count*dz,x+4*count*dx,z+4*count*dz,.0001])
  ];
  for(const [a,b,c,d] of decks)assert(waterline(a,b)>0&&waterline(c,d)>0,'wet abutment');
  const wet=new Set();
  for(const [a,b,c,d,w] of eachLink){
    const n=Math.ceil(Math.hypot(c-a,d-b)/3);
    for(let i=0;i<=n;i++){
      const u=a+(c-a)*i/n,v=b+(d-b)*i/n;
      if(waterline(u,v)>=0)continue;
      const deck=decks.findIndex(p=>byLink(u,v,[p],0));
      assert(deck>=0,'road in open water at '+[u,v]);
      if(deck===0){
        assert.equal(v,z);
        assert(Math.abs(u-x)<95);
        assert(w<4);
      }else assert(w<=2.925);
      wet.add(deck);
    }
  }
  assert.equal(wet.size,decks.length);
  assert(bank(z)<95);
  for(const l of lakes)assert(waterline(l.x,l.z)<0);
});

test('both lakes have bridges with continuous decks and dry landings',()=>{
  for(const [i,p] of spans.entries()){
    const deck=scenery.filter(q=>q.site==='span-'+i&&q.type==='lakeSpan');
    assert.equal(deck.length,p.count);
    assert(waterline(p.x,p.z)<0);
    for(const [j,tile] of deck.entries()){
      const d=(j-(p.count-1)/2)*8;
      assert(Math.hypot(tile.x-p.x-d*p.dx,tile.z-p.z-d*p.dz)<.001);
      assert.equal(tile.yaw,p.yaw);
      assert.equal(tile.variant,j===0?1:j===p.count-1?2:0);
      if(tile.variant)assert(waterline(tile.x,tile.z)>0);
      assert(byLink(tile.x,tile.z,eachLink,-2.859));
    }
  }
});

test('authored scenery keeps the mine, settled areas and camp free of lookout towers',()=>{
  assert(!scenery.some(p=>p.type==='tower'));
  assert.equal(scenery.filter(p=>p.type==='mine').length,1);
  for(const p of scenery){
    assert([p.x,p.z,p.scale,p.variant,p.yaw].every(Number.isFinite));
    if(p.site==='port'&&['pier','light'].includes(p.type))assert(waterline(p.x,p.z)<0,p.type);
    else if(p.type==='lakeSpan')assert(spans.some((_,i)=>p.site==='span-'+i));
    else if(p.type==='riverBridge')assert(waterline(p.x,p.z)<0,p.type);
    else if(p.type==='timberPier'&&/^cabin-\d+$/.test(p.site))assert(waterline(p.x,p.z)<0,p.type);
    else if(p.type==='streamTurbine'&&p.site==='runner')assert.equal(channel(p.z),p.x);
    else if(p.site==='landing'&&p.type==='slips')assert(waterline(p.x,p.z)<0,p.type);
    else if(/^shore-\d+$/.test(p.site)&&p.type==='lakePier')assert(waterline(p.x,p.z)<0,p.type);
    else if(p.site==='dam'&&['sluice','penstock'].includes(p.type)){
      const flow=waterline(p.x,p.z);
      if(p.type==='penstock')assert.equal(flow<0,p.variant===0);
      else assert(flow<0,p.type);
    }
    else if(p.type!=='bridge')assert(waterline(p.x,p.z)>0,p.type);
    if(['mine','highrise','townhouse','market','barn','cottage'].includes(p.type)){
      assert(!byLink(p.x,p.z,eachLink,2),p.type);
    }
  }
});

test('regional chunks regenerate after eviction, with dry, unobstructed and unique centers',()=>{
  const cache=new ChunkCache(3,regionChunk), samples=[], centers=new Set(), sampled=new Set();
  const roads=[...eachLink,...groundRoads];
  for(const {x,z} of [...routeNodes,{x:channel(8210),z:8210}]){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const cx=Math.floor(x/TILE)+i,cz=Math.floor(z/TILE)+j;
      const items=cache.get(cx,cz);
      // Camp and the park share tiles. Check repeat reads for equality,
      // and count a center only once per distinct tile.
      const tileKey=String([cx,cz]);
      if(sampled.has(tileKey)){
        assert.deepEqual(items,samples.find(t=>t.cx===cx&&t.cz===cz).items);
        continue;
      }
      sampled.add(tileKey);
      samples.push({cx,cz,items});
      for(const p of items){
        assert.equal(Math.floor(p.x/TILE),cx);
        assert.equal(Math.floor(p.z/TILE),cz);
        assert.notEqual(p.type,'tower');
        assert(waterline(p.x,p.z)>0,p.type);
        assert(!byLink(p.x,p.z,roads,0),p.type);
        const key=String([p.x,p.z]);
        assert(!centers.has(key),key);
        centers.add(key);
      }
    }
  }
  assert(centers.size>0);
  for(const {cx,cz,items} of samples)assert.deepEqual(cache.get(cx,cz),items);
});
