import test from 'node:test';
import assert from 'node:assert/strict';
import {controller,RISE,RUN} from '../src/camera.js';
import {drivingTest,hitsSurvivor} from '../src/driving.js';

test('the number, helmet, boots and entire gold ring are one continuous target',()=>{
 const person={x:-1.9,z:4.5};
 for(const zoom of [.6,390/18,62]){
  const dims={cam:{x:0,z:1,zoom},w:390,h:844};
  const x=195-1.9*zoom,y=422+3.5*RISE*zoom,r=Math.max(12,zoom*.83);
  for(let sy=y-1.9*RUN*zoom-13;sy<=y;sy++)
   assert(hitsSurvivor(person,dims,x,sy));
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16;
   assert(hitsSurvivor(person,dims,x+r*Math.cos(a),y+r*.67*Math.sin(a)));
  }
  assert(!hitsSurvivor(person,dims,x-100,y));
 }
 const phone={cam:{x:0,z:1,zoom:390/18},w:390,h:844};
 assert(hitsSurvivor(person,phone,154,483));
 assert(!hitsSurvivor(person,phone,195,398)); // Taxi before the survivor
});

function surfaces(t){
 const events={},touches={};
 const canvas={addEventListener:(k,f)=>events[k]=f,hasPointerCapture:()=>true};
 const field={...canvas,addEventListener:(k,f)=>touches[k]=f,
  getBoundingClientRect:()=>({left:20,top:40,width:195,height:422})};
 const mocks={innerWidth:390,innerHeight:844,matchMedia:()=>({matches:true}),
  window:{ontouchstart:null,addEventListener(){}},document:{querySelectorAll:()=>[],querySelector:()=>({})}};
 for(const [k,v] of Object.entries(mocks)){
  const original=Object.getOwnPropertyDescriptor(globalThis,k);
  t.after(()=>original?Object.defineProperty(globalThis,k,original):delete globalThis[k]);
  globalThis[k]=v;
 }
 return {canvas,field,events,touches};
}

function setup(t){
 const {canvas,field,events,touches}=surfaces(t),hits=[],frames=[];
 const trial={active:true,field,bound:c=>c,detach(){}};
 controller(canvas,c=>frames.push(c),(x,y)=>{hits.push([x,y]);return true},trial);
 return {events,hits,frames,trial,touches};
}

function openTrial(t,kind='dozer'){
 t.after(()=>el('leave-drive').onclick());
 const {canvas,field,touches}=surfaces(t);
 const node=()=>({dataset:{},setAttribute(){},getAttribute(){},classList:{add(){},remove(){}}});
 const nodes={'drive-field':Object.assign(field,node(),{append(){}})};
 const el=id=>nodes[id]??=node();
 Object.assign(document,{getElementById:el,querySelector:el,createElement:node});
 let dims;
 const trial=drivingTest(()=>dims,()=>cycle,()=>{});
 const cycle=controller(canvas,(cam,name,w,h)=>{dims={cam,name,w,h}},trial.tap,trial);
 el('test-'+kind).onclick();
 // The browser delivered the touch to the field instead of its button.
 // Use the half-size preview above and allow a little drift at release.
 function tap(x,y){
  const contact={identifier:1,target:field,clientX:20+x/2,clientY:40+y/2};
  touches.touchstart({changedTouches:[contact]});
  contact.clientX+=3;contact.clientY+=2;
  touches.touchmove({changedTouches:[contact]});
  touches.touchend({changedTouches:[contact]});
  return el(kind+'-state').textContent;
 }
 return {el,tap,trial};
}

test('a map tap on the operator selects once, boards by the cab and queues the push',t=>{
 const {el,tap,trial}=openTrial(t);
 assert.equal(tap(195,494),'Tap the survivor');
 assert.equal(tap(104,505),'Tap the bulldozer');
 assert.match(el('dozer-detail').textContent,/Survivor selected/);
 assert.equal(tap(30,250),'Tap the bulldozer');
 assert.equal(tap(195,494),'Boarding');
 assert.equal(tap(195,212),'Boarding');
 assert.equal(el('dozer-detail').textContent,'Push queued');
 for(let i=0;i<60;i++)trial.tick(.05);
 assert.match(el('dozer-state').textContent,/^Pushing/);
});

