import {coach,metal as M,sides,tint} from './coachwork.js';
import {stretched} from './trucks.js';
import {bay,cab} from './plant.js';
// The tractor is a town truck's nose between two giant lugged wheels. The
// harvester shares its paint and its rounded panels.
const {PI,sin,cos}=Math,H=PI/2;
const fields=['#f0a829','#b9402b','#5b8a3c','#98703f'];

export function farmTractor(k,lod,v,damage){
 const g=coach(k,lod),{near,mid}=g,c=fields[v],hi=tint(c,.25),lo=tint(c,-.28),nc=near?.03:0;
 const worn=v===3,side=v%2?1:-1,R=1.03,rear=-1.02,fore=1.22;
 for(const s of sides){
  g.wheel(s,.935,rear,R,.54,{hub:lo,lugs:true});
  g.wheel(s,.8,fore,.47,.34,{hub:lo,lugs:true,flat:!!damage&&s===side});
  g.fender(s,.97,R,rear,1.09,.27,.13,.25,2.5,c);
  if(mid)k.box(s*.64,1.5,-.95,.06,.9,1.1,c,nc);
 }
 k.box(0,.72,-.1,.7,.34,3.7,M.dark);
 // Axle housings and the gearbox behind the cab.
 k.cyl(0,R,rear,.2,1.5,M.iron,near?12:6,0,0,H);
 if(mid)k.cyl(0,.5,fore,.09,1.3,M.iron,6,0,0,H);
 g.along(g.roll([[-.5,.5,.62,1.5,.16],[-1.62,.44,.62,1.42,.16]].reverse(),.06,1),c);
 k.box(0,1.55,-1.12,1.06,.1,.94,lo,nc);
 stretched(k,g,{wide:.95,tall:1.06,base:.17,wheel:fore,nose:2.07,back:-.52},
  {c,open:!!damage,broken:!!damage||worn,worn,side,boards:false,roof:tint(c,.08)});
 if(near)for(const s of sides){
  // Toolbox, work lamp and step.
  g.lamp(s*.45,2.47,.0,.075);
  for(let i=0;i<2;i++)k.box(s*.9,.5+i*.28,.35,.24,.05,.32,M.steel,.015);
  k.beam([s*.84,.45,.35],[s*.8,1.0,.35],.05,.05,M.dark);
 }
 if(mid){
  k.box(0,1.77,-1.1,.72,.34,.5,c,near?.06:0);
  k.box(0,1.95,-1.1,.76,.05,.54,lo,near?.02:0);
  // Lift arms and links over the drawbar.
  for(const s of sides){k.beam([s*.3,1.5,-1.3],[s*.34,1.28,-1.96],.09,.11,hi);k.rod([s*.34,1.28,-1.94],[s*.3,.62,-1.96],.035,M.steel,near?7:4);k.cyl(s*.6,1.46,-1.68,.07,.05,M.red,near?10:6,H)}
  if(near){for(const s of sides)for(const z of [-.9,-1.3])g.bolt(s*.37,1.8,z,.03,M.brass);k.box(0,1.8,-.84,.12,.08,.03,M.chrome)}
 }
 g.stack(.62,1.35,.5,1.45,.06);
 // The hitch meets the implement exactly at the back of the envelope.
 k.box(0,.55,-1.83,.34,.2,.54,M.iron,nc);
 if(mid)k.cyl(0,.69,-1.97,.085,.14,M.brass,near?10:6);
 if(worn&&!damage)g.blister(.2,1.93+.06,-1.1,.14);
}

