// The low three bits select the original architecture. The upper bits describe
// the condition of this particular address across all zoom levels.
import {rng} from './valley.js';

const buildings=new Set(['residence','townhouse','highrise','storefront','cottage','barn','market','windmill']);
export function weather(p){
 if(!buildings.has(p.type)||p.variant>=8||Math.hypot(p.x,p.z)<100)return p;
 const draw=rng(Math.imul(Math.round(p.x*10),19051)^Math.imul(Math.round(p.z*10),8713))();
 const landmark=['storefront','market','windmill','barn'].includes(p.type)||
    p.type==='highrise'&&(p.variant===1||p.variant===2);
 const stage=draw<.34?1:(draw<.79||landmark?2:3);
 return {...p,variant:p.variant+8*stage};
}

// Faded pigments, unlit windows and stained trim. Apply the palette once
// when baking each mesh, never as a filter over the camera or terrain.
const paint=new Map();
function faded(c,stage){
 if(typeof c!=='string'||c.length!==7)return c;
 const key=c+stage;
 if(paint.has(key))return paint.get(key);
 const n=parseInt(c.slice(1),16);
 const r=n>>16,g=(n>>8)&255,b=n&255,luma=.3*r+.56*g+.14*b;
 const f=stage===1?.14:.34;
 const mix=(v,t)=>Math.round(v*(1-f)+(.5*luma+t)*f);
 const out=mix(r,39)*65536+mix(g,32)*256+mix(b,24);
 paint.set(key,out);
 return out;
}
export function aged(k,stage){
 if(!stage)return k;
 const out={...k};
 for(const [method,i] of Object.entries({box:6,cyl:5,ring:5,ball:6,rod:3,beam:4,tri:3,quad:4})){
   out[method]=(...a)=>{a[i]=faded(a[i],stage);k[method](...a)};
 }
 return out;
}

// Door jambs still follow the footprint. A dark reveal stays behind the
// swinging leaf, so the open entrance reads from oblique angles too.
export function openDoor(k,lod,x,y,z,w,h,paint,side=1,angle=1.114){
 k.box(x,y,z,w,h,.084,'#211f22');
 if(lod===2){
   k.box(x-side*w*.35,y,z+.28*w,.092,h-.11,.55*w,paint,0,0,-.42*side);
   return;
 }
 k.box(x,y-h*.5+.045,z+.091,w,.09,.22,'#a39276');
 k.group(x-side*w*.486,y,z+.06,0,-angle*side,0,()=>{
   const cx=side*w*.48;
   k.box(cx,0,0,w*.95,h-.1,.083,paint);
   k.box(cx,.18*h,.052,w*.69,h*.306,.035,'#394246');
   if(!lod){
     k.box(cx,-.221*h,.046,w*.67,h*.254,.048,'#694331');
     k.box(cx,.18*h,.087,w*.07,h*.32,.048,'#917458');
     k.cyl(side*w*.858,-h*.056,.101,.052,.094,'#cc9b51',6,Math.PI/2);
   }
 });
}

// The damaged zone lies in the local XY plane with +Z outward, so the
// same ragged opening can follow a pitched roof or a vertical window.
export function breach(k,lod,x,y,z,w,h,rx=0,braces=false){
 k.group(x,y,z,rx,0,0,()=>{
   const rim=[[-.49,-.12],[-.38,-.38],[-.13,-.29],[.01,-.49],[.36,-.34],
    [.31,-.17],[.5,-.06],[.31,.21],[.38,.36],[.15,.29],[.02,.48],[-.25,.31],[-.44,.35],[-.34,.13]];
   function fan(scale,lift,col){
    for(let i=0;i<rim.length;i++){
      const v=j=>[rim[j][0]*w*scale,rim[j][1]*h*scale,lift];
      k.tri([0,0,lift],v(i),v((i+1)%rim.length),col);
    }
   }
   fan(1,.003,'#52392c');fan(.79,.015,'#211e23');
   if(lod===2)return;
   if(braces){
    k.box(-.11*w,0,.034,.095,.73*h,.066,'#886043',0,0,0,-.08);
    k.box(.184*w,-.205*h,.035,.097,.34*h,.064,'#795645',0,0,0,.18);
   }
   k.tri([.32*w,-.12*h,.027],[.51*w,-.06*h,.091],[.33*w,.12*h,.027],braces?'#936041':'#889b99');
   if(!lod){
    k.beam([-.31*w,.25*h,.028],[-.49*w,.42*h,.027],.046,.029,'#503829');
    k.beam([.17*w,-.18*h,.026],[.44*w,-.46*h,.029],.053,.031,'#503829');
   }
 });
}

