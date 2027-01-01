import test from 'node:test';
import assert from 'node:assert/strict';
import {controller} from '../src/camera.js';

function setup(t){
 const on={},ui={},frames=[],log=[];
 const canvas={addEventListener(){},hasPointerCapture:()=>true};
 const field={...canvas,addEventListener:(k,f)=>on[k]=f,
  getBoundingClientRect:()=>({left:20,top:40,width:195,height:422})};
 const globals={innerWidth:390,innerHeight:844,matchMedia:()=>({matches:true}),
  window:{ontouchstart:null,addEventListener:(k,f)=>ui[k]=f},
  document:{querySelectorAll:()=>[],querySelector:()=>({})}};
 for(const [key,value] of Object.entries(globals)){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key]);
  globalThis[key]=value;
 }
 const tool={
  begin(x,y){log.push(['begin',x,y]);return x>=20},
  move(x,y){log.push(['move',x,y])},
  end(x,y){log.push(['end',x,y])},
  cancel(){log.push(['cancel'])}
 };
 const trial={active:true,field,bound:c=>c,detach(){},get stroke(){return tool}};
 const camera=controller(canvas,c=>frames.push(c),(x,y)=>{log.push(['tap',x,y]);return true},trial);
 function touch(type,x=50,y=70,identifier=1,target=field){
  on['touch'+type]({changedTouches:[{identifier,clientX:x,clientY:y,target}]});
 }
 function pointer(type,x=50,y=70,pointerType='mouse'){
  on[type]({type,pointerId:1,button:0,clientX:x,clientY:y,pointerType,target:field});
 }
 return {camera,frames,log,touch,pointer,ui};
}

test('terrain strokes use scaled field coordinates through release, without panning or duplicate taps',t=>{
 const {touch,pointer,log,frames}=setup(t);
 pointer('pointerdown',50,70,'touch');
 touch('start');touch('move',140,205);
 pointer('pointerup',150,215,'touch');
 touch('end',150,215);
 pointer('pointerdown');pointer('pointermove',100,205);pointer('pointerup',110,215);
 pointer('lostpointercapture');
 assert.deepEqual(log,[['begin',60,60],['move',240,330],['end',260,350],
  ['begin',60,60],['move',160,330],['end',180,350]]);
 assert.equal(frames.length,1);
});

test('pinching rolls back only the draft and zooms from the latest contact without painting on release',t=>{
 const {touch,log,frames}=setup(t);
 touch('start');touch('move',65,70);
 touch('start',105,70,2);touch('move',145,70,2);
 assert.equal(frames[1].zoom,frames[0].zoom*2);
 touch('end',145,70,2);touch('move',100,70);touch('end',100,70);
 assert.notEqual(frames.at(-1).x,frames[1].x);
 assert.deepEqual(log,[['begin',60,60],['move',90,60],['cancel']]);
 touch('start');touch('end');
 assert.deepEqual(log.slice(-2),[['begin',60,60],['end',60,60]]);
});

test('interrupted strokes cannot commit and the next contact starts fresh',t=>{
 const {touch,pointer,log,ui,camera,frames}=setup(t);
 for(const interrupt of [()=>touch('cancel'),ui.blur,ui.resize,()=>camera.frame(frames[0])]){
  touch('start');interrupt();touch('move',100,80);touch('end');
 }
 pointer('pointerdown');pointer('lostpointercapture');pointer('pointerup');
 assert.deepEqual(log,Array.from({length:5},()=>[['begin',60,60],['cancel']]).flat());
 touch('start');touch('end');
 assert.deepEqual(log.slice(-2),[['begin',60,60],['end',60,60]]);
});

test('declined strokes retain tap and drag behavior while button targets bypass the tool',t=>{
 const {touch,log,frames}=setup(t);
 touch('start',25);touch('end',26);
 touch('start',25);touch('move',60);touch('end',60);
 const button={tagName:'BUTTON',click:()=>log.push(['button'])};
 touch('start',90,120,1,button);touch('end',90,120,1,button);
 assert.deepEqual(log,[['begin',10,60],['tap',10,60],['begin',10,60],['button']]);
 assert.equal(frames.length,2);
});
