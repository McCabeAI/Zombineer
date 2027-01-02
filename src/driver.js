import {walls} from './ridge-water.js';

// A temporary driving session overlays the original fleet. Vehicle identity
// is the key, so leaving the test restores the exact original arrangement.
export const actors={person:null,moved:new Map(),rolling:null,scenery:null,dig:null,
 // The tree crew. Trees already cut, what stands in their place, and the
 // workers while they are on screen.
 cut:null,standing:[],crew:[],
 // Where Camp's people are and are about to be, while somebody digs there.
 folk:null,
 // Is this ground under something the crew has parked or stacked?
 parked:null,
 // Worksites away from Iron Ridge. See sites.js.
 digs:[],
 // The bulldozer while it is out, stacks of logs in the woods, and trees taken
 // down there. See wood.js.
 dozer:null,stacks:[],gone:null,
 // The excavator while it pushes trees over. See rover.js.
 rover:null,
 // A crew sent out with the pickup. See outing.js.
 outing:[]};

// A finished dig stays on the map, so only draw it when it is in sight.
export function digInView({cam,w,h}){
 const p=actors.dig;
 return !!p&&Math.abs(p.x-cam.x)<w/(2*cam.zoom)+19&&Math.abs(p.z-cam.z)<h/(1.2*cam.zoom)+20;
}

// The two renderers regenerate wild tiles independently. Match the original
// planting point, never the current position of a moving trunk or stone.
export function simulatedWild(item,site=actors.dig){
 if(actors.cut?.(item)||actors.gone?.(item))return true;
 if(site){
  const x=item.x-site.x,z=item.z-site.z;
  if(Math.hypot(x,z)<10.5)return true;
  // Driving room around the dig.
  if((site.dozer||site.wrecks||site.cleared)&&Math.abs(x)<17&&z>-11&&z<17)return true;
  if(Math.abs(x)<10.5&&z>0&&z<18&&['tree','pine','fir'].includes(item.type))return true;
 }
 if(!actors.scenery)return false;
 for(const p of actors.scenery.keys())
  if(p.x===item.x&&p.z===item.z&&p.type===item.type)return true;
 return false;
}

export function eachActor(draw){
 for(const [car,pose] of actors.moved)
  draw(pose,car.type,pose.crashed?car.variant%4+12:car.visual??car.variant);
 if(actors.scenery)for(const [item,pose] of actors.scenery){
  // As a tree tips, shift the centre of its footprint along local +Z
  // from the root toward the crown. Dimensions are in model space.
  const {type,variant}=item;
  const rock=type==='rock',broad=type==='tree';
  const reach=rock?0:Math.sin(pose.pitch||0)*(broad?2.8:3.4);
  const width=rock?1:broad?2.45:2;
  if(pose.loose)draw(item,'tornSoil',rock?0:1,[1,.93,0]);
  draw(pose,type,variant,[width,Math.max(width,reach+.84),reach]);
 }
 if(actors.dig)for(const part of actors.dig.parts){
  if(part.scale!==0)draw(part,part.type,part.variant,part.footprint);
 }
 for(const s of actors.rover?[...actors.digs,actors.rover.site]:actors.digs)for(const part of s.parts)draw(part,part.type,part.variant,part.footprint);
 if(actors.dig?.water)for(const p of walls)draw({...p,x:p.x+actors.dig.x,z:p.z+actors.dig.z},'headwall',0,[.85,.4,0]);
 for(const part of actors.crew)draw(part,part.type,part.variant,part.footprint);
 for(const part of actors.outing)draw(part,part.type,part.variant,part.footprint);
 if(actors.dozer)draw(actors.dozer,'bulldozer',0);
 const dozer=actors.dig?.dozer;
 if(dozer&&!actors.dozer)draw(dozer.pose,dozer.type,dozer.variant);
 for(const w of actors.dig?.wrecks?.list??[])draw(w.pose,w.type,w.variant);
 const p=actors.person;
 // Nine shared poses keep geometry bounded even on a long walk.
 if(p)draw(p,'driver',Math.round(4*Math.sin(p.step||0)));
}

