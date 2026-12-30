import {landings,extent} from '../src/region.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createKit} from '../src/kit.js';
import * as homes from '../src/homes.js';
import * as farm from '../src/farm.js';
import * as works from '../src/waterworks.js';
import * as grove from '../src/grove.js';
import {ChunkCache, TILE, places, shore} from '../src/valley.js';
import {pitchAt, fingers, limits, moveCamera, preset, worldAt} from '../src/camera.js';

const models = {...homes, ...farm, ...works, ...grove};
function mesh(type, lod, variant = 0) {
  const k = createKit();
  models[type](k, lod, variant);
  return k.finish();
}

test('models have valid vertices and indices and simplify in the distance', () => {
  const main = ['cottage', 'barn', 'tank', 'mill', 'windmill', 'tree', 'garden', 'tractor'];
  for (const type of Object.keys(models)) {
    const counts = [0,1,2].map(lod => {
      const {attributes, index} = mesh(type, lod, type === 'fence' ? 3 : 0);
      const n = attributes.position.count;
      for (const a of Object.values(attributes)) {
        assert.equal(a.count, n, type);
        assert(a.array.every(Number.isFinite), type);
      }
      assert(index.count > 0 && index.count % 3 === 0, type);
      assert(index.array.every(i => i < n), type);
      return index.count;
    });
    if (main.includes(type)) assert(counts[0] > counts[1] && counts[1] > counts[2], type);
  }
});

test('camp props sit on dry ground, including their rotated corners', () => {
  const dry = ['cottage', 'logs', 'cargo', 'fence'];
  const camp = places.filter(p => Math.abs(p.x) < 20 && Math.abs(p.z) < 20);
  for (const type of dry) assert(camp.some(p => p.type === type), type);
  const wet = [];
  for (const {type, x, z, yaw, scale, variant} of camp.filter(p => dry.includes(p.type))) {
    const p = mesh(type, 0, variant).attributes.position;
    const c = Math.cos(yaw)*scale, s = Math.sin(yaw)*scale;
    let clearance = Infinity;
    for (let i=0; i<p.count; i++) {
      if (p.getY(i) > .35) continue;
      const u = x + c*p.getX(i) + s*p.getZ(i);
      const v = z - s*p.getX(i) + c*p.getZ(i);
      clearance = Math.min(clearance, shore(u,v));
    }
    // The ground shader perturbs the waterline by up to .375 m, then blends .11 m.
    if (!Number.isFinite(clearance) || clearance < .49) wet.push({type, x, z, clearance});
  }
  assert.deepEqual(wet, []);
});

test('negative chunks survive travel, eviction and a return across the origin', () => {
  const cache = new ChunkCache(2);
  const at = (x,z) => cache.get(Math.floor(x/TILE), Math.floor(z/TILE));
  const start = at(-.1, -.1);
  assert(start.length > 0);
  assert.strictEqual(at(-TILE, -TILE), start);
  assert.notDeepEqual(at(.1,.1), start);
  at(4*TILE, -6*TILE);
  assert.equal(cache.items.size, 2);
  const back = at(-TILE/2,-TILE/2);
  assert.notStrictEqual(back, start);
  assert.deepEqual(back, start);
});

for (const [w,h] of [[390,844],[430,932],[844,390],[1440,900]]) {
  test(`drag and pinch preserve the ground under the fingers at ${w}×${h}`, () => {
    const start = preset('camp', w, h);
    const {min,max} = limits(w,h);
    const a = {x:w*.3, y:h*.4}, b = {x:w*.5, y:h*.4};
    const drag = fingers([a]), pinch = fingers([a,b]);
    assert(Math.abs(pinch.x - w*.4)<1e-8 && Math.abs(pinch.span - w*.2)<1e-8);
    assert(fingers([a,a]).span > 0);
    const target = {x:w*.52, y:h*.72};
    for (const [from, ratio, expected] of [[drag,1,start.zoom], [pinch,2,start.zoom*2],
      [pinch,min/(2*start.zoom),min], [pinch,.015/start.zoom,.015], [pinch,1000,max]]) {
      const to = {...target, span:from.span*ratio};
      const next = moveCamera(start,from,to,w,h);
      assert(Math.abs(next.zoom-expected)<1e-8);
      const anchor = worldAt(start,from.x,from.y,w,h);
      const after = worldAt(next,target.x,target.y,w,h);
      assert(Math.hypot(anchor.x-after.x,anchor.z-after.z)<1e-8);
    }
  });

  test(`Region fits the destinations and can zoom out to all four edges at ${w}×${h}`, () => {
    const view = preset('valley',w,h);
    const {min} = limits(w,h);
    for(const {x,z} of landings){
      assert(Math.abs(x-view.x)*view.zoom < w/2);
      assert(Math.abs(z-view.z)*view.zoom*pitchAt(view.zoom) < h/2);
    }
    assert((extent.east-extent.west)*min < w);
    assert((extent.south-extent.north)*min*pitchAt(min) < h);
  });
}
