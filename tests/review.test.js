import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewGuide} from '../src/review.js';
import {plots,populateSites,landmarks} from '../src/landmarks.js';
import {routeNodes} from '../src/region.js';
import {groundDetail} from '../src/sand-track.js';
import {annotations,pinAt} from '../src/atlas.js';
import {preset,inside} from '../src/camera.js';

const guideFor=query=>reviewGuide(new URLSearchParams(query));
const guide=guideFor('review=1');
const screens=[[320,568],[375,667],[390,844],[430,932],[568,320],[667,375],[844,390],[768,1024],[1280,800]];
const pen=advance=>new Proxy({measureText:t=>({width:t.length*advance})},{get:(o,k)=>o[k]??(()=>{})});
function options(g){
 const select={};populateSites(select,g);
 return [...select.innerHTML.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
}

test('only an explicit review link can reveal or start at a review address',()=>{
 for(const q of ['','v=42','site=cutover','review=0&site=cutover','review=true','review=']){
  assert.equal(guideFor(q),null);
 }
 assert.equal(guide.start,'valley');
 for(const id of ['cutover','junction','midway','cinema','shore-30','dam']){
  assert.equal(guideFor('review=1&site='+id).start,id);
 }
 for(const id of ['invalid','__proto__','seam-0']){
  assert.equal(guideFor('review=1&site='+id).start,'valley');
 }
 assert.equal(options(null).length,22);
 assert.equal(options(guide)[0],'cutover');
 assert.equal(options(null).length,22);
 assert(!options(null).includes('cutover'));
 assert(!plots.find(p=>p.id==='cutover').name);
});

test('every menu entry resolves to a real view and every developed plot is reachable',()=>{
 const ids=options(guide);
 assert.equal(ids.length,new Set(ids).size);
 assert.deepEqual(new Set(ids),new Set(guide.byId.keys()));
 for(const p of [...routeNodes,...landmarks,...plots.filter(p=>!p.id.startsWith('seam-'))]){
  assert(ids.includes(p.id),p.id);
 }
 assert.equal(guide.houses.length,31);
 for(const [w,h] of screens)for(const id of ids){
  const site=guide.byId.get(id),cam=inside(preset(id,w,h,guide),w,h);
  assert([cam.x,cam.z,cam.zoom].every(Number.isFinite)&&cam.zoom>0,id);
  assert(Math.abs(cam.x-site.x)*cam.zoom<w/2&&Math.abs(cam.z-site.z)*cam.zoom<h/2,id);
  if(!routeNodes.includes(site)&&!landmarks.includes(site)&&id!=='lake-loop'){
   assert(cam.zoom>=groundDetail,id+' would hide its scenery');
  }
 }
});

test('the four review labels are separate tap targets on the initial map in both orientations',()=>{
 for(const [w,h] of screens)for(const advance of [6.1,7.6]){
  const cam=inside(preset('valley',w,h,guide),w,h);
  const hits=annotations(pen(advance),cam,w,h,guide);
  for(const {id} of guide.overview){
   const sign=hits.find(q=>q.id===id);
   assert(sign?.width>0,id+' missing at '+w+'×'+h);
   for(const f of [-.38,0,.38])assert.equal(pinAt(hits,sign.cx+f*sign.width,sign.cy),id);
   assert.equal(pinAt(hits,sign.x,sign.y),id);
  }
 }
});

test('zooming toward a waterfront address reveals a tappable pin with a matching menu entry',()=>{
 for(const p of [...guide.houses,...guide.shore]){
  const cam={x:p.x,z:p.z,zoom:.27};
  const hits=annotations(pen(7),cam,390,844,guide);
  assert.equal(pinAt(hits,195,422),p.id);
  assert(!annotations(pen(7),cam,390,844).some(q=>q.id===p.id));
 }
});
