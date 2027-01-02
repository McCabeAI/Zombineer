import {fieldVariant} from './regrowth.mjs';
// All layout coordinates are metres, Y up. Visit order never changes a chunk.
// Positions below are local to the authored camp or village.
export const CAMP={x:0,z:0}, TOWN={x:-31000,z:5100};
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
road(1.12,[-23,10],[-13,10],[-8,9.5],[-1,7.5],[4,4.8],[5,1],[4,-3],[2.6,-6],[3.5,-13],[8,-18],[13,-19],[18,-24],[20,-30],[26,-34],[34,-33],[37,-34],[41,-36.6]);
// The mill path leaves the trade road beyond the bridge, clear of the stream.
road(.78,[-3.8,8.3],[-4.6,5.6],[-6,3.5],[-4,4],[-.5,5],[4,4.8],[8,4.2],[11,8]);
road(.74,[-6,3.5],[-5.9,-2.5],[-4.8,-4.1],[-2.2,-4.4],[2.6,-6]);
// Wrap the two cottage lanes around the existing tree and fenced yard.
road(.8,[5,1],[9,.2],[14,-.7],[15,-6],[17.65,-7.5],[18.35,-10.2],[17.65,-13.45],[16,-16],[13,-19]);
road(.76,[-1,7.5],[-1,9.4],[.5,12],[.7,15.9],[3.4,17.5],[9,18.1]);
road(.78,[11,8],[14.4,8.05],[16.5,10],[16.9,13.4],[15.6,16.05],[12.6,17.7],[9,18.1]);
road(.96,[-23,10],[-28,11],[-36,9],[-43,10],[-48,14],[-52,23],[-58,26]);
export const campRoadCount=roads.length;
// The trade road bends around a village green. Its 6.16 m carriageway
// accommodates two vehicles. Shorter lanes serve the farm and the homes.
export const tradeWay=[[41,-36.6],[44,-41],[48,-49],[53,-54],[61,-58],[69,-59],[80,-58],
 [88,-58.4],[96,-60],[108,-64],[116,-66],[123,-66.2],[134,-64],[143,-61],[151,-60],[161,-62]];
road(3.08,...tradeWay);

// Worn paths left by passing traffic. Offset the centre line using a
// running tangent so tyre tracks stay continuous through the bends.
export function tradeTracks(g,ink){
 g.save();g.strokeStyle=ink;g.lineCap='round';g.lineJoin='round';
 for(const offset of [-2.31,-.71,.71,2.31]){
  g.beginPath();
  tradeWay.forEach(([x,z],i)=>{
   const [a,b]=tradeWay[Math.max(i-1,0)];
   const [c,d]=tradeWay[Math.min(i+1,tradeWay.length-1)];
   const n=offset/Math.hypot(c-a,d-b);
   g[i?'lineTo':'moveTo'](x+n*(b-d),z+n*(c-a));
  });
  g.lineWidth=.58;g.globalAlpha=.072;g.stroke();
  g.lineWidth=.207;g.globalAlpha=.121;g.stroke();
 }
 g.restore();
}
// A farm lane and a separate loading lane. Leave the green between them open.
road(1.45,[66,-58.6],[64,-64],[63,-69],[63.7,-78],[63.2,-83.6]);
road(1.29,[63.2,-83.6],[55,-81],[49,-83]);
road(.63,[63.2,-83.6],[71,-85.3],[77.5,-86]);
road(1.68,[116,-66],[118,-73],[119,-78],[118,-82],[115,-83.7],[106,-84.8]);
road(.81,[118,-82],[124,-82.7],[130,-83.64]);
// The residential lane follows the contour south of the main crossing.
road(1.1,[53,-54],[53.2,-47.7],[56,-43],[61,-39.3],[68.7,-37.5],[76,-37],
 [83,-39],[93,-43],[101,-45],[108,-45.2],[118,-43],[124,-43],[132,-46],
 [137.8,-48.3],[141,-51.5],[142.5,-56],[143,-61]);
