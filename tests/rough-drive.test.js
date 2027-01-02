import test from 'node:test';
import assert from 'node:assert/strict';
const nodes={},node=()=>({dataset:{},style:{},setAttribute(k,v){this[k]=v},getAttribute(){return ''},classList:{add(){},remove(){},toggle(){}},append(){},hidden:false,textContent:''}),el=id=>nodes[id]??=node(),made=[];
globalThis.document={getElementById:el,querySelector:el,querySelectorAll:()=>[],createElement:()=>{const n=node();made.push(n);return n}};
globalThis.matchMedia=()=>({matches:true});
const {drivingTest}=await import('../src/driving.js');
const {driveBounds,planTrip}=await import('../src/drive-route.js');
const {roughGround}=await import('../src/rough-ground.js');
const {ridge}=await import('../src/worksite.js');
const {sites}=await import('../src/sites.js');
const {actors}=await import('../src/driver.js');
const {live,changeAt}=await import('../src/lay.js');
const {nodeAt}=await import('../src/world-save.js');
const {fleet}=await import('../src/fleet.js');
const {canRun}=await import('../src/vehicle-mix.js');
const {screenAt}=await import('../src/camera.js');
const {clash,vehicle}=await import('../src/solids.js');

const {min,max,abs,hypot}=Math;
const taxi=fleet.groups.cars.find(p=>p.type==='taxi'&&canRun(p)&&p.x>driveBounds.west&&p.x<driveBounds.east&&p.z>driveBounds.north&&p.z<driveBounds.south);
const ground=roughGround(()=>ridge.world,()=>sites.version);
const at=(x,z)=>changeAt(ridge.world,x,z);
// The road south of the taxi, about 9 m across.
const ROAD={x:taxi.x+8.8,z:taxi.z+42};
const S=81,M=40;
// Shape the ground within ten metres of the middle of the road there.
function shape(f){
 const cut=new Float64Array(S*S),fill=new Float64Array(S*S);
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const h=f((i-M)/4,(j-M)/4);(h<0?cut:fill)[i+j*S]=abs(h)}
 ridge.world.writeGround(nodeAt(ROAD.x)-M,nodeAt(ROAD.z)-M,S,cut,fill);sites.version++;
}
const flat=()=>shape(()=>0);
function session(t){
 let dims={cam:{x:taxi.x,z:taxi.z,zoom:20},w:402,h:874};
 const trial=drivingTest(()=>dims,()=>({frame(c){dims={...dims,cam:c}},follow(c){dims={...dims,cam:c}}}),()=>{});
 t.after(()=>el('leave-drive').onclick());el('test-drive').onclick();el('pick-survivor').onclick();
 const title=()=>el('drive-instruction').textContent,tap=(p,up=0)=>{dims={...dims,cam:{...dims.cam,x:p.x,z:p.z}};const [x,y]=screenAt(p,dims,up);trial.tap(x,y)};
 const run=(until,most=90,each=()=>{})=>{let n=0;for(;n<most*60&&!until();n++){trial.tick(1/60);each(actors.moved.get(taxi))}return n/60};
 tap(taxi,.65);assert.equal(title(),'Tap a destination');run(()=>!actors.person,30);
 return {title,tap,run,get car(){return actors.moved.get(taxi)??taxi}};
}

test('drivers go round a pit when there is another way, and drive in when there is none',()=>{
 const goal={x:ROAD.x,z:taxi.z+62},bounds=driveBounds,plain=planTrip(taxi,goal);
 shape((x,z)=>abs(z)<3?-1:0);
 const round=planTrip(taxi,goal,new Map(),false,[],ground.changed(bounds));
 const inside=r=>r.points.some((p,i)=>i&&[...Array(20)].some((_,k)=>{const a=r.points[i-1],x=a.x+(p.x-a.x)*k/20,z=a.z+(p.z-a.z)*k/20;return ground.touched(x,z,0)&&at(x,z)<-.5}));
 assert(inside(plain));assert(!inside(round),'still through the pit');
 const into=planTrip(taxi,ROAD,new Map(),false,[],ground.changed(bounds));assert(into);assert(inside(into));
 assert(min(...into.points.slice(1).map(p=>p.speed))<3.1);
 flat();
 assert.deepEqual(planTrip(taxi,goal,new Map(),false,[],ground.changed(bounds)).points,plain.points);
});

