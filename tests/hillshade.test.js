import test from 'node:test';
import assert from 'node:assert/strict';
import {createHillshade} from '../src/hillshade.js';

// Catches what would be painted, without a browser.
function view(x,z,span){
 let image=null;const sheet=()=>({width:1,height:1,getContext:()=>({createImageData:(w,h)=>image={width:w,height:h,data:new Uint8ClampedArray(4*w*h)},putImageData(){}})});
 const hills=createHillshade(sheet),s=402/span,v={s,x0:x-span/2,x1:x+span/2,z0:z-span,z1:z+span};
 const draw=()=>{image=null;hills.draw({drawImage(){}},v);return image};
 draw();for(let n=0;n<200&&hills.busy;n++)hills.tend(performance.now()+50);
 return {image:draw(),busy:hills.busy};
}
const kinds=({data})=>{let light=0,dark=0;for(let n=0;n<data.length;n+=4)if(data[n+3]>20)data[n]>200?light++:dark++;return {light,dark,all:data.length/4}};
test('hills and mountains have a sunny side and a dark one in wide views',()=>{
 for(const [x,z,span] of [[1500,1454,300],[3000,1000,500],[-26000,-20000,500]]){
  const {image,busy}=view(x,z,span),k=kinds(image);assert(!busy);
  assert(k.light>.08*k.all&&k.dark>.08*k.all,JSON.stringify(k));
 }
});
test('open water and the whole-region view are left as they were painted',()=>{
 assert.equal(kinds(view(60000,0,400).image).light,0);
 assert.equal(view(0,0,9000).image,null);
});
test('there is nothing to get ready for a view too wide to show hills',()=>{
 const hills=createHillshade(()=>({getContext:()=>({})}));
 assert.equal(hills.ahead({s:.003,x0:-60000,x1:60000,z0:-60000,z1:60000},0),true);
});
