// Local tire marks use metres, never the atlas's exaggerated road widths.
export const cutover={x:-42800,z:51000};
export const groundDetail=.6;
export function sandTrack(shop,edge){
 const start=[shop.x-13*shop.c+20*shop.s,shop.z+13*shop.s+20*shop.c];
 const [x,z]=start;
 const controls=[start,[x-11,z+7],[x-39,z+14],[x-91,z+9],
  [-21100,54118],[-21690,54385],[-22520,54280],[-23580,53800],
  [-24160,53760],[-25000,53950],[-26240,53570],[-27700,53340],
  [-28430,52850],[-29730,53040],[-30840,52770],[-32080,53005],
  [-33650,52510],[-34250,51940],[-35330,51870],[-36180,51430],
  [-37400,51590],[-38350,51300],[-39900,51520],[-40920,51060],
  [-41760,50990],[-42250,51110],[-42550,51010],[cutover.x+edge+45,cutover.z],[cutover.x+edge,cutover.z]];
 // Interpolate the old bends. The first and last few metres sit flush with their joins.
 const points=[start],segments=[];
 for(let i=1;i<controls.length;i++){
  const a=controls[Math.max(0,i-2)],b=controls[i-1],c=controls[i],d=controls[Math.min(i+1,controls.length-1)];
  const n=Math.max(3,Math.ceil(Math.hypot(b[0]-c[0],b[1]-c[1])/24));
  for(let j=1;j<=n;j++){
   const t=j/n;
   const p=b.map((v,k)=>v+(c[k]-v)*t*t*(3-2*t)+
     .5*t*(1-t)*((1-t)*(c[k]-a[k])-t*(d[k]-v)));
   if(i>3&&i<controls.length-3)p[1]+=5*Math.sin(p[0]/83)+2.4*Math.sin(p[0]/43);
   segments.push([...points.at(-1),...p,1.8]);
   points.push(p);
  }
 }
 // The track always heads west. Skip straight to the visible span on each tile.
 function first(x){
  let lo=0,hi=segments.length;
  while(lo<hi){
   const i=(lo+hi)>>1;
   if(segments[i][2]>x)lo=i+1;else hi=i;
  }
  return lo;
 }
 return {points,segments,first};
}
export function paintTrack(g,box,scale,{segments,first}){
 if(scale<groundDetail||box.x0>-20840||box.x1<cutover.x||box.z0>54500||box.z1<50700)return;
 g.save();g.lineCap='round';g.lineJoin='round';
 for(let i=first(box.x1+5);i<segments.length;i++){
  const [x,z,u,v]=segments[i];
  if(x<box.x0-5)break;
  if(Math.min(z,v)>box.z1+5||Math.max(z,v)<box.z0-5)continue;
  const dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
  // Blown sand varies the contrast. At the shoulder only a pair of shallow ruts remains.
  g.globalAlpha=(.62+.22*Math.sin(i*.53)+.1*Math.cos(i*.17))*Math.min(1,scale/1.12);
  function trace(offset,width,color){
   const a=offset*dz/len,b=-offset*dx/len;
   g.beginPath();g.moveTo(x+a,z+b);g.lineTo(u+a,v+b);
   g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  trace(0,3.8,'#8c503612');trace(0,2.95,'#b0784520');
  for(const dir of [-1,1]){
   trace(dir*.83,.62,'#9c63332e');
   trace(dir*.82,.33,'#85482a65');
   trace(dir*.82+.24,.12,'#ffe29a88');
  }
 }
 g.restore();
}
