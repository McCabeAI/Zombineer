// Running water at Iron Ridge. It stands on the same soil the crew moves and
// only ever reads it, so digging, piling and grading all steer it with no
// rules of their own.
//
// PLACEHOLDER: an old mine drain feeds a small creek that leaves through a
// pipe under the ore road. Kevin has not said where water comes from here.
// Move it by changing `line`, `FLOW` and the two headwalls, nothing else.
//
// Every gallon is counted: what the drain let in is what is standing here,
// plus what left by the pipe, plus what ran off over the land to the east.
import {createWater} from './water.js';
import {readWater,writeWater,waterKeys} from './water-save.js';
import {createKit} from './kit.js';

// The water's patch of land is wider than the soil the crew can work.
const N=121,STEP=.25,HALF=60,SOIL=81,IN=(N-SOIL)/2,{min,max,hypot,sqrt,abs,exp}=Math;
export const FLOW=.1; // m³/s, about 1,600 US gallons a minute
// The drain runs on the height of water deep inside the mountain. Only water
// standing higher than any wall the crew can build would hold it back.
const HEAD=4,PUSH=1;
const line=[[-5.9,-6.7],[-4.9,-5.75],[-2.8,-6.1],[-.4,-7.1],[2,-6.9],[3.9,-5.9],[5.7,-6.75]];
const DEEP=[.34,.56],FLOOR=.34,BANK=.92,KEY='thing/iron-ridge-water';
const at=(x,z)=>Math.round(x/STEP)+HALF+(Math.round(z/STEP)+HALF)*N;

// The creek bed the map starts with, as metres cut from level ground.
const course=[];
for(let i=0;i<line.length-1;i++)for(let k=0;k<12;k++){
 const [a,b,c,d]=[line[max(0,i-1)],line[i],line[i+1],line[min(line.length-1,i+2)]],t=k/12;
 course.push([0,1].map(n=>.5*(2*b[n]+(c[n]-a[n])*t+(2*a[n]-5*b[n]+4*c[n]-d[n])*t*t+(3*b[n]-a[n]-3*c[n]+d[n])*t*t*t)));
}
course.push(line.at(-1));
export const bed=new Float64Array(SOIL*SOIL);
const wide=new Float32Array(N*N),normal=new Float32Array(N*N);
for(let n=0;n<N*N;n++){
 const i=n%N,j=Math.floor(n/N),x=(i-HALF)*STEP,z=(j-HALF)*STEP;
 let best=9,s=0;
 course.forEach(([u,v],i)=>{const d=hypot(x-u,z-v);if(d<best){best=d;s=i/(course.length-1)}});
 if(best>=BANK)continue;
 const t=min(1,(BANK-best)/(BANK-FLOOR)),deep=DEEP[0]+(DEEP[1]-DEEP[0])*s;
 const cut=Math.round(deep*t*t*(3-2*t)*10000)/10000;
 if(i<IN||j<IN||i>=N-IN||j>=N-IN)continue;
 wide[n]=cut;bed[i-IN+(j-IN)*SOIL]=cut;
 normal[n]=max(0,cut-deep+.15);
}
const near=([x,z],r)=>{const list=[];for(let n=0;n<N*N;n++)if(wide[n]>.25&&hypot((n%N-HALF)*STEP-x,(Math.floor(n/N)-HALF)*STEP-z)<r)list.push(n);return list};
const mouth=near(line[0],.36),pipe=near(line.at(-1),.36);