road(.89,[98,-60-2/3],[98.8,-54],[99,-49],[101,-45]);
// Short shared footways for the cottages beyond the lane.
road(.53,[68.7,-37.5],[68,-31],[69,-26.8],[72,-24.7],[77,-23.68],[84,-23.6],[87,-24]);
road(.51,[93,-43],[96.84,-38.5],[98.34,-33.58],[102,-28.11],[106.6,-27.35],
 [112,-28.5],[115.4,-29.8]);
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
for(let [i,[x,z]] of [[-3.2,2.4],[1.25,-3.1],[6.1,-1.1],[3.8,6.73],[12,3],[-8.6,-4.3],[-2.1,8.1],[4.6,10],[11.6,9.45],[10.1,-.61],[1.6,2.38],[-1.94,13.8],[-7.42,4.38]].entries()){
 put('flowers',x,z,i*.7,.82+i%3*.1,i%2);
}
put('sign',17,-21,-.36);
put('logs',30,-31,.32);put('cargo',-36,11,.34);
export const campPlaceCount=places.length;
put('sign',61,-62.8,.24);
put('sign',113,-70.68,-.21);
put('fence',82,-68.6,1.36,1.03,5);
put('fence',94.8,-76.2,.24,1.12,4);
put('fence',55,-35.7,-.19,1.1,4);
put('fence',109.72,-32.64,1.4,.9,4);
put('fence',125.7,-49.6,.24,1.03,3);
put('fence',78.81,-42.9,.7,.77,3);
put('fence',82.6,-20.38,-.11,1,5);
// Short approaches meet the outer edge of each yard, clear of the walls.
function frontage(type,x,z,yaw,scale,variant,to,depth,half) {
 put(type,x,z,yaw,scale,variant);
 const reach=depth*scale + half + .08;
 road(half,[x+Math.sin(yaw)*reach,z+Math.cos(yaw)*reach],to);
}
function house(x,z,yaw,variant,to,scale=1){
 frontage('cottage',x,z,yaw,scale,variant,to,2.55,.406);
}
// The farm lane is still wide enough for machinery. Only the storefront
// opens directly onto the trade road. Both barns have their own loading apron.
// Each pen has a separate approach connecting its gate to the farm lane.
frontage('paddock',45.65,-94.1,.163,1,0,[49,-83],5.54,1.44);
frontage('paddock',127.5,-95,-.096,1,1,[125.4,-82.93],5.54,1.45);
frontage('barn',63.8,-95.5,-.12,1.47,0,[63.2,-83.6],3.78,1.45);
frontage('barn',109.8,-95.7,.16,1.54,1,[110.7,-84.28],3.78,1.46);
frontage('market',90.55,-69.22,.135,1,0,[91.95,-59.2],4,1.47);
road(.68,[86.9,-63.77],[91.27,-63.7],[95.1,-65]);
put('cargo',84.12,-68.82,.33,.9);
put('cargo',96.83,-68.33,-.21,.89);
put('sign',96.94,-64.74,-.31,1.15);
put('fence',87.42,-75.33,.05,1,4);
put('fence',48.73,-78.37,-.08,.88,4);
road(.56,[54.6,-66.2],[55.17,-61.5],[57,-56]);
house(69.8,-69,.29,2,[73,-58.7],1.03);
put('tractor',55.88,-86.67,-.63,1.12);
put('fence',77.56,-102.06,.1,1.05,5);
put('cargo',54.85,-95.23,.21,.84);
put('logs',71.48,-88.66,.28,1);
put('cargo',100.6,-93.9,.27,.96);
put('logs',118.77,-87.45,-.26,.91);
put('fence',115.03,-103,-.11,1.05,5);
put('windmill',136.88,-86,-.29,.93);
put('tractor',123.04,-74.42,-.77,1.12);
frontage('tank',130.7,-76.1,-.32,1.18,0,[126.8,-65.44],2.4,.57);

