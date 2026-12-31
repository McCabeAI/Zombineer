import test from 'node:test';
import assert from 'node:assert/strict';
import {controller,RISE,RUN} from '../src/camera.js';
import {hitsSurvivor} from '../src/driving.js';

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

test('finger drift keeps the first contact, while drags, pinches and cancels never select',t=>{
 const events={},hits=[],frames=[];
 const canvas={addEventListener:(k,f)=>events[k]=f,hasPointerCapture:()=>true};
 const mocks={innerWidth:390,innerHeight:844,matchMedia:()=>({matches:true}),
  window:{addEventListener(){}},document:{querySelectorAll:()=>[],querySelector:()=>({})}};
 for(const [k,v] of Object.entries(mocks)){
  const original=Object.getOwnPropertyDescriptor(globalThis,k);
  t.after(()=>original?Object.defineProperty(globalThis,k,original):delete globalThis[k]);
  globalThis[k]=v;
 }
 const trial={active:true,bound:c=>c,detach(){}};
 controller(canvas,c=>frames.push(c),(x,y)=>{hits.push([x,y]);return true},trial);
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
