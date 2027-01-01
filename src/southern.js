// Metres. Preserve the alignment of the original west shoulder and driveway.
export const bend=[-18530,56850];
export const mainStreet={x:-18110,z:56980};
export function southernRoutes(lake,edge,dam){
 const rim=Array.from({length:72},(_,i)=>{
  const a=i*Math.PI/36,[x,z]=edge(lake,a);
  const r=655+128*Math.cos(7*a+.3)+91*Math.sin(3*a);
  return [Math.round(x+Math.cos(a)*r),Math.round(z+Math.sin(a)*r)];
 });
 // The two routes share one stretch of the southern shore. There is no
 // second highway underneath the loop or through the old forest shortcut.
 const lakeRoad=[...rim.slice(24),...rim.slice(0,15)];
 const feeder=[rim[62],[26970,29480],[28480,28160],[29600,27400]];
 const west=[dam.x-112,dam.z-6],east=[dam.x+134,dam.z-32];
 const crest=[west,[dam.x+113,dam.z-6],[dam.x+116,dam.z-32],east];
 const road=[bend,[-18470,56915],[-18407,56961],[-18360,mainStreet.z],
  [-17170,mainStreet.z],[-17030,57038],[-16860,57210],[-15700,59300],
  [-14030,60500],[-11000,61400],[-8100,61520],[-5600,60650],[-3150,59140],
  [220,55500],[2750,52100],[4700,50900],[8350,48825],[11200,47700],
  [13350,45450],[16200,42700],[17620,40040],...rim.slice(14,25).reverse(),
  [24600,41500],[27600,45300],[30970,46140],[33800,47300],[36050,49300],
  [37200,50000],[38810,50200],[39550,50344],west];
 return {road,lakeRoad,feeder,crest,east,rim};
}

// Find both banks on a road segment, then give the bridge equal dry
// bearings on either side. All other road samples must stay dry.
export function riverSpans(route,waterline){
 const spans=[];
 for(let i=1;i<route.length;i++){
  const [x,z]=route[i-1],[u,v]=route[i],len=Math.hypot(u-x,v-z);
  const dx=(u-x)/len,dz=(v-z)/len;
  let first,last;
  for(let j=0;j<=len;j+=2){
   if(waterline(x+dx*j,z+dz*j)>=0)continue;
   first??=j;last=j;
  }
  if(first===undefined)continue;
  const middle=(first+last)/2,count=Math.ceil((last-first+22)/8);
  spans.push({x:x+middle*dx,z:z+middle*dz,yaw:-Math.atan2(dz,dx),count,dx,dz});
 }
 return spans;
}