// Measure the two grips along one rigid shaft so neither hand slips
// while the blade lifts from the cut. The worker faces local +Z.
function shovel(k,t){
 const tilt=.75+.7*t,yaw=-.69,grip=[.29,.91+.17*t,.39];
 const wood='#ad6229',iron='#4d626a',edge='#b3cbd0';
 k.group(...grip,0,yaw,0,()=>k.group(0,0,0,-tilt,0,0,()=>{
  k.cyl(0,-.495,0,.047,.79,wood);
  for(const side of [-1,1]){
   k.rod([0,-.15,0],[side*.126,0,0],.028,iron);
   k.box(side*.181,-.959,.028,.034,.251,.092,iron);
  }
  k.rod([-.15,0,0],[.15,0,0],.046,'#ffb530');
  k.box(0,-.984,0,.388,.345,.063,edge,.026);
  k.box(0,-.958,.026,.34,.294,.037,iron,.018);
  k.cyl(0,-.829,.032,.062,.193,iron);
  if(t>0)k.ball(0,-.999,.06,.176,.168,.119,'#724328');
 }));
 const reach=.49*Math.sin(tilt);
 return [[grip[0]+reach*Math.sin(yaw),grip[1]-.49*Math.cos(tilt),grip[2]+reach*Math.cos(yaw)],grip];
}

// Both hands stay on the handle from the backswing to the trunk.
function axe(k,t){
 const mix=(a,b)=>a+(b-a)*t,grip=[mix(.3,.02),mix(1.2,.84),mix(.24,.56)+.1*Math.sin(Math.PI*t)];
 // Turn the handle at an even rate, so the blade follows one clean arc.
 const a=[.379,.778,-.499],b=[-.099,.06,.993],turn=Math.acos(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]);
 const d=a.map((v,i)=>(v*Math.sin((1-t)*turn)+b[i]*Math.sin(t*turn))/Math.sin(turn)),on=r=>grip.map((v,i)=>v+d[i]*r);
 k.rod(on(-.34),on(.72),.042,'#ad6229');
 const head=on(.66),blade=[head[0]-.2*(1-t)-.19*t,head[1]-.05,head[2]+.1*(1-t)];
 k.ball(...head,.085,.085,.085,'#4d626a');
 k.rod(head,blade,.082,'#4d626a');k.ball(...blade,.07,.15,.13,'#b3cbd0');
 return [on(-.24),on(.1)];
}
// A cut log rides on one shoulder while the free arm swings.
function shoulderLog(k,stride){
 k.cyl(.53,1.24,0,.2,2.2,'#835332',10,Math.PI/2);
 for(const s of [-1,1])k.cyl(.53,1.24,s*1.1,.172,.03,'#dba367',10,Math.PI/2);
 return [[-.43,.66,.1+.22*stride],[.5,1.04,.34]];
}
// A heavy plate on a pole, lifted and dropped to pack dirt.
function tamper(k,t){
 const y=.34*t,z=.5;
 k.rod([0,y+.06,z],[0,y+1.12,z],.036,'#ad6229');
 k.box(0,y+.045,z,.36,.08,.36,'#4d626a',.02);k.cyl(0,y+.13,z,.07,.11,'#ffb530');
 return [[-.05,y+.78,z],[.05,y+1,z]];
}

