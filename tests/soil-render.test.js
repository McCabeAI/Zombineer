import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoil,REACH_MAX} from '../src/soil.js';
import {soilPatch} from '../src/soil-render.js';
import {raster} from '../src/bake.js';

test('both views reuse the bed and show a full-depth cut and loose fill at maximum reach',()=>{
 const soil=createSoil(),update=soilPatch(),bed=update(soil);
 assert.equal(update(soil),null);
 for(let i=0;i<10;i++)soil.dump(REACH_MAX,0,soil.scoop(-REACH_MAX,0));
 assert.equal(update(soil),bed);
 const {position:p,color:c}=bed.attributes;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
  // Rounded between the nodes, never outside the ground around it.
  const around=[];for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++)around.push(soil.height(x+u*.25,z+v*.25));
  assert.ok(y>=Math.min(...around)-1e-5&&y<=Math.max(...around)+1e-5);
  if(y!==0)assert.equal(c.getW(i),1);
 }
 const {pixels,width,x,y}=raster(bed,0,12);
 for(let i=-98;i<=98;i++)assert.equal(pixels[(x+i+y*width)*4+3],255);
 assert.equal(pixels[3],0);
 // A reset creates a fresh field that can have the same revision.
 assert.equal(update(createSoil()),bed);
 assert.equal(update(createSoil()),bed);
 for(let i=0;i<p.count;i++)assert.equal(p.getY(i),0);
});

test('a ditch dug on a slant gets a straight lip, and level ground stays level',()=>{
 const soil=createSoil();
 // Steps of one cell across for every two along.
 for(let i=-10;i<=10;i++)for(let j=14;j<=26;j++)if(j>=20+Math.round(i/2)-2&&j<=20+Math.round(i/2)+2)soil.cutTo(i*.25,j*.25,1,1e9);
 const {position:p}=soilPatch()(soil).attributes,m=Math.sqrt(p.count),at=(i,j)=>p.getY(i+j*m);
 // Where the near lip crosses half depth, column by column.
 const lip=[];
 for(let i=80-12;i<=80+12;i++){
  let j=80+40+(i-80)/2|0;while(at(i,j)<-.5)j++;
  const a=at(i,j-1),b=at(i,j);lip.push((j-1+(-.5-a)/(b-a))*.125-(i-80)*.0625);
 }
 assert.ok(Math.max(...lip)-Math.min(...lip)<.13,'wobble '+(Math.max(...lip)-Math.min(...lip)));
 assert.equal(at(80,40),0);
});