// PLACEHOLDER: the natural lay of the land, in metres. Nothing out there is
// dead level. The work area is a shallow hollow, lowest to the south-west,
// with a low way round to the creek's lower end. The land rises a foot all
// round except to the east, where water that fills the whole hollow runs off.
// It is too slight to see from above, so only the water knows about it.
const along=(x,z,path)=>{let d=99;for(let k=1;k<path.length;k++){const [a,b]=path[k-1],[c,e]=path[k],t=min(1,max(0,((x-a)*(c-a)+(z-b)*(e-b))/((c-a)**2+(e-b)**2)));d=min(d,hypot(x-a-t*(c-a),z-b-t*(e-b)))}return d};
const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
export const lie=new Float32Array(N*N);
for(let n=0;n<N*N;n++){
 const x=(n%N-HALF)*STEP,z=(Math.floor(n/N)-HALF)*STEP,r=hypot(x,z);
 const hollow=.13*exp(-((x+3)**2+(z-2.5)**2)/34),way=.055*exp(-(along(x,z,[[0,4],[5.5,2],[4.6,-5]])**2)/5);
 const east=x>0?smooth(1-abs(z+1)/3.5):0;
 lie[n]=(.3*smooth((r-7)/6)+.05*max(0,r-13))*(1-.72*east)-max(hollow,way)-.03*max(0,x-12)*east;
}
// Far edge of the patch: the land goes on, and so does the water.
const rim=[];
for(let n=0;n<N*N;n++)if(n%N===0||n%N===N-1||n<N||n>=N*N-N)rim.push(n);

// A stone wall with an iron pipe through it, facing local +Z.
export const walls=[{x:-6.25,z:-7.04,yaw:.8,scale:1},{x:6.09,z:-7.08,yaw:-.87,scale:1}];
export const fixtures=walls.map((p,i)=>({of:'wall'+i,x:p.x,z:p.z,yaw:p.yaw,w:.72,d:.2,lo:-.6,hi:.5,still:true}));
function headwall(k,lod=0){
 const stone=['#9d9182','#8a7d70','#aea08c','#7d7268'];
 for(let row=0;row<4;row++)for(let i=0;i<3;i++){
  const w=.47,x=(i-1)*w+(row%2?.07:-.05),y=-.42+row*.245;
  if(row===1&&i===1)continue;
  k.box(x,y,0,w-.025,.225,.34+.03*((i+row)%2),stone[(i*3+row*2)%4],lod?0:.035);
 }
 k.box(0,.48,0,1.5,.1,.44,'#b5a78f',lod?0:.03);
 k.cyl(0,-.215,.12,.17,.42,'#8a4a2c',lod?8:14,Math.PI/2);
 k.cyl(0,-.215,.32,.205,.07,'#a65c34',lod?8:14,Math.PI/2);
 k.cyl(0,-.215,.358,.135,.012,'#1f2a2b',lod?8:14,Math.PI/2);
}
export const ridgeWaterModels={headwall};

// Everybody starts from the same settled creek, worked out once.
let settled=null;
function calm(){
 if(!settled){
  const w=make(new Float32Array(N*N).map((_,n)=>lie[n]-wide[n]));w.depth.set(normal);w.inflow(mouth,mouth.map(()=>1),FLOW);w.run(60);
  settled={depth:w.depth.slice(),qx:w.qx.slice(),qz:w.qz.slice()};
 }
 return settled;
}
const make=ground=>createWater({nx:N,nz:N,step:STEP,ground,exits:[{nodes:pipe,slope:.02},{nodes:rim,slope:.03}]});

