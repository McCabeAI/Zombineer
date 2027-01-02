import {lakeEdge,lakes,south} from './region.js';

// Survey each frontage on the shore itself. +Z points into the water, even
// where the shoreline turns away from the radial direction around the lake.
export function frontage(station) {
 const t=station*Math.PI/36,edge=a=>lakeEdge(lakes[1],a);
 const [x,z]=edge(t),[a,b]=edge(t-.0001),[u,v]=edge(t+.0001);
 const yaw=Math.atan2(b-v,u-a),s=Math.sin(yaw),c=Math.cos(yaw);
 const ring=south.rim;
 const i=Math.floor(station),f=station-i;
 const join=ring[i].map((n,j)=>n+(ring[(i+1)%ring.length][j]-n)*f);
 const start=[x-75*s,z-75*c],turn=[x-114*s,z-114*c];
 const bend=turn.map((n,j)=>(n+join[j])/2+(j?s:-c)*Math.sin(5*t)*46);
 return {x,z,yaw,drive:[start,turn,bend,join]};
}

// Unevenly spaced pockets of waterfront, with stretches of unbuilt shore.
const lots=[54,54.75,55.5,59.75,61,63.25,64.25,65.75,69,70,.5,2.5,3.25,6.5,
  14.75,16,17,21,22,22.75,27,34.5,37,38.5,39.5,43,43.75,48,49,51.5,52.25];
export const estates=lots.map((station,i)=>({...frontage(station),v:(i*3+Math.floor(i/4))%4+(i%5===3?8:i%3===2?4:0)}));
export const landing=frontage(57);
export const drives=[...estates,landing].flatMap(({drive})=>drive.slice(1).map(([x,z],i)=>[...drive[i],x,z,2.55]));
export function driveways(g,box){
 g.lineJoin='round';g.lineCap='round';
 g.beginPath();
 for(const [x,z,u,v] of drives){
  if(Math.min(x,u)>box.x1+5||Math.max(x,u)<box.x0-5||Math.min(z,v)>box.z1+5||Math.max(z,v)<box.z0-5)continue;
  g.moveTo(x,z);g.lineTo(u,v);
 }
 for(const [w,c] of [[5.8,'#a4956e'],[4.7,'#d1bc96'],[3.9,'#bab094']]){
  g.strokeStyle=c;g.lineWidth=w;g.stroke();
 }
}