// Local +Z is forward. Swing arms opposite the stride, rolling each
// boot flat at contact. The hard hat and pack read at street zoom.
export function driver(k,lod,frame=0){
 // Each work action uses five reusable poses. Keep -4..4 for the driver.
 const action=frame>=10?Math.floor(frame/10):0,t=(frame%10)/4;
 const stride=!action?frame/4:action===3||action===5?2*t-1:0,bob=.035*Math.abs(stride),sides=[-1,1];
 const bend=action===1?.63*(1-t):action===2?1-t:action===8?.3+.45*t:0;
 // The whole body goes into an axe stroke: wound up and tall, then turned
 // through and down.
 // Sitting on a floor, as on the bed of a truck.
 const seated=action===9;
 const hip=seated?.2:.65+bob-.245*bend-(action===4?.05*t:0),back=-.14*bend,lean=.046+.54*bend+(action===4?.27*t-.09:0);
 const wound=action===4?.5-.6*t:0;
 const boot='#72472d',sole='#372825',bib='#33586b',denim='#446d81',shirt='#cc4b27',skin='#edaa72';
 const hair='#452a20',band='#b96a1b',gold='#ffba2d',strap='#51342b',pack='#226260';
 const box=(...args)=>k.box(...args),ball=(...args)=>k.ball(...args);
 for(const side of sides){
  const x=side*.148,z=seated?.52:side*stride*.25,y=Math.abs(stride)*(z<0?.091:.006);
  if(bend||seated){
   const knee=seated?[x*1.35,.47,.3]:[x*1.19,.351,.218*Math.sqrt(bend)];
   k.rod([x,hip,back],knee,.136,bib,9);
   ball(...knee,.132,.134,.134,denim);
   k.rod(knee,[x,.18+y,z],.122,bib,9);
  }else k.rod([x,.65+bob,0],[x,.18+y,z],.136,bib,9);
  box(x,.125+y,z+.038,.263,.205,.39,boot,.072);
  box(x,.034+y,z+.042,.272,.068,.4,sole,.03);
  k.cyl(x,y+.205,z,.148,.09,boot,9);
 }
 if(action){
  const hands=action===1?shovel(k,t):action===6?tamper(k,t):action===4?axe(k,t):action===5?shoulderLog(k,stride):action===7?sides.map(s=>[s*.24,1.1,.5]):seated?sides.map(s=>[s*.21,.6,.34]):sides.map(s=>[s*.207,.128+.716*(1-bend)+bob,.523+.076*bend]);
  if(action===3||action===2&&t>0){
   const [,y,z]=hands[0];
   k.ball(0,y+.044,z,.242,.147,.202,'#714127');
   k.ball(-.065,y+.134,z+.028,.14,.086,.128,'#97603b');
  }
  hands.forEach((hand,i)=>{
   const side=sides[i],shoulder=[side*.356*Math.cos(wound),hip+.368*Math.cos(lean),back+.368*Math.sin(lean)-side*.356*Math.sin(wound)];
   const elbow=[side*.458,(shoulder[1]+hand[1])/2-.13,(shoulder[2]+hand[2])/2-.055];
   k.rod(shoulder,elbow,.129,shirt);
   ball(...shoulder,.139,.138,.139,shirt);
   ball(...elbow,.127,.129,.127,'#ed7736');
   k.rod(elbow,hand,.098,skin);
   ball(...hand,.116,.119,.124,'#8b4c28');
  });
 }
 k.group(0,action?hip-.65*Math.cos(lean):bob,action?back-.65*Math.sin(lean):0,lean,wound,0,()=>{
  box(0,.818,0,.629,.65,.51,shirt,.168);
  box(0,.651,.01,.642,.336,.535,bib,.119);
  box(0,.923,.214,.38,.32,.118,denim,.046);
  box(0,.895,.28,.227,.127,.03,bib,.014);
  box(0,.683,.002,.642,.083,.553,strap,.04);
  box(0,.684,.29,.111,.075,.032,gold,.01);
  box(0,.919,-.308,.55,.54,.248,pack,.103);
  box(0,1.039,-.392,.555,.232,.145,'#438880',.068);
  for(const side of sides){
   const x=.19*side;
   box(x,1.074,.108,.086,.202,.294,denim,.032);
   ball(x,1.026,.265,.032,.032,.019,gold);
   box(x,.972,-.459,.052,.22,.036,strap,.012);
   box(x,.942,-.482,.061,.057,.019,gold);
   if(!action)k.group(.359*side,1.018,0,side*stride*.49-.18,0,.118*side,()=>{
    ball(0,-.082,0,.144,.187,.148,shirt);
    k.cyl(0,-.191,.002,.14,.061,'#ee7837');
    k.rod([0,-.208,0],[0,-.368,.07],.11,skin);
    ball(0,-.387,.079,.117,.138,.129,skin);
   });
  }
  // Oval face, ears, moustache and a ridged helmet with a flared lip.
  ball(0,1.349,.001,.349,.327,.325,skin,14);
  ball(0,1.424,-.1,.357,.291,.289,hair,12);
  for(const side of sides){
   ball(.335*side,1.341,.009,.071,.091,.062,skin);
   ball(.313*side,1.421,.097,.048,.119,.077,hair);
   ball(.119*side,1.398,.302,.034,.049,.023,'#241d1a');
   ball(.089*side,1.256,.326,.108,.056,.061,hair);
  }
  ball(0,1.33,.335,.072,.065,.069,skin);
  ball(0,1.534,-.007,.404,.279,.393,gold,14);
  ball(0,1.552,0,.075,.288,.401,'#ffd059',12);
  k.cyl(0,1.538,.006,.413,.062,band,16);
  ball(0,1.512,.055,.443,.052,.482,gold,16);
  box(0,1.633,.372,.143,.131,.042,band,.015);
  ball(0,1.633,.407,.05,.05,.021,'#ffedab');
 });
}
