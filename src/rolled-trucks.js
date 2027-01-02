import {coach,metal as M,sides,tint} from './coachwork.js';
import {truck} from './trucks.js';
import {van} from './coaches.js';
// Trucks that went over. Build each one upright, tear it about, then lay it
// on its side with the belly showing.
export const rolledSizes={sideTruck:[3.5,7.8],sideTanker:[3.55,8.2],sideVan:[2.22,5.16]};
const {max,min,sin,exp}=Math,H=Math.PI/2;
// Frame, driveline and springs, seen only from below.
function belly(k,g,{fore,rears,length,y,half,burnt}){
 const {near,mid}=g,frame=burnt?'#54443c':'#5d6264',pipe=burnt?M.rust:M.steel,end=length/2;
 k.box(0,y-.02,0,half*1.5,.08,length-.7,M.dark);
 for(const s of sides)k.box(s*half*.5,y-.1,0,.13,.18,length-.5,frame,near?.03:0);
 if(!mid)return;
 const count=near?6:4;
 for(let i=0;i<count;i++)k.box(0,y-.08,-end+.6+i*(length-1.2)/(count-1),half,.12,.12,frame);
 k.box(0,y-.1,fore-.3,half*.6,.3,1.0,M.iron,near?.07:0);
 k.cyl(0,y-.1,fore-1.05,half*.17,.7,'#747a77',near?12:7,H,0,0,half*.12);
 k.rod([0,y-.08,fore-1.3],[0,y-.08,rears[0]],.055,pipe,near?8:5);
 for(const z of [fore,...rears]){
  k.ball(0,y-.12,z,half*.2,half*.18,half*.2,M.iron,near?10:6);
  k.cyl(0,y-.12,z,.075,half*1.7,frame,near?8:5,0,0,H);
  if(near)for(const s of sides)for(let i=0;i<3;i++)k.box(s*half*.62,y-.16+i*.03,z,.09,.022,1.1-i*.28,M.dark);
 }
 k.cyl(half*.28,y-.12,fore-2.1,.13,.8,M.rust,near?12:7,H);
 g.path([[half*.28,y-.12,fore-.6],[half*.28,y-.12,-end+1.9],[half*.42,y-.1,-end+.35]],.045,pipe,near?7:4);
 if(near){k.box(-half*.3,y-.13,fore-1.9,.34,.22,.8,'#8a8f88',.06);for(const t of sides)k.box(-half*.3,y-.13,fore-1.9+t*.24,.36,.235,.05,M.dark,.01)}
}
function lay(k,lod,v,type){
 const g=coach(k,lod),{near,mid}=g,[width,length]=rolledSizes[type],small=type==='sideVan',burnt=v===3,tank=type==='sideTanker';
 const X=length/2-.005,half=small?1.105:1.345,rise=small?.86:tank?.98:.95,w=width/2-.006;
 const dent=(x,y,z)=>{
  // A long gash and a buckled roof where it slid.
  const u=exp(-((z+1.3)**2)/1.6),top=max(0,y-(small?1.3:1.7));
  return [x-u*max(0,x)*.14*max(0,sin(y*3.2+z*2))*(small?.3:1),y-top*u*.07+u*top*.05*sin(z*6+x*2),max(-X,min(X,z))];
 };
 k.warp((x,y,z)=>{const [a,b,c]=dent(x,y,z);return [max(-w,min(w,w-.01-b*rise)),max(0,a+half-.05),c]},()=>{
  if(small)van(k,lod,v,'deliveryVan',v%2?0:3);else truck(k,lod,v,v%2?1:0,tank?'fuelTruck':'boxTruck');
  const e=length/2;
  belly(k,g,small?{fore:e-.95,rears:[-e+1.05],length,y:.42,half:.9,burnt}:{fore:e-1.15,rears:[1.12-e,2.37-e],length,y:.72,half:1.05,burnt});
  if(mid&&burnt&&!tank){
   const x=small?1.05:1.205;
   for(const [y,z,r] of small?[[.95,1.3,.2],[1.75,-1.1,.3]]:[[1.2,2.6,.34],[2.8,-2.2,.45],[1.5,-.4,.3]])k.cyl(x,y,z,r,.02,M.soot,near?11:7,0,0,H);
  }
 },near?.7:0);
}
export const rolledModels=Object.fromEntries(Object.keys(rolledSizes).map(type=>[type,(k,lod=0,v=0)=>lay(k,lod,v,type)]));
