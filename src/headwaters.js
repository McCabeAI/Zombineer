// World metres. The generator sits on the west boundary of the grounds.
export const houseHill={x:13340,z:-57400};
export const turbine={x:houseHill.x-126,z:houseHill.z+6};

// Monotone downstream distance keeps the channel single-valued, including
// at the two ends of the little straight cut through the powerhouse.
const bends=[
 [10300,-72000],[13950,-68100],[12650,-65800],[14720,-63200],
 [13920,-61600],[14530,-59900],[13150,-58120],[turbine.x,turbine.z-105],
 [turbine.x,turbine.z+120],[12500,-56500],[11160,-55200],[10940,-53400],
 [8930,-50800],[9200,-48900],[7310,-47600],[5740,-44900],
 [6400,-42600],[5440,-40300],[3600,-38200],[3900,-35200],[900,-27700]
];
const mix=t=>t*t*(3-2*t);
export function upperRiver(z){
 let i=1;
 while(i<bends.length-1&&z>bends[i][1])i++;
 const [a,b]=bends[i-1],[c,d]=bends[i],t=Math.max(0,Math.min(1,(z-b)/(d-b)));
 const x=a+(c-a)*mix(t);
 const wobble=69*Math.sin(z/223)+34*Math.sin(z/129)+9*Math.cos(z/39);
 return x+wobble*mix(Math.min(1,Math.max(0,(Math.abs(z-turbine.z)-125)/580)));
}
export function upperBank(z){
 const dist=Math.abs(z-turbine.z);
 return 13+(7+3*Math.sin(z/532)+1.8*Math.cos(z/293)+Math.sin(z/26))*mix(Math.min(1,Math.max(0,(dist-27)/185)));
}

export function mirrorRoads(lake,edge){
 // Vary setbacks around the coves. Use explicit nodes at both junctions
 // so road traversal can follow either shore without a dangling spur.
 const rim=Array.from({length:144},(_,i)=>{
  const t=i*Math.PI/72,[x,z]=edge(lake,t);
  const r=490+94*Math.sin(5*t)+63*Math.cos(11*t);
  return [Math.round(x+r*Math.cos(t)),Math.round(z+r*Math.sin(t))];
 });
 const west=[[-17600,-21000],[-16560,-21160],[-14500,-22430],[-13690,-23680],rim[65]];
 const east=[[22700,-30100],[21280,-30260],[19570,-29710],[17070,-30080],rim[139]];
 return {rim,loop:[...rim,rim[0]],west,east};
}