test('the operator badge, boots and gold ring work with the check and either side of the dozer ring',t=>{
 const {el,tap}=openTrial(t);
 for(const [x,y,u,v] of [[104,484,269,512],[104,531,121,512],[85,531,195,448]]){
  assert.equal(tap(x,y),'Tap the bulldozer');
  assert.equal(tap(u,v),'Boarding');
  el('dozer-reset').onclick();
 }
});

test('touch-only selection reaches the survivor and taxi once, then maps the stop relative to the play area',t=>{
 const {touches,hits}=setup(t);
 const actor=name=>({tagName:'BUTTON',click:()=>hits.push(name)});
 const send=(type,target,x,y)=>{
  touches[type]({type,changedTouches:[{target,clientX:x,clientY:y,identifier:0}]});
 };
 for(const target of [actor('survivor'),actor('taxi'),null]){
  send('touchstart',target,97,268);
  send('touchend',target,98,269);
 }
 assert.deepEqual(hits,['survivor','taxi',[154,456]]);
 const car=actor('car');
 send('touchstart',car,97,268);
 send('touchcancel',car,97,268);
 send('touchend',car,97,268);
 send('touchstart',car,97,268);
 send('touchmove',car,132,268);
 send('touchend',car,132,268);
 assert.equal(hits.length,3);
});

test('a browser sending both pointer and native touch events triggers only one selection',t=>{
 const {touches,hits}=setup(t);
 const pointer={pointerType:'touch',pointerId:1,button:0,clientX:97,clientY:268};
 const native={changedTouches:[{...pointer,identifier:1}]};
 touches.pointerdown({...pointer,type:'pointerdown'});
 touches.touchstart(native);
 touches.pointerup({...pointer,type:'pointerup'});
 touches.touchend(native);
 assert.deepEqual(hits,[[154,456]]);
});

test('finger drift keeps the first contact, while drags, pinches and cancels never select',t=>{
 const {events,hits,frames,trial}=setup(t);
 trial.field=null;
 function finger(event,x=154,y=456,id=1){
  events[event]({type:event,pointerType:'touch',button:0,pointerId:id,clientX:x,clientY:y});
 }
 for(const [x,y] of [[158,460],[162,456],[154,463]]){
  finger('pointerdown');finger('pointermove',x,y);finger('pointerup',x,y);
 }
 assert.equal(frames.length,1);
 assert.deepEqual(hits,[[154,456],[154,456],[154,456]]);
 finger('pointerdown');finger('pointermove',194,456);finger('pointerup',194,456);
 assert.equal(frames.length,2);
 finger('pointerdown');finger('pointercancel');
 finger('pointerdown');finger('pointerdown',240,456,2);
 finger('pointerup',240,456,2);finger('pointerup');
 trial.active=false;
 finger('pointerdown');finger('pointermove',162,456);finger('pointerup',162,456);
 assert.equal(hits.length,3);
});

test('direct field taps can queue a dig during boarding and reload the new pile',t=>{
 const {el,tap,trial}=openTrial(t,'dig');
 const run=()=>{for(let i=0;i<66;i++)trial.tick(.1)};
 assert.equal(tap(195,383),'Tap the survivor');
 assert.equal(tap(271,401),'Tap the excavator');
 assert.equal(tap(195,365),'Tap soil to dig');
 assert.equal(tap(90,426),'Tap where to dump');
 assert.equal(tap(300,426),'Reaching');
 run();
 assert.equal(el('dig-load').textContent,'3,307 lb loose');
 assert.equal(tap(300,415),'Tap where to dump');
 run();
 assert.equal(el('dig-load').textContent,'2,866 lb loaded');
 tap(195,383);
 assert.match(el('dig-detail').textContent,/between the dashed rings/);
 tap(90,426);run();
 assert.equal(el('dig-load').textContent,'3,307 lb loose');
 el('dig-reset').onclick();
 assert.equal(el('dig-state').textContent,'Tap the survivor');
 assert.equal(el('dig-load').textContent,'');
});