// Model total roof loss with an actual hollow shell. The side and rear
// walls break at different heights. Floor slabs, rafters and a section of
// folded roof remain attached to the surviving wall.
export function ruin(k,lod,v,w,d,h,z,wall,roof){
 const low=h<4, far=lod===2;
 const rand=rng(v*3341+Math.floor(h*71));
 const soot='#3d3534',burnt='#574339',light='#ad8866',timber='#704630';
 const hw=w/2,hd=d/2,bay=h*(.59+rand()*.3);
 k.group(0,0,z,0,v%2?Math.PI:0,0,()=>{
  k.box(0,.109,0,w+.2,.218,d+.2,'#8b7769');
  k.box(0,.23,0,w,.116,d,soot);
  function section(x,u,length,angle,from,to){
   k.group(x,0,u,0,angle,0,()=>{
    const n=far?6:12;
    for(let i=0;i<n;i++){
     const t=(i+.5)/n,a=from*(1-t)+to*t;
     const top=Math.max(.46,a*(.75+rand()*.31)),dx=length/n;
     const p=(t-.5)*length;
     k.box(p,top/2,0,dx+.001,top,.268,wall);
     k.box(p,top+.019,0,dx+.018,.103,.305,rand()<.45?burnt:soot);
     if(!far){
      k.box(p,top*.5, .141,dx,top-.048,.038,rand()<.44?'#72574b':'#634e44');
      k.box(p,top-.08,-.141,dx*.95,.14+rand()*.21,.034,burnt);
      if(!lod&&rand()<.53)k.box(p+.025,top+.127,0,dx*.62,.15,.239,light);
     }
    }
   });
  }
  const back=bay*.69;
  section(0,-hd+.13,w,0,bay,back);
  section(-hw+.13,0,d,Math.PI/2,.5,bay);
  section(hw-.13,0,d,-Math.PI/2,back,.38);
  for(const s of [-1,1])section(s*.313*w,hd-.13,.37*w,Math.PI,s>0?.46:1.24,s>0?1.39:.42);
  // Keep the outside of the standing end legible as a burned building.
  // Rows stop below the lowest broken course, even on a short gable.
  k.group(0,0,-hd,0,Math.PI,0,()=>{
    const n=low?2:3;
    for(let i=0;i<n;i++){
      const x=w*((i+.5)/n-.5),top=back+(bay-back)*(i+.5)/n;
      for(let y=.76;y+.48<top*.83;y+=2.47){
        const height=Math.min(top*.83-y,1.36);
        k.box(x,y+height/2,.026,1.28,height+.14,.108,burnt);
        k.box(x,y+height/2,.086,1.073,height,.074,'#262327');
        if(!far){
          k.box(x,y-.035,.067,1.36,.124,.255,light);
          k.box(x+.21,y+height*.45,.14,.065,height*.86,.064,burnt,0,0,0,-.11);
          k.box(x-.41,y+height*.185,.154,.054,height*.48,.052,light,0,0,0,-.3);
        }
      }
      if(!far)for(let j=0;j<4;j++){
        k.box(x+rand()*.72-.36,.326+j*.146,.032,.31,.132,.07,j%2?burnt:timber);
      }
    }
  });
  // Broken stair-step slabs expose the cores of wrecked taller buildings.
  if(!low){
    for(let i=1;i*2.57<bay-.4;i++){
     const dw=w*(1-i*1.54/bay),dd=d*(.76-i*1.09/bay);
     const y=i*2.57;
     k.box(-hw+dw/2,y,-hd+dd/2,dw,.273,dd,'#9e8774');
     k.box(-hw+dw/2,y+.168,-hd+dd/2,dw,.071,dd,soot);
     k.box(-hw+.43,y-1.27,-hd+.43,.32,2.59,.32,'#52494b');
     k.box(-hw+dw-.28,y-1.22,-hd+dd-.28,.225,2.58,.225,'#634a3a');
     if(!far)for(let j=0;j<4;j++)
       k.rod([-hw+dw-.4-j*.34,y,-hd+dd],[-hw+dw-.4-j*.34,y-.12-j*.17,-hd+dd+.5],.04,soot,5);
    }
  }
  const peak=Math.min(5.42,bay*.94),plate=Math.min(peak-.5,hd);
  k.box(-hw+.42,peak*.5,-hd+.47,.64,peak,.68,burnt);
  k.box(-hw+.42,peak,-hd+.47,.78,.18,.76,soot);
  k.box(-hw+.42,peak+.105,-hd+.47,.52,.09,.51,'#302726');
  for(let i=0;i<4;i++){
   const x=-hw+.42+i*w*.229;
   const y=Math.min(plate,back)*(1-.11*i)+.46;
   const end=[x+.09*(i-1),.4+i*.094,hd*(.85-.25*(i%3))];
   k.beam([x,y,-hd+.19],end,.18,.2,i===1?timber:soot);
   if(!far&&i===0)k.beam([x,1.1,0],[x+.48,.43,hd-.45],.132,.162,burnt);
  }
  const pitch=Math.atan2(plate,d*.68),len=Math.hypot(plate,d*.68);
  k.group(-w*.22,.57+plate*.5,-d*.136,pitch,0,-.072,()=>{
   for(let i=-1;i<=1;i++){
    const x=i*w*.134;
    k.box(x,.028,0,w*.133,.11,len*(i===1?.79:.979),i===0?burnt:roof);
    k.box(x-w*.06,.11,0,.06,.072,len*(i===1?.79:.979),soot);
   }
  });
  if(!far){
    k.beam([hw-.25,.4,hd-.17],[hw-.39,back,-hd+.36],.124,.154,burnt);
    k.beam([hw-.23,.5,-hd+.41],[.31,.37,hd-.42],.214,.138,timber);
    for(let i=0;.31+i*.304<back*.83;i++)k.box(.46*w,.162+i*.304,-hd+.01,.323,.191,.319,soot);
  }
 });
}

