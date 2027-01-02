import {Color} from 'three';
// Rolled panels, arches, wheels and fittings shared by every vehicle. The
// shapes follow the yellow trucks in the town: full fenders, round lamps,
// chrome around the grille and a bolt wherever two parts meet.
// Local +Z is the nose. lod 0 is the street, 1 the block and 2 the map.
const {PI,sin,cos,min,max,abs,sign}=Math,H=PI/2;
export const sides=[-1,1];
export const metal={tyre:'#35343a',well:'#1f2126',iron:'#4b5257',dark:'#2b3036',chrome:'#cdd3c8',steel:'#98a29d',
 brass:'#eaa632',hub:'#a8743c',lamp:'#fff3cf',red:'#d8402b',amber:'#ffab2e',glass:'#3c6273',sheen:'#7ea6b0',
 wood:'#a8693c',woodDark:'#7c4a2c',cream:'#ffedc5',rust:'#9a5230',soot:'#3c322f'};
const M=metal;
export function tint(c,f){
 const a=new Color(c);
 return '#'+(f>0?a.offsetHSL(0,-f*.1,f*.4):a.lerp(new Color('#2a1a10'),-f)).getHexString();
}
export function coach(k,lod){
 const near=lod===0,mid=lod<2,n=[3,2,1][lod];
 // A rounded rectangle in two flat coordinates, with an optional crown.
 function ring(u,lo,hi,r,put,crown,turn=n){
  const list=[];r=min(r,u*.999,(hi-lo)*.499);
  for(let j=0;j<4;j++){
   for(let i=0;i<=turn;i++){
    const a=turn?(j+i/turn)*H:(j+.5)*H,cu=j===0||j===3?u-r:r-u,cv=j<2?hi-r:lo+r;
    list.push(put(cu+r*cos(a),cv+r*sin(a)));
   }
   if(crown!==undefined&&j===0&&mid)list.push(put(0,hi+crown));
  }
  return list;
 }
 const closed=(rows,c,ends=[1,1])=>{
  const cap=r=>{const m=r.reduce((s,q)=>s.map((v,i)=>v+q[i]/r.length),[0,0,0]);return r.map(()=>m)};
  const all=[...rows];
  if(ends[0])all.unshift(cap(rows[0]),rows[0]);
  if(ends[1])all.push(rows.at(-1),cap(rows.at(-1)));
  k.skin(all,c,{close:true});
 };
 // Every section of one panel needs the same number of points.
 const bowed=list=>list.some(q=>q[5]!==undefined)?0:undefined;
 // Sections along the vehicle [z, half width, bottom, top, corner, crown].
 const along=(list,c,ends)=>closed(list.map(([z,u,a,b,r,crown=bowed(list)])=>ring(u,a,b,r,(x,y)=>[x,y,z],crown)),c,ends);
 // Sections going up [y, half width, back, front, corner, bow].
 const upward=(list,c,ends)=>closed(list.map(([y,u,a,b,r,bow=bowed(list)])=>ring(u,a,b,r,(x,z)=>[x,y,z],bow)),c,ends);
 // Finish a list of sections with a rolled edge that is d deep.
 function roll(list,d,steps=near?4:mid?2:1,tail=false){
  const last=tail?list[0]:list.at(-1),extra=[];
  for(let i=1;i<=steps;i++){
   const a=i/steps*H,e=d*(1-cos(a));
   extra.push([last[0]+(tail?-d:d)*sin(a),last[1]-e,last[2]+e,last[3]-e,last[4],last[5]===undefined?undefined:last[5]*(1-i/steps*.5)]);
  }
  return tail?[...extra.reverse(),...list]:[...list,...extra];
 }
 // Turn a profile of [out, radius] about the axle on side s.
 function lathe(s,x,y,z,list,c,seg=near?16:mid?9:7){
  k.skin(list.map(([u,r])=>Array.from({length:seg},(_,j)=>{const a=j/seg*2*PI-H;return [s*(x+u),y+r*sin(a),z+r*cos(a)]})),c,{close:true});
 }
 function wheel(s,x,z,r,w,{hub=M.hub,rim=M.steel,lugs=false,flat=false,bent=0,y=r,cap=M.brass}={}){
  const h=w/2;
  const draw=()=>{
   if(!mid){lathe(s,x,y,z,[[-h,0],[-h,r],[h,r],[h*1.02,r*.6],[h,0]],[M.tyre,M.tyre,M.tyre,hub],8);return}
   lathe(s,x,y,z,near?[[-h,r*.5],[-h,r*.84],[-h*.68,r],[h*.68,r],[h,r*.86],[h*1.05,r*.74],[h*.9,r*.6]]
    :[[-h,r*.5],[-h*.8,r],[h*.8,r],[h,r*.6]],M.tyre);
   lathe(s,x,y,z,near?[[h*.9,r*.6],[h*1.1,r*.585],[h*1.04,r*.52],[h*.66,r*.46],[h*.7,r*.24]]:[[h,r*.6],[h*1.08,r*.54],[h*.8,r*.2]],near?[rim,rim,hub,hub]:[rim,hub]);
   lathe(s,x,y,z,near?[[h*.7,r*.25],[h*1.02,r*.2],[h*1.14,0]]:[[h*.78,r*.24],[h*1.12,0]],cap,near?12:8);
   if(!near)return;
   for(let i=0;i<5;i++){const a=i*.4*PI;k.cyl(s*(x+h*.76),y+r*.36*cos(a),z+r*.36*sin(a),r*.045,.05,M.dark,5,0,0,H)}
   const count=lugs?14:0;
   for(let i=0;i<count;i++){
    const a=(i+.5)/count*2*PI;
    for(const t of sides)k.box(s*x+t*h*.5,y+r*.962*cos(a+t*.1),z+r*.962*sin(a+t*.1),h*1.06,r*.11,r*.14,M.tyre,0,a+t*.1,t*.35);
   }
  };
  const lay=()=>bent?k.group(s*(x-r*.95*Math.sin(bent)),y,z,0,s*-bent,0,()=>k.group(-s*x,-y,-z,0,0,0,draw)):draw();
  // A flat tyre spreads where the rim presses it into the ground.
  if(flat)k.warp((a,b,c)=>{const q=max(0,.5*r-b)/(.5*r);return [a+(a-s*x)*q*.25,max(b*.01,b-r*.2),c+(c-z)*q*.18]},lay);
  else k.warp((a,b,c)=>[a,max(0,b),c],lay);
 }
 // A pressed steel arch over a wheel. Angles run from the nose over the top.
 function fender(s,x,y,z,r,half,rise,from,to,c,{lip=tint(c,-.3),taper=0}={}){
  const m=near?12:mid?6:4,b=near?5:mid?3:2,rows=[];
  // Each row runs the length of the arch. Both ends close to a point.
  const row=(q,o)=>{
   const line=[];
   for(let i=-1;i<=m+1;i++){
    const t=max(0,min(1,i/m)),a=from+(to-from)*t,w=half*(1-taper*t*t),tip=i<0||i>m,u=tip?0:q,d=tip?rise*.3:o;
    line.push([s*(x+w*u),y+(r+d)*sin(a),z+(r+d)*cos(a)]);
   }
   return line;
  };
  if(mid)rows.push(row(.9,-.05),row(1,-.01));
  for(let j=0;j<=b;j++){const q=PI*j/b;rows.push(row(cos(q),rise*Math.pow(max(0,sin(q)),.7)))}
  k.skin(rows,mid?[lip,lip,...rows.slice(3).map(()=>c)]:c,{out:[s*(x+half),y+r*3,z]});
 }
 // Dark hollow behind a wheel.
 const well=(s,x,y,z,r)=>{if(mid)k.cyl(s*x,y,z,min(r,y-.03),.05,M.well,near?14:8,0,0,H)};
 // Four corners, counter-clockwise from the outside. Rounds them and sets the
 // glass into a raised frame.
 function pane(corners,{r=.07,glass=M.glass,frame=M.dark,width=.035,lift=.012,sheen=true,broken=false}={}){
  const [a,b,c,d]=corners,mix=(u,v,o)=>[0,1,2].map(i=>(a[i]*(1-u)+b[i]*u)*(1-v)+(d[i]*(1-u)+c[i]*u)*v+normal[i]*o);
  const sub=(p,q)=>p.map((v,i)=>v-q[i]),len=p=>Math.hypot(...p);
  const e=sub(c,a),f=sub(d,b),cross=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],normal=cross.map(v=>v/len(cross));
  const W=(len(sub(b,a))+len(sub(c,d)))/2,T=(len(sub(d,a))+len(sub(c,b)))/2;
  if(!mid){const q=[a,b,c,d].map(p=>p.map((v,i)=>v+normal[i]*lift));k.quad(...q,glass);return}
  const steps=near?3:1;
  function outline(g,o){
   const list=[],q=min(r-g*.6,W/2-g,T/2-g);
   for(let j=0;j<4;j++)for(let i=0;i<=steps;i++){
    const t=(j+i/steps)*H,x=(j===0||j===3?W-g-q:g+q)+q*cos(t),y=(j<2?T-g-q:g+q)+q*sin(t);
    list.push(mix(x/W,y/T,o));
   }
   return list;
  }
  const eye=mix(.5,.5,9),inner=outline(width,lift*.6),middle=inner.map(()=>mix(.5,.5,lift*.6));
  if(frame)k.skin([outline(-.004,-.01),outline(0,lift+.012),outline(0,lift+.012),outline(width,lift+.014),outline(width,lift+.014),inner],frame,{close:true,out:eye});
  if(glass)k.skin([inner,middle],glass,{close:true,out:eye});
  if(glass&&sheen&&!broken&&near)for(const [u,w] of [[.2,.13],[.4,.06]])
   k.quad(mix(u,.14,lift*.9),mix(u+w,.14,lift*.9),mix(u+w+.16,.86,lift*.9),mix(u+.16,.86,lift*.9),M.sheen);
  if(broken){
   const hole=[[.3,.2],[.62,.12],[.74,.4],[.9,.55],[.66,.66],[.56,.9],[.4,.64],[.12,.6],[.27,.42]].map(([u,v])=>mix(u,v,lift*.9));
   k.skin([hole,hole.map(()=>mix(.5,.45,lift*.9))],M.well,{close:true,out:eye});
   if(near)for(const [i,u,v] of [[1,.8,.03],[3,.97,.7],[5,.5,.97],[7,.03,.72],[8,.1,.25]])k.rod(hole[i],mix(u,v,lift),.007,M.chrome,3);
  }
 }
 // Thin dark line where two panels meet.
 const seam=(a,b,r=.011,c=M.dark)=>{if(near)k.rod(a,b,r,c,4)};
 const path=(list,r,c,seg=6)=>{for(let i=1;i<list.length;i++){k.rod(list[i-1],list[i],r,c,seg);if(near&&i<list.length-1)k.ball(...list[i],r,r,r,c,6)}};
 const bolt=(x,y,z,r=.03,c=M.chrome)=>{if(near)k.ball(x,y,z,r,r,r,c,5)};
 function lamp(x,y,z,r,{shell=M.chrome,glass=M.lamp,out=false}={}){
  if(!mid){k.cyl(x,y,z,r,.08,glass,6,H);return}
  k.cyl(x,y,z-.02,r*1.22,.1,shell,near?14:8,H,0,0,r*1.08);
  if(out){k.cyl(x,y,z+.035,r*.92,.02,M.well,near?10:6,H);return}
  k.ball(x,y,z+.025,r*.96,r*.96,r*.42,glass,near?10:6);
  if(near)k.ring(x,y,z+.032,r*1.02,r*.13,shell,14,5);
 }
 // Upright slats inside a rounded chrome surround.
 function grille(y0,y1,z,u,{bars=5,c=M.chrome,lean=0,upright=false}={}){
  const q=(x,y,o=0)=>[x,y,z+o-(y-y0)*lean];
  pane([q(-u,y0),q(u,y0),q(u,y1),q(-u,y1)],{r:.09,glass:M.well,frame:c,width:.05,lift:.03,sheen:false});
  if(!mid)return;
  const count=near?bars:min(bars,3);
  for(let i=0;i<count;i++){
   const t=(i+.5)/count;
   if(upright)k.rod(q(-u+.06+t*(2*u-.12),y0+.05,.04),q(-u+.06+t*(2*u-.12),y1-.05,.04),.015,c,near?5:4);
   else k.rod(q(-u+.05,y0+.06+t*(y1-y0-.12),.04),q(u-.05,y0+.06+t*(y1-y0-.12),.04),.016,c,near?5:4);
  }
 }
 // A pressed bar that bows forward in the middle and wraps at its ends.
 function bumper(y,z,u,tall,deep,bow,c=M.steel,{back=false,guards=true}={}){
  const m=near?6:mid?4:2,rows=[],t=back?-1:1;
  for(let i=0;i<=m;i++){
   const x=-u+2*u*i/m,zz=z-t*bow*Math.pow(abs(x/u),3);
   rows.push(ring(tall/2,-deep/2,deep/2,min(tall,deep)*(near?.36:.1),(a,b)=>[x,y+a,zz+b],undefined,near?1:0));
  }
  closed(rows,c);
  if(guards&&mid)for(const s of sides){
   k.box(s*u*.36,y,z-t*bow*.05+t*deep*.3,.085,tall*1.4,deep*.8,M.chrome,near?.03:0);
   bolt(s*u*.66,y,z-t*bow*.29+t*deep*.5,.03,M.brass);
  }
 }
 // A crawler track: shoes round a sprocket and an idler, with rollers between.
 function track(s,x,z,span,tall,w,c){
  const R=tall/2-.035,half=(span-tall)/2,y=tall/2,at=(u,r)=>{
   // u runs 0..1 along the loop, from the front idler over the top.
   const arc=PI*R,total=4*half+2*arc;let d=((u%1+1)%1)*total;
   if(d<arc){const a=-H+d/R;return [y+r*sin(a),z+half+r*cos(a),a]}
   d-=arc;if(d<2*half)return [y+r,z+half-d,H];
   d-=2*half;if(d<arc){const a=H+d/R;return [y+r*sin(a),z-half+r*cos(a),a]}
   return [y-r,z-half+d-arc,-H];
  };
  const count=near?40:mid?22:12,line=(u,r)=>Array.from({length:count},(_,j)=>{const [a,b]=at(j/count,r);return [s*(x+u),a,b]});
  const o=w/2,tread=near?R:tall/2;
  k.skin(mid?[line(-o,R-.1),line(-o,tread),line(-o,tread),line(o,tread),line(o,tread),line(o,R-.1)]:[line(-o,0),line(-o,tall/2),line(o,tall/2),line(o,0)],M.tyre,{close:true});
  if(!mid){for(const t of sides)k.cyl(s*(x+o),y,z+t*half,R*.7,.05,M.iron,6,0,0,H);return}
  k.box(s*(x+o-.09),y,z,.04,tall*.62,span-tall*.5,M.well);
  // Painted roller frame, with its bolts.
  k.box(s*(x+o-.045),y-.02,z,.09,tall*.24,span-tall*1.35,c,near?.03:0);
  const disc=(zz,yy,r,d,col,seg=near?12:8)=>k.cyl(s*(x+o+d),yy,zz,r,.07,col,seg,0,0,H);
  for(const t of sides){
   const zz=z+t*half;
   disc(zz,y,R*.78,-.05,M.iron,near?16:8);disc(zz,y,R*.56,-.02,M.dark);disc(zz,y,R*.3,.0,M.hub);
   if(near){disc(zz,y,R*.13,.025,M.steel,6);for(let i=0;i<6;i++)k.cyl(s*(x+o+.02),y+R*.43*cos(i*PI/3),zz+R*.43*sin(i*PI/3),.026,.03,M.steel,5,0,0,H)}
   if(near&&t<0)for(let i=0;i<12;i++)k.box(s*(x+o-.05),y+R*.82*cos(i*PI/6),zz+R*.82*sin(i*PI/6),.06,.1,.09,M.iron,0,i*PI/6);
  }
  const rollers=near?5:3;
  for(let i=0;i<rollers;i++){
   const zz=z+(i/(rollers-1)-.5)*(span-tall*1.75);
   disc(zz,.2+tall*.06,tall*.14,-.03,M.iron,near?10:6);if(near)disc(zz,.2+tall*.06,tall*.06,.0,M.hub,6);
  }
  if(near){
   for(const t of sides)disc(z+t*half*.38,tall-.2,.085,-.03,M.iron,8);
   const shoes=Math.round((4*half+2*PI*R)/.27);
   for(let i=0;i<shoes;i++){const [a,b,q]=at((i+.5)/shoes,R+.0);k.box(s*x,a,b,w+.03,.07,.15,M.iron,0,H-q)}
  }
 }
 // Exhaust pipe with a heat shield and a rain cap.
 function stack(x,y,z,tall,r=.065){
  k.cyl(x,y+tall/2,z,r,tall,M.iron,near?10:5);
  if(!mid)return;
  k.cyl(x,y+tall*.36,z,r*1.5,tall*.5,M.steel,near?10:6);
  k.cyl(x,y+tall+.01,z,r*1.15,.06,M.dark,near?10:6);
  if(near){for(const t of [.16,.36,.56])k.cyl(x,y+tall*t,z,r*1.58,.035,M.iron,10);k.group(x-r,y+tall+.05,z,0,0,.5,()=>k.cyl(r,0,0,r*1.2,.02,M.steel,8))}
 }
 // Hydraulic ram: painted barrel, collar and a bright rod.
 function ram(a,b,r,c,share=.6){
  const m=a.map((v,i)=>v+(b[i]-v)*share),q=a.map((v,i)=>v+(b[i]-v)*(share-.06));
  k.rod(a,m,r,c,near?10:5);k.rod(m,b,r*.5,M.chrome,near?8:4);
  if(mid)k.rod(q,m,r*1.22,M.dark,near?10:6);
  if(near){k.ball(...a,r*1.15,r*1.15,r*1.15,M.dark,7);k.ball(...b,r*.95,r*.95,r*.95,M.dark,7)}
 }
 const pin=(x,y,z,r,w,c=M.brass)=>{k.cyl(x,y,z,r,w,c,near?12:6,0,0,H);if(near){k.cyl(x,y,z,r*.66,w+.05,M.dark,10,0,0,H);k.cyl(x,y,z,r*.34,w+.09,M.steel,6,0,0,H)}};
 // Slots cut in a side panel or a lid.
 const louvers=(s,x,y,z,tall,deep,count,c)=>{if(near)for(let i=0;i<count;i++)k.box(s*x,y,z+((i+.5)/count-.5)*deep,.035,tall,deep/count*.5,c,0,0,.25*s)};
 function mirror(s,a,b,c=M.chrome){
  if(!mid)return;
  k.rod(a,b,.014,M.dark,4);
  k.ball(...b,.055,.085,.04,c,near?8:5);
 }
 function handle(s,x,y,z,d=.15){if(mid)k.rod([s*x,y,z-d/2],[s*x,y,z+d/2],.02,M.chrome,near?6:4)}
 // Rust blisters and bare metal on a flat or gently curved top.
 function blister(x,y,z,r){
  if(!mid)return;
  for(const [dx,dz,q,c] of [[0,0,1,M.rust],[.5,-.3,.62,'#70402c'],[-.55,.35,.5,M.rust],[.1,.1,.5,M.soot]])
   k.ball(x+r*dx,y,z+r*dz,r*q,.018,r*q*.8,c,near?9:6);
 }
 return {track,stack,ram,pin,louvers,near,mid,n,along,upward,roll,closed,ring,lathe,wheel,fender,well,pane,seam,path,bolt,lamp,grille,bumper,mirror,handle,blister};
}
// Crumpled metal for one end of a vehicle. It gives way more on one side and
// never leaves the parking space.
export function crush({from,to,depth,side=1,wide,drop=0,tent=0,top=1}){
 const t=sign(to-from);
 return (x,y,z)=>{
  const u=min(1,max(0,(z-from)/(to-from)));
  if(!u)return [x,y,z];
  const bite=depth*(.66+.34*side*max(-1,min(1,x/wide)))*Math.pow(u,1.25),q=min(1,u*1.8);
  const fold=sin(z*9.5+x*2.1)*.07+sin(x*6.1-z*3+y*2)*.05;
  // The hood or lid kinks halfway and stands up in a ridge.
  const ridge=tent*max(0,1-abs(u-.5)*2.2)*max(0,min(1,(y-top*.8)/(top*.2)))*(1-.35*side*x/wide);
  const nx=x+q*.06*sin(y*7+z*5.5)-q*.05*side,nz=z-t*bite+q*.045*sin(x*7.3+y*5);
  return [max(-wide,min(wide,nx)),max(min(y,.02),y+q*fold*min(1,y)+ridge-drop*q*side*x/wide*.5),t>0?min(to,nz):max(to,nz)];
 };
}
