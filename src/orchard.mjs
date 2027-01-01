import { orchardPatches } from './regrowth.mjs';

const bark='#654128', wood='#90603b', cut='#e5b26f';
const greens=[
  ['#547e35','#73a246','#88b245','#abcd4c'],
  ['#477638','#648f3c','#80a546','#99c249'],
  ['#6d8d32','#8ca63b','#9eba40','#b6ce48']
];

// Each fruit has a fixed seat on an outward-facing lobe of the canopy.
const apples=[
  [-.94,3.38,1.56],[-.36,3.03,1.61],[.99,3.68,1.51],
  [.44,3.66,1.59],[-.37,4.45,.81],[1.64,3.21,1.36]
];

export function orchard(k,lod=0,variant=0) {
  const near=lod===0, far=lod===2;
  const limb=(a,b,r,c=bark)=>k.rod(a,b,r,c,near?7:4);
  const trunk=(x,z,h,r)=>k.cyl(x,h/2,z,r,h,bark,near?9:5,0,0,0,r*.65);
  const end=(x,y,z,r)=>k.cyl(x,y,z,r,.046,cut,near?8:5);
  orchardPatches(variant).forEach(({x,z,state,fruit},i)=>k.group(x,0,z,0,0,0,()=>{
    if(!far) {
      k.ball(0,.07,0,1.19,.07,.94,'#9c813f',near?9:6);
      for(let j=0;j<4;j++){
        const a=i+j*1.57;
        limb([0,.47,0],[.74*Math.cos(a),.12,.74*Math.sin(a)],.105);
        if(near) for(let t=-1;t<=1;t++) k.box(1.14*Math.sin(a)+t*.12,.25,.89*Math.cos(a),.09,.37-.08*Math.abs(t),.10,t?'#779338':'#b6bb4b',0,.12,0,-t*.46);
      }
    }
    if(state==='alive'){
      const s=i===0?1:i===2 ? .8 : .9, c=greens[i/2];
      const puff=(x,y,z,w,h,d,color)=>k.ball(x*s,y*s,z*s,w*s,h*s,d*s,c[color],near?(w<.3?5:9):6);
      trunk(0,0,2.69*s,.32*s);
      if(far) puff(0,3.18,.04,1.96,1.54,1.81,2);
      else {
        for(const side of [-1,1]) {
          limb([0,1.14*s,0],[side*1.2*s,2.73*s,.46*s],.14,wood);
          puff(side*.84,2.81,-.58,1.13,1.07,1.09,side<0?0:1);
          puff(side*.85,side<0?2.75:3.01,.59,1.14,1.04,1.1,side<0?1:2);
        }
        puff(-.19,3.71,-.06,1.33,1.05,1.32,3);
        puff(.89,3.66,-.42,.85,.72,.98,2);
        if(near)for(let j=0;j<10;j++){
          const a=j*2.4+i,b=.24+j*.112;
          puff(Math.cos(a)*Math.cos(b)*1.3-.19,3.71+Math.sin(b),Math.sin(a)*Math.cos(b)*1.3-.06,.23,.17,.21,2+j%2);
        }
      }
      for(let j=0;j<fruit;j++){
        const p=apples[(j+i)%6],u=p[0]*s,v=p[1]*s,w=(p[2]+(far ? .1 : 0))*s;
        k.ball(u,v,w,.264,.253,.263,j%2?'#ec3221':'#db1c22',near?8:far?4:6);
        if(near) {
          limb([u,v+.21,w],[u+.05,v+.39,w],.036);
          k.ball(u+.14,v+.29,w+.03,.145,.061,.084,'#426c2b',6);
          k.ball(u-.094,v+.169,w+.16,.061,.054,.049,'#ffbc76',5);
        }
      }
      return;
    }
    if(state==='snag'){
      trunk(0,0,2.08,.34);
      limb([0,1.69,0],[.37,3.37,-.21],.19,wood);
      end(.37,3.37,-.21,.17);
      for(const d of [-1,1]){
        const p=[d*1.04,2+d*.4,.3*d];
        limb([0,1.06+d*.32,0],p,.139);
        limb(p,[1.27*d,p[1]+.91,p[2]],.094,wood);
        if(!far) limb(p,[d*1.86,p[1]+.33,p[2]-.16],.077);
      }
      if(!far) limb([.24,2.8,-.13],[-.47,3.24,-.42],.088);
      return;
    }
    trunk(0,0,.54,.42);
    end(0,.54,0,.264);
    if(state==='fallen'){
      limb([0,.39,0],[.86,.68,-1.92],.25,wood);
      limb([.5,.54,-1.15],[1.68,.94,-1.48],.128);
      limb([.43,.53,-.92],[-.58,1.29,-1.48],.14);
      if(!far) {
        limb([-.56,1.28,-1.46],[-1.32,1.49,-1.34],.082,wood);
        limb([-.56,1.28,-1.46],[-.54,1.81,-2.04],.068);
        limb([1.39,.85,-1.41],[1.78,.11,-.94],.083);
        k.ball(-1.05,.44,-1.64,.86,.43,.56,'#7a8435',7);
      }
    } else if(!far){
      k.group(1.27,0,.55,0,-.32,0,()=>{
        k.box(0,.08,0,1.15,.16,.9,bark);
        for(const d of [-1,1]){
          for(const f of [-1,1])k.box(.48*d,.39,.36*f,.12,.66,.12,wood);
          for(const h of [.28,.56]){
            k.box(d*.58,h,0,.09,.21,.92,'#bd8553');
            if(d<0||h<.5)k.box(0,h,d*.43,1.15,.21,.09,'#d19759');
          }
        }
        k.box(-.47,.16,.71,.23,.13,1.21,'#bd8553',0,.15,.48);
      });
      for(let j=0;j<3;j++)k.box(-1.12,.08+j*.12,-.48,.26,.12,1.95-j*.16,j===1?wood:'#ac7c49',0,0,.26+j*.21);
    }
  }));
}
