// All measurements share the machine's origin and heading. The excavator
// bucket rests at (.5, 3), the cutting edge of the dozer at z=2.45.
const clay=['#9b6542','#a9754b','#855438','#805b46'];
const stones=['#877365','#ab9580','#73665f','#b9a28a'];
const sides=[-1,1];

// Low, uneven shoulders and a broken crest keep adjacent scoops distinct.
function mound(k,lod,x,z,w,d,h,c,base=0){
 const n=[10,8,6][lod],peak=[x+w*.14,base+h,z-d*.11];
 const foot=[],rim=[];
 for(let j=0;j<n;j++){
  const a=j*Math.PI*2/n+x,s=Math.sin(a)*w,t=Math.cos(a)*d;
  const r=.88+.12*Math.sin(4*a+z);
  foot.push([x+s*r,base,z+t*r]);
  rim.push([x+s*.48,base+h*(.59+.14*Math.cos(3*a)),z+t*.47]);
 }
 for(let j=0;j<n;j++){
  const u=(j+1)%n;
  k.quad(foot[j],foot[u],rim[u],rim[j],c);
  k.tri(rim[j],rim[u],peak,c);
 }
}

function tracks(k,lod,start,end){
 const span=end-start;
 for(const x of sides){
  k.box(x,.015,(start+end)/2,.69,.03,span,'#947153');
  if(lod<2)for(let i=start+.15;i<end;i+=lod?.47:.29){
   k.box(x,.04,i,.62,.02,.105,'#735136',0,0,.06*x);
  }
 }
}

function digSite(k,lod=0,v=0){
 tracks(k,lod,-4.76,.35);
 // The terrain is continuous. Model a raised cut edge and darken each
 // exposed layer toward the floor so the cut stays visible at any zoom.
 const plan=[[-1.44,3],[1.4,3.06],[1.85,2.57],[1.89,-2.41],
  [1.5,-2.91],[-1.47,-2.84],[-1.96,-2.32],[-1.92,2.62]];
 const ring=(r,y)=>plan.map(([x,z])=>[.5+x*r,y,4.65+z*r]);
 let outer=ring(1.13,.01);
 for(const [r,y,color] of [[1,.26,clay[v]],[.94,.25,'#d19b66'],[.87,.16,'#79462d'],
   [.77,.15,'#98613e'],[.71,.065,'#563523'],[.61,.056,'#70462e']]){
  const inner=ring(r,y);
  for(let i=0;i<8;i++){
   const j=(i+1)%8;
   k.quad(outer[i],outer[j],inner[j],inner[i],color);
  }
  outer=inner;
 }
 for(let i=0;i<8;i++)k.tri(outer[i],outer[(i+1)%8],[.5,.03,4.65],'#3d2a24');
 for(const [x,z,w,d,h] of [[-2.65,5.92,1.53,1.74,1.04],[-3.02,3.76,1.74,2,1.63],
   [-2.34,1.66,1.28,1.54,.87],[3.25,6.59,1.24,1.52,.82],[3.28,5.41,.95,1.26,.6]])
  mound(k,lod,x,z,w,d,h,clay[v]);
 // Survey stakes, one unfinished length of timber formwork and line.
 for(const x of [-1.6,2.64])for(const z of [1.48,7.9]){
  k.box(x,.43,z,.115,.86,.115,'#9e6034');
  k.box(x,.846,z,.143,.16,.143,'#ff7929');
  if(lod<2)k.box(x,.7,z,.123,.078,.123,'#ffe7b0');
 }
 k.box(2.54,.24,4.69,.116,.39,6.56,'#c38b51');
 k.box(.52,.23,7.823,4.31,.38,.114,'#dfab69');
 if(lod===2)return;
 k.rod([2.64,.73,1.48],[2.64,.73,7.9],.022,'#ffb234',5);
 for(const [i,[x,z,r]] of [[-3.85,2.25,.41],[-2.81,7.16,.38],[-4.09,4.39,.48],
   [3.77,4.65,.31],[3.89,6.01,.45],[-1.88,.91,.28],[.65,3.14,.29]].entries())
  mound(k,lod,x,z,r,r*.87,r*1.15,stones[(i+v)%4]);
 if(!lod)for(let i=0;i<5;i++)k.box(.5+(i-2)*.255,.058,3.95,.105,.022,1.21,'#503627');
}

function bladeHeap(k,lod=0,v=0){
 tracks(k,lod,-5.92,-1.21);
 // Small ridges left at the two edges of a scraping pass.
 for(const s of sides){
  mound(k,lod,1.81*s,-.58,.31,4.41,.19,clay[v]);
  mound(k,lod,1.99*s,2.98,.69,1.06,.59,clay[v]);
 }
 mound(k,lod,-.81,3.44,1.24,1.61,1.26,clay[v]);
 mound(k,lod,.61,3.32,1.43,1.28,1.09,clay[v]);
 mound(k,lod,.18,4.04,1.4,1.22,.69,clay[v]);
 if(lod===2)return;
 for(const [i,[x,z,r]] of [[.96,3.73,.77],[-1.44,3.91,.67],[-.29,3.53,.88],
  [-.8,4.51,.42],[1.55,4.05,.4],[2.06,3.11,.49],[-2.28,2.17,.33]].entries())
  mound(k,lod,x,z,r,r*.93,r*1.35,stones[(i+v)%4]);
 if(!lod)for(let j=0;j<11;j++){
  const a=2.4*j,r=.1+.085*Math.cos(j);
  mound(k,lod,2.2*Math.sin(a),4.55+.46*Math.cos(a),r,r*.85,r,stones[j%4]);
 }
}

function forkLoad(k,lod=0,v=0){
 // Skids straddle the forks. The deck underside sits on the tines at .239.
 for(const x of [-.75,0,.75])k.box(x,.168,1.34,.122,.142,1.02,'#774328');
 k.box(0,.284,1.34,1.67,.09,1.05,'#b97842');
 const wood=['#e1ac6a','#c58445','#dc9a52','#ebb879'];
 const n=[6,3,1][lod],rows=[5,3,1][lod];
 for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
  const x=.025*Math.sin(i+2*j);
  k.box(x,.33+(j+.5)*.9/rows,1.34+((i+.5)/n-.5)*.97,2.45,.9/rows-.007,.97/n-.006,wood[(i+j+v)%4]);
 }
 for(const x of [-.73,.73]){
  k.box(x,1.245,1.34,.09,.035,1,'#345454');
  for(const s of sides)k.box(x,.785,1.34+s*.493,.09,.92,.029,'#345454');
  if(!lod)k.box(x,.75,1.849,.12,.102,.034,'#bdbfb0');
 }
}

function gravelLoad(k,lod=0,v=0){
 const c=stones[v];
 k.box(0,1.81,-1.17,2.12,.88,4.44,c);
 for(const [i,z] of [-2.45,-1.21,.03].entries()){
  mound(k,lod,0,z,1.04,1.02,.62+(i===1?.21:0),c,2.24);
  if(lod===2)continue;
  for(const s of sides){
   mound(k,lod,s*.58,z+.31,.46,.61,.49,stones[(v+i+1)%4],2.245);
   if(!lod)mound(k,lod,s*.39,z-.38,.38,.41,.58,stones[(v+i+2)%4],2.242);
  }
 }
}

export const earthModels={digSite,bladeHeap,forkLoad,gravelLoad};