test('a taxi sent into a pit gets stuck, can be towed out, and drives on',t=>{
 t.after(flat);shape((x,z)=>abs(x)<4&&abs(z)<4?-1:0);
 const s=session(t);s.tap(ROAD);s.run(()=>s.title()!=='Driving'&&s.title()!=='Skidding'||s.car.lift!==undefined&&at(s.car.x,s.car.z)<-.9,60);
 let low=0;s.run(()=>!['Driving','Skidding'].includes(s.title()),30,p=>{low=min(low,at(p.x,p.z)+(p.lift??0))});
 assert(low<-.8,'got down to '+low);
 // Now try to leave by driving at the far wall.
 s.tap({x:ROAD.x,z:ROAD.z+14});s.run(()=>!['Driving','Skidding','Reversing'].includes(s.title()),40);
 assert.equal(s.title(),'Stuck');assert.equal(el('tow-out').hidden,false);assert(at(s.car.x,s.car.z)<-.5);
 el('tow-out').onclick();assert.equal(s.title(),'Tap a destination');assert(!ground.touched(s.car.x,s.car.z,2));
 assert.equal(s.car.lift,undefined);
 s.tap(taxi);s.run(()=>s.title()==='Arrived'||s.title()==='Parked nearby',60);assert(hypot(s.car.x-taxi.x,s.car.z-taxi.z)<10);
});

test('a taxi goes over a low mound without stopping',t=>{
 t.after(flat);shape((x,z)=>.9*max(0,min(1,(9-abs(x))/3,(6-abs(z))/3)));
 const s=session(t);let up=0;s.tap({x:ROAD.x,z:ROAD.z+16});s.run(()=>s.title()==='Driving',20);
 s.run(()=>!['Driving','Skidding'].includes(s.title()),60,p=>{up=max(up,at(p.x,p.z)+(p.lift??0))});
 assert.equal(s.title(),'Arrived');assert(up>.7&&up<1.1,'up '+up);assert.equal(s.car.pitch,undefined);
});

test('a car stops for a digger on the road and carries on when they move',t=>{
 const s=session(t);let there=true;
 const who={x:ROAD.x,z:ROAD.z,soil:{revision:0,layers:{cut:new Float64Array(6561),fill:new Float64Array(6561)}},site:{space:{movers:()=>there?[-4,-3,-2,-1,0,1,2,3,4].map(x=>({of:x,x,z:0,r:.4,lo:0,hi:1.75})):[]}}};
 s.tap({x:ROAD.x,z:ROAD.z+18});live.unshift(who);t.after(()=>live.splice(live.indexOf(who),1));
 let close=99;s.run(()=>s.title()==='Waiting',40,p=>{close=min(close,hypot(p.x-ROAD.x,p.z-ROAD.z))});
 assert.equal(s.title(),'Waiting');s.run(()=>false,2,p=>{close=min(close,hypot(p.x-ROAD.x,p.z-ROAD.z))});assert(close>2.5,'came within '+close);
 there=false;s.run(()=>s.title()==='Arrived',40);assert.equal(s.title(),'Arrived');
});

