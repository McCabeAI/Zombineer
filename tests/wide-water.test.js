import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document??={getElementById:()=>null};
const {createWaters}=await import('../src/waters.js');
const {createWorld,NODE}=await import('../src/world-save.js');
const {land}=await import('../src/land.js');
const {channel}=await import('../src/region.js');
const {live}=await import('../src/lay.js');
const {memory}=await import('./memory-store.js');
const {abs,max,min,round}=Math,Z=120,X=-13,S=81;
// A bank of dirt right across the river.
function block(world){
 const ci=round(X/NODE)-40,cj=round(Z/NODE)-40,cut=new Float64Array(S*S),fill=new Float64Array(S*S),top=min(land(X-12,Z),land(X+12,Z))+.3;
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const x=(ci+i)*NODE,z=(cj+j)*NODE,d=abs(z-Z),h=top-max(0,d-1.2)*.8-land(x,z);if(h>0&&d<6)fill[j*S+i]=h}
 world.writeGround(ci,cj,S,cut,fill);
}
const over=(f,z)=>{const {view:v,water:w}=f,n=round(channel(z))-w.nodeX+(round(z)-w.nodeZ)*v.size;return v.ground[n]+v.depth[n]-v.lie[n]-v.rest[n]};
test('a river held back rises and runs dry far beyond the dig, loses nothing, and is the same after closing the game',async()=>{
 live.length=0;const disk=memory(),world=createWorld(disk),waters=createWaters(()=>world);block(world);
 const at={x:X,z:Z},b=waters.body([at],at);waters.reread();
 for(let t=0;t<75;t+=.1)waters.tick(.1,Infinity);
 const [f]=waters.fars;assert(f&&b.far===f,'a wide window took over');
 assert(over(f,60)>.05,'up at 60 m '+over(f,60));assert(over(f,180)<-.03,'down at 60 m '+over(f,180));
 // No step where the two grids meet.
 assert(abs(over(f,Z-b.half-2)-over(f,Z-b.half+3))<.05&&abs(over(f,Z+b.half+2)-over(f,Z+b.half-3))<.05);
 for(const w of [b.water,f.water]){const a=w.audit();assert(abs(a.adrift)<.01,'adrift '+a.adrift)}
 waters.save();await world.flush();
 const again=createWorld(disk),next=createWaters(()=>again);await next.restore();
 for(let n=0;n<4;n++)await next.visit(at);
 next.tick(.01,Infinity);
 assert.equal(next.fars.length,1);assert(next.list[0].far===next.fars[0]);
 assert(abs(over(next.fars[0],60)-over(f,60))<.02,'kept '+over(next.fars[0],60));
});