// Smoke-blackened margins stay fixed to damaged foundations, even as the
// ground texture is redrawn at a different scale or clipped across a tile.
export function paintScars(g,scars,box,s){
 if(s<.25)return;
 for(const {x,z,yaw,scale,type,variant} of scars){
  if(x<box.x0-15||x>box.x1+15||z<box.z0-15||z>box.z1+15)continue;
  const total=variant>=24,rand=rng(Math.round(x*1121+z*43));
  const w=scale*(type==='cottage'?2.28:type==='highrise'?5.12:type==='residence'?3.23:3.88);
  const r=w*(total?1.86:1.4);
  g.save();g.translate(x,z);g.rotate(-yaw);
  const shade=g.createRadialGradient(0,0,w*.68,0,0,r);
  shade.addColorStop(0,total?'#32201bed':'#4034238c');shade.addColorStop(1,'#492c1200');
  g.fillStyle=shade;g.fillRect(-r,-r,2*r,2*r);
  for(let i=0;i<(total?13:5);i++){
   const a=6.283*rand(),d=(.86+rand()*.53)*w;
   g.beginPath();
   g.ellipse(Math.cos(a)*d,Math.sin(a)*d,w*(.25+rand()*.44),w*(.09+.24*rand()),a,0,Math.PI*2);
   g.fillStyle=i%4?'#462b1a3a':'#77702c52';
   g.fill();
  }
  g.restore();
 }
}