test('a taxi left with its front over an edge can back off it, and one that is too far over is told it is stuck',t=>{
 t.after(flat);
 const over=(depth,z)=>{
  shape((a,b)=>b>-4&&b<5?-depth:0);const s=session(t);s.tap({x:ROAD.x,z:ROAD.z+z});
  s.run(()=>!['Driving','Skidding'].includes(s.title()),60);return s;
 };
 const back=s=>{s.tap({x:ROAD.x,z:s.car.z-6});s.run(()=>!['Driving','Skidding','Reversing'].includes(s.title()),30);return s.title()};
 const s=over(.6,-3);assert(s.car.pitch>.2,'nose down '+s.car.pitch);assert.equal(back(s),'Arrived');assert(s.car.z<ROAD.z-7);el('leave-drive').onclick();
 const deep=over(1.5,-2),{z}=deep.car;assert.equal(back(deep),'Stuck');assert.match(el('drive-detail').textContent,/Tow it out/);
 assert(abs(deep.car.z-z)<.5);assert.equal(el('tow-out').hidden,false);
});

test('a car left on ground that is then dug away or piled up stays on top of it',t=>{
 t.after(flat);flat();const s=session(t);s.tap(ROAD);s.run(()=>s.title()!=='Driving',60);assert(['Arrived','Parked nearby'].includes(s.title()));
 for(const h of [-.4,-1,0,.5,1.2]){
  shape((x,z)=>abs(x)<4&&abs(z)<5?h:0);s.run(()=>false,6);
  const p=s.car,y=at(p.x,p.z)+(p.lift??0);assert(abs(y-h)<.05,h+' car at '+y);assert(abs(p.pitch??0)<.05&&abs(p.roll??0)<.05);
 }
});

test('a sliding wreck stops short of a crew at work and ends up clear of them',t=>{
 t.after(flat);flat();const {random}=Math;t.after(()=>{Math.random=random});
 const hit=(p,l)=>clash(vehicle('taxi',{x:p.x,z:p.z,yaw:p.yaw},'car').map(s=>({...s,lo:-9,hi:9})),l,.03);
 // `crew` appears where the slide goes once it has begun.
 function crash(crew,faster,luck){
  Math.random=()=>luck;const s=session(t);for(let n=0;n<faster;n++)el('faster').onclick();
  s.tap({x:ROAD.x,z:ROAD.z+50});s.run(()=>!['Driving','Skidding'].includes(s.title()),40);
  const from={...s.car},who=crew&&{x:crew.x,z:crew.z,soil:{revision:0,layers:{cut:new Float64Array(6561),fill:new Float64Array(6561)}},site:{space:{movers:()=>[-.6,.6].map(x=>({of:x,x,z:0,r:.4,lo:0,hi:1.75}))}}};
  const people=who?[-.6,.6].map(x=>({of:x,x:who.x+x,z:who.z,r:.4,lo:-9,hi:9})):[];if(who)live.unshift(who);
  const before=hit(from,people);let worst=0;s.run(()=>s.title()!=='Spinout'&&/Get out/.test(el('drive-detail').textContent),12,p=>{worst=Math.max(worst,hit(p,people)?.depth??0)});s.run(()=>false,4,p=>{worst=Math.max(worst,hit(p,people)?.depth??0)});
  const end={...s.car},title=s.title();if(who)live.splice(live.indexOf(who),1);el('leave-drive').onclick();return {from,end,title,before,worst};
 }
 let tried=0,bad=[];
 for(const [faster,luck] of [[3,.02],[4,.02],[4,.1]]){
  const a=crash(null,faster,luck),dx=a.end.x-a.from.x,dz=a.end.z-a.from.z,d=hypot(dx,dz);assert(d>3);
  for(const k of [.4,.55,.7,.85,1,1.15,1.3])for(const side of [-2.2,-1,0,1,2.2]){
   const c={x:a.from.x+dx*k+side*dz/d,z:a.from.z+dz*k-side*dx/d},b=crash(c,faster,luck);if(b.before)continue;
   tried++;if(b.worst)bad.push([faster,luck,k,side,b.worst.toFixed(2)].join(' '));
  }
 }
 assert(tried>90);assert.deepEqual(bad,[]);
});