export function bridgePlan({count}){
 const items=Array.from({length:count},(_,i)=>({
  type:'lakeSpan',x:(i-(count-1)/2)*8,z:0,scale:1,yaw:0,variant:i===0?1:i===count-1?2:0
 }));
 return {w:count*8+12,d:28,items,clear:(x,z,r)=>Math.abs(z)<5+r};
}
function lakeSpan(k,l,v){
 const dark='#2b4955',cream='#f6e2a6',orange='#cd6639';
 // Each span rests on a pier that goes down into the lake.
 k.box(0,-.22,0,1.3,.44,7.3,'#d2bea0');
 for(const z of [-2.5,2.5])k.cyl(0,-2.6,z,.55,4.5,'#ad967b',l?6:10);
 // At either end of the bridge the deck comes down to meet the road.
 const out=v===1?-1:v===2?1:0;
 k.box(-out*1.3,.064,0,out?5.4:8,.15,7.1,'#5a6366');
 if(out)k.beam([out*1.4,.064,0],[out*4,-.065,0],.15,7.1,'#5a6366');
 for(const i of [-2,2])if(i!==2*out)k.box(i,.149,0,1.82,.02,.14,cream);
 for(const side of [-1,1]){
  const z=3.28*side;
  k.box(0,out?.24:.3,z,8,out?.54:.42,.48,'#d2bea0');
  k.box(0,1.24,z,8,.2,.27,orange);
  k.box(0,.7,z,8,.09,.18,dark);
  for(let i=-3;i<4;i+=2)k.box(i,.8,z,.16,1,.2,dark);
  if(!v){
   k.box(0,2.24,z,8,.26,.24,dark);
   for(let i=-4;i<4;i+=4){
    k.beam([i,.4,z],[i+2,2.21,z],.22,.22,orange);
    k.beam([i+2,2.21,z],[i+4,.4,z],.22,.22,orange);
    if(l<2)k.cyl(i+2,2.25,z,.21,.4,cream,8,Math.PI/2);
   }
  }else{
   k.box(v===1?2.7:-2.7,1.16,z,1.1,2.38,1.06,'#ad967b');
   k.box(v===1?2.7:-2.7,2.38,z,1.3,.3,1.24,cream);
  }
 }
}
export const marinaPlan={
 w:154,d:190,
 items:[['boatClub',-27,-23,0],['boatClub',27,-28,1],['slips',-29,11,0],['slips',23,11,1]]
  .map(([type,x,z,variant])=>({type,x,z,variant,scale:1,yaw:0})),
 clear:(x,z,r)=>(Math.abs(x)<54+r&&z> -58-r&&z<42+r)||(Math.abs(x)<6+r&&z>=-77-r&&z<0)
};
export function paintLanding(g){
 g.fillStyle='#a89b7d';g.beginPath();g.roundRect(-52,-55,104,49,10);g.fill();
 g.fillStyle='#77756a';g.beginPath();g.roundRect(-49,-53,98,18,7);g.fill();
 g.fillRect(-3,-76,6,37);g.fillStyle='#baac90';g.fillRect(-5,-40,10,46);
 g.fillStyle='#eee1ab';
 for(let i=-44;i<45;i+=3.2)if(Math.abs(i)>6)g.fillRect(i,-50,.14,5);
 for(let i=-15;i<7;i++)g.fillRect(-4.8,i,9.6,.11);
}
function slips(k,l,v){
 const deck='#b17a45',wood='#795039',brass='#eba733';
 k.box(0,.74,-1,3,1.4,40,deck);
 k.box(0,.66,14,34,1.3,3,deck);
 // Piles under the walk and the head of the slips.
 for(let z=-18;z<13;z+=6)for(const x of [-1.2,1.2])k.cyl(x,-.9,z,.3,2.2,wood,8);
 for(const x of [-16,-8,8,16])k.cyl(x,-.9,14,.34,2.2,wood,8);
 for(let i=-2;i<=2;i++){
  if(v&&i===-1)continue;
  const x=i*8;
  k.box(x,.64,21,1.8,1.2,12,wood);
  k.box(x,1.23,21,1.94,.25,12,'#ddab6c');
  for(const z of [14,26]){
   k.cyl(x,.15,z,.39,4.3,wood,8);k.cyl(x,2.3,z,.41,.26,brass,8);
  }
 }
 if(l<2)for(let j=-20;j<13;j++)k.box(0,1.47,j,3,.05,.08,wood);
}
function boatClub(k,l,v){
 const dark='#344857',trim='#ffedb6',wood='#95573b',roof=v?'#9e4934':'#367673';
 k.box(0,3.4,0,31,6.8,15,wood);
 k.box(0,6.9,0,32,.62,16,trim);
 k.box(0,7.7,0,32,1.4,16,roof,l<2?.68:0);
 k.box(0,8.8,0,23,1,11,roof,l<2?.44:0);
 for(let i=-2;i<=2;i++){
  k.box(i*6,3.1,7.56,5.45,5.7,.23,dark);
  k.box(i*6,4.1,7.71,4.86,3.1,.1,v?'#223a42':'#538484');
  k.box(i*6,6,7.93,5.7,.43,1.2,trim);
 }
 if(v)return;
 k.cyl(0,10,0,4.2,6.2,trim,8);
 k.cyl(0,14,0,4,2.4,dark,8);k.cyl(0,16.1,0,5,2.25,roof,8,0,0,0,1.8);
 k.ring(0,10.4,4.15,1.52,.4,'#eb5736',16);
 for(const s of [-1,1])for(const q of [-1,1])k.box(s*1.07,10.4+q*1.07,4.16,.78,.78,.73,trim);
}
export const lakeModels={lakeSpan,slips,boatClub};
export const lakeShadows={slips:[2,15],boatClub:[16,8]};
