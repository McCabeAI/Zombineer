// Local +Z follows each machine. The working edge of the field stays at
// the header or the trailing tines, even in the distant mesh.
import {rng} from './valley.js';

const {sin,cos,ceil,abs}=Math;
const wheat=['#e6b447','#e3ab36','#f5cb60','#da992e'];
const clods=['#aa693e','#965837','#b67648','#874f35'];

// A strip tapers into the grass at both ends. Draw the lifted face of a
// furrow, or a much taller, gold-topped ridge for a row of standing grain.
function row(k,lod,x,start,end,width,t,standing){
 const steps=ceil((end-start)/[.86,1.84,4.7][lod]);
 let prev;
 for(let i=0;i<=steps;i++){
  const z=start+(end-start)*i/steps;
  const u=x+.064*sin(z*.87+t)+.039*cos(z*1.7-t);
  const edge=i===0||i===steps;
  const w=width*(edge?.34:1+.09*sin(z*4+t));
  const h=standing?(edge?.43:.82+.102*cos(t+z*3)):(edge?.032:.125+.028*sin(t+z*3));
  const left=[u-w,.009,z],right=[u+w,.009,z];
  const peak=[u-w*.16,h,z];
  const band=standing?[left,[u-w*.83,h*.79,z],peak,[u+w*.77,h*.78,z],right]:[left,peak,right];
  if(prev){
   const j=(i+Math.floor(abs(t)*9))%4;
   const shades=standing?['#b1822e',wheat[j],wheat[(j+1)%4],'#b58729']:[clods[j],'#714731'];
   for(let n=0;n<band.length-1;n++)k.quad(prev[n],band[n],band[n+1],prev[n+1],shades[n]);
  }
  if(standing&&!edge&&lod!==2){
   for(let j=-1;j<=1;j++){
    const a=u+j*.198,b=z+.32*sin(t*3+z+j*2),y=.97+.147*cos(t+j+z*1.8);
    k.tri([a-.118,.63,b],[a+.093,.63,b],[a+.051,y,b-.19],'#ffde74');
    if(!lod){
     k.tri([a-.097,.64,b-.142],[a+.141,.64,b-.066],[a-.097,y+.119,b-.24],'#ffe694');
     k.tri([a+.019,.74,b-.141],[a-.103,.74,b+.06],[a-.164,y,b+.19],'#efba45');
    }
   }
  }
  if(standing&&edge){
   for(let j=1;j<band.length-1;j++)k.tri(left,band[i?j+1:j],band[i?j:j+1],'#bd8a28');
  }
  prev=band;
 }
}

// Narrow, paired tyre prints stop at the rear axle. Cultivation erases
// the tracks behind the implement, while the combine leaves two long ruts.
function prints(k,lod,reaping){
 const rear=reaping?-2.55:-1.05,from=reaping?-12.5:-5;
 for(const s of [-1,1]){
  const x=s*(reaping?1.1:.88);
  const pt=(offset,z)=>[x+offset,.021,z];
  k.quad(pt(-.22,from),pt(-.2,rear),pt(.2,rear),pt(.22,from),'#8d653b');
  if(lod===2)continue;
  for(let z=from+.13;z<rear;z+=.33){
   for(const d of [-1,1])k.box(x+d*.108,.036,z,.257,.018,.098,'#63412b',0,0,d*.48);
  }
 }
}

function field(k,lod,v,reaping){
 const rand=rng(74833+197*v);
 // A weathered headland under both phases of the job. Unequal lengths,
 // exposed earth and little gaps soften the boundary with the grass.
 const limit=x=>12.7-.019*x*x+.49*sin(x*2.92+v)+.33*cos(x*6);
 const straw=reaping?['#ae8944','#ab833b','#b9934d','#b08b48','#ab904c']:['#ac9e50','#9d994a','#a09541','#a2994f','#aea05a'];
 let prior;
 for(let i=0;i<=36;i++){
  const x=(i-18)*.57;
  const next=[[x,.005,-limit(x)],[x,.005,limit(-x)]];
  if(prior)k.quad(...prior,next[1],next[0],straw[i%5]);
  prior=next;
 }
 const cut=reaping?3.69:-5.05;
 for(let i=0;i<32;i++){
  const x=(i-15.5)*.63,a=-limit(x),b=limit(-x);
  // The left side has already had a full pass. The centre pass stopped.
  const edge=reaping?2.84:2.18;
  const end=x<-edge?b:x>edge?a:cut+(rand()-.5)*.14;
  if(reaping&&end<b)row(k,lod,x,end,b,.366,i+v,true);
  if(!reaping&&end>a)row(k,lod,x,a,end,.346,i+v,false);
  // Short stubble in harvested lanes, or on the remaining unturned land.
  const near=reaping?a:end,far=reaping?end:b;
  if(near>=far)continue;
  for(let z=near+.47;z<far;z+=.68){
   const u=x+(rand()-.5)*.28,h=.12+rand()*.175;
   if(lod===2||lod===1&&rand()<.55)continue;
   if(abs(u)<1.61&&z<1.8)continue;
   const c=reaping?'#ffdf7d':'#e0ca73';
   k.tri([u-.086,.008,z],[u+.022,.008,z],[u-.047,h,z-.144],c);
   k.tri([u,.008,z],[u+.104,.008,z],[u+.134,h*.94,z-.117],c);
  }
 }
 // Leave a narrow windrow behind the combine, stopping at the straw chute.
 if(reaping){
  for(const x of [-5.65,0]){
   const end=x?11.6:-3.75;
   for(let z=-11.7;z<end-.42;z+=1.06){
    k.ball(x+.08*sin(z),.126,z,.381+.071*sin(z*4),.121,.877,'#d7ae55',lod===2?4:5);
   }
  }
 }
 prints(k,lod,reaping);
 if(lod===2)return;
 for(let i=0;i<(lod?150:480);i++){
  const x=rand()*20-10,z=(rand()*2-1)*limit(x);
  if(reaping){
   if(x<-2.84||x<2.84&&z<cut+.34)continue;
   const h=.98+rand()*.19;
   for(const d of [-1,1]){
    const u=x+d*.115;
    k.tri([u-.08,.68,z],[u+.08,.68,z],[u+d*.096,h,z-.181],i%3?'#ffe684':'#ffcf56');
   }
  }else if(x<-2.18||x<2.18&&z<cut){
   const r=.054+rand()*.092;
   k.ball(x,.101,z,r,r*.68,r*.79,clods[i%4],4);
  }else if(abs(x)>1.5||z>2.4){
   for(const d of [-1,0,1]){
    const a=x+d*.127;
    k.tri([a-.11,.01,z],[a+.047,.013,z],[a+d*.15,.29+rand()*.18,z-.135],d?'#8a892f':'#baba49');
   }
  }
 }
}

export const fieldModels={
 halfPlowed:(k,lod=0,variant=0)=>field(k,lod,variant,false),
 halfReaped:(k,lod=0,variant=0)=>field(k,lod,variant,true)
};