export function harvester(k,lod,v,damage){
 const g=coach(k,lod),{near,mid}=g,c=fields[v],hi=tint(c,.25),lo=tint(c,-.28),trim=v===0?'#f6e7c0':M.cream,nc=near?.03:0;
 const worn=v===3,side=v%2?1:-1;
 for(const s of sides){
  g.wheel(s,1.3,.31,.94,.6,{hub:M.brass,rim:c,lugs:true});
  g.wheel(s,1.02,-2.55,.56,.44,{hub:M.brass,rim:c,lugs:true,flat:!!damage&&s===side});
  g.fender(s,1.3,.94,.31,1.0,.31,.11,.35,PI*.92,c);
 }
 k.box(0,1.1,-1.2,1.5,.6,4.3,M.dark);
 k.cyl(0,.94,.31,.16,2.3,M.iron,near?10:6,0,0,H);if(mid)k.cyl(0,.56,-2.55,.1,1.8,M.iron,6,0,0,H);
 // Threshing body, sloping down to the straw hood at the tail.
 g.along(g.roll(g.roll([[-3.42,1.02,1.25,2.25,.28,.03],[-2.9,1.24,1.15,2.72,.32,.05],[-2.3,1.3,1.15,2.9,.32,.05],[-.5,1.3,1.15,2.9,.32,.05]],.12),.16,near?3:1,true),c);
 g.along([[-3.68,.84,.86,1.35,.1],[-3.3,.9,1.0,1.95,.16]],lo);
 for(const s of sides){
  k.box(s*1.3,2.06,-1.55,.03,.3,2.6,trim,near?.01:0);
  if(!mid)continue;
  for(const z of [-2.2,-1.2]){
   k.box(s*1.305,1.56,z,.04,.56,.84,hi,near?.016:0);
   g.louvers(s,1.33,1.56,z,.36,.56,4,lo);
   if(near)for(const y of [1.34,1.78])for(const t of sides)g.bolt(s*1.33,y,z+t*.36,.026);
  }
  k.box(s*.86,2.32,-3.14,.2,.14,.3,M.red,near?.04:0);
  if(near)g.seam([s*1.31,2.35,-2.8],[s*1.31,2.35,-.6]);
 }
 // Open grain tank with flared walls and a heap inside.
 const wall=[[2.86,1.0,-2.45,-.62],[3.28,1.2,-2.66,-.5]];
 for(const s of sides)k.quad(...(s>0?[[1.0,2.86,-.62],[1.0,2.86,-2.45],[1.2,3.28,-2.66],[1.2,3.28,-.5]]:[[-1.0,2.86,-2.45],[-1.0,2.86,-.62],[-1.2,3.28,-.5],[-1.2,3.28,-2.66]]),c);
 k.quad([-1,2.86,-.62],[1,2.86,-.62],[1.2,3.28,-.5],[-1.2,3.28,-.5],c);k.quad([1,2.86,-2.45],[-1,2.86,-2.45],[-1.2,3.28,-2.66],[1.2,3.28,-2.66],c);
 g.path([[-1.2,3.28,-.5],[1.2,3.28,-.5],[1.2,3.28,-2.66],[-1.2,3.28,-2.66],[-1.2,3.28,-.5]],.045,hi,near?7:4);
 const heap=(q,y)=>Array.from({length:near?14:8},(_,i)=>{const a=i/(near?14:8)*2*PI;return [1.12*q*cos(a)**3*.3+1.12*q*cos(a)*.8,y,-1.56+1.0*q*sin(a)**3*.3+1.0*q*sin(a)*.8]});
 k.skin([heap(1.03,3.1),heap(.6,3.26),heap(.2,3.36),heap(0,3.38)],'#e3b04b',{close:true});
 cab(k,g,0,2.12,3.3,[.86,-.36,1.28],[.82,-.3,1.12],c,{broken:!!damage||worn,roof:trim,skirt:.62,side});
 if(near){
  // Ladder and rail up to the cab door.
  for(let i=0;i<5;i++)k.rod([1.66,.72+i*.24,.95+i*.03],[1.66,.72+i*.24,1.35+i*.03],.022,M.steel,5);
  for(const z of [.95,1.35])k.rod([1.66,.6,z-.02],[1.66,1.9,z+.14],.025,M.steel,5);
  g.path([[1.5,1.95,1.3],[1.5,2.6,1.3],[1.5,2.6,.3],[1.5,1.95,.3]],.022,M.brass,5);
 }
 if(mid){k.box(1.3,1.92,.72,.56,.05,1.3,M.iron);k.cyl(.55,3.55,.0,.08,.14,M.amber,near?10:6)}
 g.stack(-.95,2.7,-3.0,.72,.07);
 // Unloading pipe folded back along the left flank.
 g.path([[-1.28,2.3,-.7],[-1.5,2.95,-.9],[-1.62,3.05,-3.1],[-1.62,2.72,-3.44]],.14,hi,near?12:mid?8:5);
 if(mid){k.cyl(-1.62,2.66,-3.47,.17,.16,M.tyre,near?12:7,.4);for(const z of [-1.5,-2.5])k.cyl(-1.575-(z+1.5)*-.03,3.0,z,.165,.08,M.dark,near?12:7,H)}
 if(damage)bay(k,g,-.1,2.93,-2.92,1.3,.5,c);else if(worn)g.blister(-.3,2.93,-2.72,.18);
 // Feeder throat down to the header.
 k.beam([0,1.55,.9],[0,.62,2.15],1.3,.6,c);
 if(mid){k.beam([0,1.87,1.0],[0,.94,2.25],1.0,.06,lo);for(const s of sides)g.ram([s*.82,1.1,.9],[s*.95,.6,2.05],.07,c)}
 // Scooped header floor, back wall, auger and the row of fingers.
 const scoop=[[.94,1.96],[.5,1.98],[.2,2.16],[.12,2.6],[.12,3.42]];
 for(const [d,col,out] of [[0,M.steel,[0,9,9]],[-.07,c,[0,-9,-5]]])k.skin(scoop.map(([y,z])=>[-2.72,0,2.72].map(x=>[x,Math.max(.0,y+d*.9),z+d])),col,{out});
 k.rod([-2.74,1.0,1.95],[2.74,1.0,1.95],.08,hi,near?9:5);
 k.cyl(0,.44,2.42,.13,5.3,M.iron,near?10:5,0,0,H);
 if(near)for(let i=-10;i<=10;i++)if(Math.abs(i)>1)k.cyl(i*.25,.44,2.42,.24,.03,M.steel,9,0,0,H+.3*Math.sign(i));
 for(const s of sides){
  const side=[[.05,2.0],[.05,3.5],[.2,3.78],[.45,3.5],[1.05,2.5],[1.05,1.9]];
  k.skin([side.map(([y,z])=>[s*2.72,y,z]),side.map(([y,z])=>[s*2.86,y,z])],c,{close:true});
  for(const x of [2.72,2.86])k.skin([side.map(([y,z])=>[s*x,y,z]),side.map(()=>[s*x,.5,2.9])],x>2.8?c:lo,{close:true,out:[s*(x>2.8?9:0),.5,2.9]});
  if(near){g.bolt(s*2.855,.8,2.3,.04,M.brass);g.bolt(s*2.855,.3,3.3,.04,M.brass)}
  k.beam([s*2.78,1.08,2.05],[s*2.78,1.12,2.95],.09,.09,lo);
 }
 k.cyl(0,1.12,2.95,.07,5.5,M.iron,near?8:5,0,0,H);
 const bats=mid?6:4,r=.5;
 for(let j=0;j<bats;j++){
  const a=(j+.3)*2*PI/bats,y=1.12+r*cos(a),z=2.95+r*sin(a);
  k.box(0,y,z,5.3,.09,.07,M.brass);
  if(near)for(let i=-13;i<=13;i++)k.box(i*.2,y-.1,z+.03,.016,.18,.016,M.steel);
  if(mid)for(const x of [-2.6,-1.3,0,1.3,2.6])k.rod([x,1.12,2.95],[x,y,z],.025,lo,4);
 }
 if(mid)for(const x of [-2.6,2.6])k.cyl(x,1.12,2.95,.14,.07,c,near?12:7,0,0,H);
 k.box(0,.1,3.42,5.4,.05,.12,M.dark);
 if(near)for(let j=-17;j<=17;j++)k.beam([j*.155,.1,3.42],[j*.155,.1,3.66],.06,.04,M.steel);
}
