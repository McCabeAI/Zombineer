// All layout coordinates are metres, Y up. Visit order never changes a chunk.
export const CAMP={x:0,z:0}, TOWN={x:91,z:-60};
export const TILE=32;
export const TAU=Math.PI*2;
export function rng(seed) {
  let n=seed|0;
  return ()=>{ n=n+0x6d2b79f5|0; let x=Math.imul(n^n>>>15,n|1); x^=x+Math.imul(x^x>>>7,x|61); return ((x^x>>>14)>>>0)/4294967296; };
}
export const river=z=>-14+6*Math.sin(.078*z)-2*Math.sin(.159*z)+8*Math.sin(.025*z);
export const width=z=>4.2+.56*Math.sin(.096*z)+.29*Math.sin(.24*z);
export const shore=(x,z)=>Math.abs(x-river(z))-width(z);
export const roads=[];
function road(w,...points) {
  for(let i=1;i<points.length;i++) roads.push([...points[i-1],...points[i],w]);
}
road(1.12,[-23,10],[-13,10],[-8,9.5],[-1,7.5],[4,4.8],[5,1],[4,-3],[2.6,-6],[3.5,-13],[8,-18],[13,-19],[18,-24],[20,-30],[26,-34],[34,-33],[41,-35],[47,-42],[55,-47],[60,-54],[66,-58],[79,-59]);
road(.78,[-8,9.5],[-8,5],[-6,3.5],[-4,4],[-.5,5],[4,4.8],[8,4.2],[11,8]);
road(.74,[-5.7,3.5],[-5.9,-2.5],[-4.8,-4.1],[-2.2,-4.4],[2.6,-6]);
road(.8,[5,1],[9,.2],[14,-.7],[15,-6]);
road(.76,[-1,7.5],[-1,9.4],[.5,12],[.7,15.9],[3.4,17.5],[9,18.1]);
road(.96,[-23,10],[-28,11],[-36,9],[-43,10],[-48,14],[-52,23],[-58,26]);
road(1.25,[79,-59],[90,-60],[98,-60],[107,-59],[115,-56],[123,-57],[134,-64]);
for(const x of [78,90,102]) road(.97,[x,-77],[x+.6,-70],[x,-60],[x-1,-50],[x,-41]);
for(const z of [-77,-68,-50,-41])road(.92,[74,z+1],[79,z],[90,z-.4],[103,z],[111,z-1]);
road(.92,[70,-59],[70,-50],[74,-41],[83,-36],[90,-36],[102,-37],[112,-42],[115,-56],[113,-69],[109,-77],[94,-82],[77,-82],[71,-76],[70,-59]);
export function byRoad(x,z,margin=0){
 for(const [ax,az,bx,bz,w] of roads){
   const r=w+margin;
   if(x<Math.min(ax,bx)-r||x>Math.max(ax,bx)+r||z<Math.min(az,bz)-r||z>Math.max(az,bz)+r)continue;
   const u=bx-ax,v=bz-az,t=Math.max(0,Math.min(1,((x-ax)*u+(z-az)*v)/(u*u+v*v)));
   if((x-ax-u*t)**2+(z-az-v*t)**2<r*r)return true;
 }
 return false;
}
export const places=[];
function put(type,x,z,yaw=0,scale=1,variant=0){places.push({type,x,z,yaw,scale,variant});}
put('mill',-7.88,.4,.22);
put('tank',-.55,1,-.22,.96);
put('pipe',-5,.1);
put('garden',-3,-8.6,-.32,.95);
put('cottage',7.9,-4.2,-.48,1.17);
put('cargo',11.85,-2.35,.28);
put('logs',5.4,-8.1,-.35);
put('well',7.8,7,.48,1.03);
put('sign',3.3,2.4,.4);
put('cargo',-4.55,6.16,-.45,.82);
put('cottage',4.55,13.9,-.4,.96,2);
put('logs',8.4,13.7,-.25,.86);
put('bridge',river(10),10);
put('fence',11.4,9.5,-.4,.9,4);
put('fence',8.6,16.38,.17,.78,3);
put('fence',10.9,-6.4,-1.07,1,3);
put('fence',-9.25,-7.8,1.17,.9,3);
put('fence',-.5,-2.45,.22,.88,3);
put('fence',4.4,10.65,.04,.84,3);
put('tree',-.89,14.6,.12,.64,1);
put('pine',13.88,3.71,0,.73);
put('tree',-9.8,-12.8,.44,.84,1);
put('bush',-10.2,-10,0,.9);
put('bush',12.2,2.75,0,.78,1);
put('bush',2.2,-9.4,.5,.89);
put('bush',9.17,-.96,0,.62,1);
put('tree',14,-8.9,-.3,.96,0);
put('rock',-2.22,8.6,0,.71);
for(let [i,[x,z]] of [[-3.2,2.4],[1.25,-3.1],[6.1,-1.1],[3.8,6.73],[12,3],[-8.6,-4.3],[-2.1,8.1],[4.6,10],[11.6,9.45],[10.1,-.61],[1.6,2.38],[-3,13.8],[-7.42,4.38]].entries()){
 put('flowers',x,z,i*.7,.82+i%3*.1,i%2);
}
put('sign',17,-21,-.36);put('sign',54,-48,.32);
put('logs',30,-31,.32);put('cargo',-36,11,.34);
put('windmill',74,-72,.29,1.04);
put('barn',84,-73,-.45,.96);
put('garden',96,-73,.12,1.05);
put('garden',107,-73,-.12,.98,1);
put('garden',73.9,-64.2,-.16,.89,1);
put('shop',84,-64,.15,.94);
put('tank',95.3,-64.3,-.38,1.2);
put('shop',108.2,-64,-.25,.96,1);
put('tractor',85,-55,-.97,1.2);
put('shop',95.5,-55,.45,1.12,1);
put('cargo',80.9,-55.4,-.35,1.23);
put('cargo',103.65,-65,-.4,.82);
put('well',89,-60,.38,1.3);
put('logs',98,-79,.31);put('tractor',102.15,-79,.58,.88);
put('sign',71.35,-57.6,.52);
for(let [i,[x,z]] of [[79,-78],[82,-61.1],[88,-77.6],[100,-69.45],[88.8,-46.2],[106,-51.2],[71.3,-40.7],[110.6,-59.5],[92,-39],[80,-51],[77.3,-66.1],[87,-51.9],[111,-75.8]].entries()){
 put('bush',x,z,.45,.75,i%2);put('flowers',x+.69,z+.48,.3,.9,0);
}
for(let [x,z] of [[74,-79],[89.9,-81.5],[112,-69],[109,-39.2],[75,-36],[115,-62],[66,-50]])put('tree',x,z,.26,.75,1);
for(let i=0;i<5;i++){
 const x=74+i*8.55;
 put('cottage',x,-45.9,.4*(i%2?1:-1),1,i%3);
 if(i<4)put('fence',x+4.3,-46,1.57,.88,3);
 put(i%2?'cargo':'logs',x,-42.55,.23,.74);
 put('fence',x,-48.95,.07,.86,3);
}
for(let [x,z] of [[74,-55],[108,-55],[84,-86],[96,-86],[84,-32],[97,-33]])put('cottage',x,z,-.44,.97,2);
for(let [x,z] of [[68,-63],[68,-55],[112,-78],[115,-44],[78,-36],[106,-37]])put('tower',x,z,.28);
for(let z of [-72,-48])put('fence',68,z,Math.PI/2,1,6);
for(let x of [83.1,96,107])put('fence',x,-39.1,.045,1,5);
put('windmill',117.5,-50,-.28,.88);
export function wildChunk(cx,cz){
 const r=rng(Math.imul(cx,73856093)^Math.imul(cz,19349663)^1487),list=[];
 const baseX=cx*TILE,baseZ=cz*TILE;
 const add=(type,x,z,scale,variant=0,yaw=r()*TAU)=>list.push({type,x,z,scale,variant,yaw});
 const open=(x,z)=>(x/17)**2+(z/16)**2<1||Math.abs(x-92)<25&&Math.abs(z+59)<28;
 const near=(x,z,m)=>byRoad(x,z,m)||places.some(p=>Math.abs(p.x-x)<m+2.8&&Math.abs(p.z-z)<m+2.5);
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   let x=baseX+(i+.12+.76*r())*4,z=baseZ+(j+.12+.76*r())*4;
   let density=.49+.27*Math.cos(x*.152+z*.178)+.26*Math.sin(z*.273-x*.09)+.08*Math.sin(z*.06);
   if(open(x,z)||shore(x,z)<1.3||near(x,z,1.15))continue;
   let size=.65+.61*r();
   if(r()<density || (x>-27&&x<-20&&Math.abs(z)<16)){
    const t=r();
    add(t<.15?'pine':t<.24?'fir':'tree',x,z,size,t<.24?0:t<.42?2:t<.71?1:0);
    if(r()<.35)add('bush',x+1,z+1,size*.82,1);
   }else if(r()<.24)add('rock',x,z,.52+r()*.99,1);
 }
 for(let i=0;i<42;i++){
   let x=baseX+r()*TILE,z=baseZ+r()*TILE;
   if(shore(x,z)<.4||near(x,z,-.07))continue;
   let t=r();add(t<.14?'bush':t<.28?'pebble':t<.68?'flowers':'grass',x,z,.52+.74*r(),r()<.55?0:1);
 }
 // A bank row is owned by its Z interval and by the X interval containing
 // the jittered centre. Neighbours derive precisely the same candidates.
 for(let side of [-1,1])for(let i=0;i<32;i++){
   const bank=rng((baseZ+i)*389+side*923);
   const z=baseZ+i+bank(),x=river(z)+side*(width(z)+bank()*.98-.5);
   if(Math.floor(x/TILE)!==cx||Math.abs(z-10)<1.8||(side>0&&Math.abs(z)<3.9))continue;
   const t=bank();
   if(t<.58)add('rock',x,z,.45+bank()*.84,0);
   if(t>.45&&t<.72)add('bush',x+side*.7,z,.63+bank()*.57,1);
   if(t>.65)add('reed',x-side*.4,z,.62+bank()*.74);
 }
 return list;
}
export class ChunkCache {
 constructor(limit=384){this.limit=limit;this.items=new Map()}
 get(x,z){
   const id=x+','+z;
   let items=this.items.get(id);
   if(!items)items=wildChunk(x,z);else this.items.delete(id);
   this.items.set(id,items);
   if(this.items.size>this.limit)this.items.delete(this.items.keys().next().value);
   return items;
 }
}