// The camera demo has no simulation clock. Its review override lets us
// inspect successive growth periods without tying food to real time.
const periodParam=Number(new URLSearchParams(globalThis.location?.search || '').get('growth'));
const period=Number.isSafeInteger(periodParam)&&periodParam>=0&&periodParam<1000000?periodParam:0;
for (const [id,x,z,angle] of [[3,81.05,-94.3,.055],[1,76.55,-79.45,-.065],[2,106.4,-75.11,.122]]) {
  put('fallow',x,z,angle,1,fieldVariant(id,period));
}
// Two remnants of planted rows on either side of the west lane.
put('orchard',52.8,-71.93,-.12,1,fieldVariant(7,period));
put('orchard',91.42,-84.21,.078,1,fieldVariant(1,period));
// Houses share the lower two lanes. Short paths fan out to the front steps.
house(65,-48,.33,0,[68,-37.5]);
house(90.2,-50,-.24,1,[88.3,-41.1]);
house(106.7,-54,.14,2,[108,-45.2]);
house(118.4,-55,-.23,0,[115.4,-43.6],1.07);
house(132.8,-56,-.085,1,[132,-46]);
house(58.8,-31,.54,2,[65,-27]);
road(.406,[65,-27],[69,-26.8]);
house(76.2,-28,.13,0,[77,-23.68]);
house(88,-30,-.12,1,[87,-24]);
house(105,-33,.16,2,[106.6,-27.35]);
house(117,-35,-.19,0,[115.4,-29.8],1.12);
put('well',74.3,-47.05,.27,1.27);
road(.426,[74.5,-44.47],[75.9,-42],[78.2,-37.6]);
put('logs',59.98,-49.2,-.1,.93);
put('cargo',85.36,-49.1,.21,.8);
put('cargo',113.8,-54.4,-.33,.89);
put('logs',127.72,-53.1,-.23,.76);
put('cargo',81.92,-27,.3,.86);
put('logs',87.3,-34.7,.04,.91);
put('fence',65,-52.63,.17,.92,5);
put('fence',71.69,-42.3,.11,.84,3);
put('fence',94.55,-49.9,1.25,.81,4);
put('fence',118.3,-59.8,-.17,.96,4);
put('fence',84,-30.25,1.4,.91,3);
put('fence',119.2,-39.7,-.09,.95,4);
put('sign',57.14,-50.32,.39);
// Ordinary settlements have no defensive outposts.
// Mixed stands leave clear verges at the corners of the lanes.
for(const [i,[x,z,s]] of [
 [52.34,-103,.81],[48.75,-102.65,1.05],[43.45,-102.6,.66],[90.36,-102.83,.8],[90.88,-95.65,.76],[90.7,-93.3,.73],
 [92.9,-94.4,.94],[96.2,-95.4,.78],[123.6,-103.6,.97],[132,-103,.73],
 [52.7,-63.15,.62],[59.7,-65.18,.74],[49.76,-64.6,.78],[66.1,-79.9,.83],[66.7,-76.45,.73],
 [99.98,-86.96,.71],[102.71,-87.7,.63],[99.88,-100.11,.66],[98.28,-67.5,.74],[114.94,-71.54,.62],
 [58.7,-45.6,.64],[70,-50.9,.79],[73,-51.6,.94],[71.3,-45.05,.5],
 [86.5,-53.4,.62],[94.94,-54.49,.8],[103.22,-51.61,.61],
 [119.93,-48.6,.68],[121.45,-50.1,.72],[134.89,-50.3,.58],
 [63.53,-32,.78],[65,-34,.63],[71.85,-31.08,.94],[73.56,-33.1,.62],[61.3,-23.7,.82],[64,-22.5,.76],
 [76.9,-32.8,.65],[83.3,-33.5,.67],[90.3,-35.73,.89],[92.8,-34.92,.69],
 [107.6,-38.58,.64],[109.7,-40.32,.85],[111.54,-39.32,.74],[111.82,-41,.56],[121.87,-35.7,.72],[123.47,-37.83,.65],
 [114.8,-19.1,1.01],[117.4,-18.2,.68],[120.7,-19.9,.88],
 [100.6,-17.4,.81],[98,-15.1,.94],[96.3,-16.25,.86],[82.4,-12.5,.72],[78.5,-12.2,.65],
 [48.35,-35,.8],[51,-33.1,.75],[50,-39.3,.94],[49,-37.2,.86],[53.8,-36.7,.68],
 [95.5,-47,.82],[77.32,-63.2,.73],[78.8,-64.8,.81],[100.54,-66.62,.59],
 [126.08,-78.19,.82],[133.85,-79.91,.68],[140,-89.8,.72],[131.19,-86.63,.75],
 [54.76,-98.34,.62],[65.84,-104,.86],[61.07,-103.73,.66],[83.71,-47.92,.82],[81.47,-46,.73],
 [41.4,-70.6,.83],[43,-68,.99],[42.76,-73,.88],[41.68,-77,.68],
 [97.5,-91.68,.79],[92.4,-103.3,.61],[132.1,-82,.76],[82.4,-87.28,.52],
 [123.73,-56.38,.68],[125.3,-58.05,.93],[123.02,-58.76,.55],[126.65,-46.6,.78],
 [131,-36,.81],[132,-33,.87],[127.89,-35.74,.7],[126,-33.4,.95],
 [90.5,-23.9,.65],[67,-20.2,.82],[64.74,-19.4,.98],[71.84,-19.43,.66],
 [94.61,-24.35,.7],[103.6,-23.7,.72],[89.89,-91.43,.69],[84.65,-65.48,.64]
].entries()){
 put(i%5===0?'pine':'tree',x,z,i*1.2,s,i%3);
}
for(const [i,[x,z]] of [
 [44.62,-84],[60.5,-77.1],[52.1,-64.17],[60.7,-62.9],[67,-64],[75.6,-65],
 [55.9,-91.3],[72.1,-91.7],[85.9,-78.6],[84.4,-71.4],[96.3,-71.4],[96.84,-66.5],
 [101.5,-90.3],[114.08,-87.48],[118.18,-101],[97.2,-73.6],[115.12,-74.93],[125.3,-70.82],
 [59.6,-44.25],[62.7,-43.6],[69.5,-44],[71.1,-46.8],[77.11,-45.3],[75.8,-51.1],
 [85.96,-46.12],[92,-46],[104.2,-50.6],[110.7,-52.4],[121.25,-51],[127.23,-56],
 [53.74,-29],[80.18,-25.93],[72,-28.6],[91.8,-30.3],[91.92,-27.4],[100.48,-35.37],
 [112.13,-32.8],[121.78,-33.4],[111.51,-36.4]
].entries()){
 put('bush',x,z,.41,.76,i%2);
 put('flowers',x+.56,z+.49,.26,1.11,i%2);
}
export function wildChunk(cx,cz){
 const r=rng(Math.imul(cx,73856093)^Math.imul(cz,19349663)^1487),list=[];
 const baseX=cx*TILE,baseZ=cz*TILE;
 const add=(type,x,z,scale,variant=0,yaw=r()*TAU)=>list.push({type,x,z,scale,variant,yaw});
 const open=(x,z)=>(x/17)**2+(z/16)**2<1||(Math.abs(x-91)/49)**4+(Math.abs(z+60)/45)**4<1;
 const near=(x,z,m)=>byRoad(x,z,m)||places.some(p=>{
   const r=p.type==='fallow'||p.type==='orchard'||p.type==='paddock'?9:p.type==='barn'?8.2:p.type==='market'?6.4:0;
   return Math.abs(p.x-x)<m+(r||2.8)&&Math.abs(p.z-z)<m+(r||2.5);
 });
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   let x=baseX+(i+.12+.76*r())*4,z=baseZ+(j+.12+.76*r())*4;
   let density=.49+.27*Math.cos(x*.152+z*.178)+.26*Math.sin(z*.273-x*.09)+.08*Math.sin(z*.06);
   if(open(x,z)||shore(x,z)<1.3||near(x,z,1.15))continue;
   let size=.65+.61*r();
   if(r()<density || (x>-27&&x<-20&&Math.abs(z)<16)){
    const t=r();
    add(t<.15?'pine':t<.24?'fir':'tree',x,z,size,t<.24?0:t<.42?2:t<.71?1:0);
    if(r()<.35 && !(x>37&&x<148&&z<-8&&z>-113&&near(x+1,z+1,1.2)))add('bush',x+1,z+1,size*.82,1);
   }else if(r()<.24)add('rock',x,z,.52+r()*.99,1);
 }
 for(let i=0;i<42;i++){
   let x=baseX+r()*TILE,z=baseZ+r()*TILE;
   const inTown=x>37&&x<148&&z<-8&&z>-113;
   if(shore(x,z)<.4||near(x,z,inTown?1.47:-.07))continue;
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
 constructor(limit=384,generate=wildChunk){this.generate=generate;this.limit=limit;this.items=new Map()}
 get(x,z){
   const id=x+','+z;
   let items=this.items.get(id);
   if(!items)items=this.generate(x,z);else this.items.delete(id);
   this.items.set(id,items);
   if(this.items.size>this.limit)this.items.delete(this.items.keys().next().value);
   return items;
 }
}