export function createRidgeWater(){
 const ground=new Float32Array(N*N);
 let water,soil,revision,owed,asleep,shot,watch,rate,version=0;
 const tally={made:0,piped:0,soaked:0};
 const self={size:N,step:STEP,ground,lie,tick,reset,save,restore,keys,audit,
  get depth(){return water.depth},get qx(){return water.qx},get qz(){return water.qz},
  // Changes whenever there is something new to draw.
  get version(){return version},get asleep(){return asleep},get owed(){return owed},get flow(){return rate}};
 function reset(){
  water=make(ground);const c=calm();water.depth.set(c.depth);water.qx.set(c.qx);water.qz.set(c.qz);
  Object.assign(tally,{made:0,piped:0,soaked:0,start:water.volume()});
  soil=null;owed=0;rate=FLOW;wake();
 }
 function wake(){asleep=false;watch=0;shot=null}
 // Dirt has moved. Water stays over its own patch of ground, higher or lower.
 function follow(next){
  if(next===soil&&next.revision===revision)return;
  soil=next;revision=soil.revision;
  const {cut,fill}=soil.layers;
  ground.set(lie);
  for(let n=0;n<SOIL*SOIL;n++)ground[n%SOIL+IN+(Math.floor(n/SOIL)+IN)*N]+=fill[n]-cut[n];
  water.exits[0].shut=pipe.reduce((h,n)=>h+ground[n]-lie[n],0)/pipe.length>-.12;
  water.disturbed();wake();version++;
 }
 function burst(dt){
  let top=-9;for(const n of mouth)top=max(top,ground[n]+water.depth[n]);
  rate=FLOW*sqrt(min(1,max(0,(HEAD-top)/PUSH)));
  water.inflow(mouth,mouth.map(()=>1),rate);
  water.run(dt);
  const [piped,soaked]=water.takeOut();
  tally.made+=rate*dt;tally.piped+=piped;tally.soaked+=soaked;
  if(!watch)shot={depth:water.depth.slice(),gone:tally.piped+tally.soaked,made:tally.made,piped:tally.piped};
  watch+=dt;
  if(watch<20)return;
  // Nothing has changed for a while, so nothing will until dirt moves.
  const {depth}=water,made=tally.made-shot.made,gone=tally.piped+tally.soaked-shot.gone;
  let moved=0;for(let n=0;n<N*N;n++)if(abs(depth[n]-shot.depth[n])>.0015)moved++;
  if(moved<4&&abs(made-gone)<=.01*max(made,.1)){asleep=true;self.share=gone?(tally.piped-shot.piped)/gone:1;self.steady=made/watch}
  watch=0;
 }
 // Runs on the site's own clock, watched or not. A slow phone may leave some
 // time owed, and catches up instead of skipping it.
 function tick(next,dt,budget=Infinity){
  follow(next);owed+=dt;
  if(asleep){
   const v=self.steady*owed;tally.made+=v;tally.piped+=v*self.share;tally.soaked+=v*(1-self.share);owed=0;return false;
  }
  const until=budget===Infinity?Infinity:performance.now()+budget;
  let ran=false;
  while(owed>1e-6&&!asleep){const dt=min(.25,owed);burst(dt);owed-=dt;ran=true;if(performance.now()>until)break}
  if(ran)version++;
  return ran;
 }
 // What is unaccounted for, in m³. Always next to nothing.
 function audit(){const held=water.volume();return {...tally,held,adrift:tally.start+tally.made-tally.piped-tally.soaked-held}}
 function keys(x0,z0){return [...waterKeys(x0-IN,z0-IN,N),KEY]}
 function save(world,x0,z0){
  if(!soil?.revision){for(const k of keys(x0,z0))if(world.get(k))world.remove(k);return}
  writeWater(world,x0-IN,z0-IN,N,water);
  world.set(KEY,{made:tally.made,piped:tally.piped,soaked:tally.soaked,start:tally.start,owed});
 }
 function restore(world,x0,z0){
  const r=world.get(KEY);
  if(!r||!['made','piped','soaked','start','owed'].every(k=>Number.isFinite(r[k])))return;
  const before=water.depth.slice();water.depth.fill(0);
  if(!readWater(world,x0-IN,z0-IN,N,water)){water.depth.set(before);return}
  for(const k of ['made','piped','soaked','start'])tally[k]=r[k];
  owed=max(0,r.owed);
  // Depths are kept to the millimetre. Put the rounding in the books.
  tally.start+=water.volume()-(tally.start+tally.made-tally.piped-tally.soaked);
  water.disturbed();wake();version++;
 }
 reset();
 return self;
}
