import {createWorld,openStorage} from '../../src/world-save.js';
import {createValley,SIDE} from './valley.js';
import {createView} from './view.js';
import {dig,pile,riverDepth,NORMAL,SIZE,STEP} from './site.js';
const $=id=>document.getElementById(id),YARD=.764555,FOOT=.3048;
const START=92,DEEP=1.83;
const feet=m=>(m/FOOT).toFixed(1)+' ft',share=(q,of=NORMAL)=>Math.round(Math.max(0,q)/of*100);
// This test keeps its own saves, away from the real game's.
const factory={open:(name,v)=>indexedDB.open('zombineer-water-test',v)};

const view=createView($('world'));
let world=createWorld(),valley=createValley(world);
let tool='dig',speed=1,stock=START,job=null,script=null,last=0,sinceSave=0,slow=0,undo=[],stroke=null,here='bend',lastNote='';
const site=()=>valley.sites[here];

function enter(id){
 here=id;const map=id==='map';
 if(map)valley.visit(null);else{const s=valley.visit(id);view.show(s);home()}
 $('map').toggleAttribute('hidden',!map);$('gauges').hidden=$('tools').hidden=$('tags').hidden=$('undo').hidden=map;$('waits').hidden=!map;
 $('demo').hidden=id!=='bend';$('dirt').hidden=map;
 $('place').textContent=map?'Downriver':site().plan.name;
 undo=[];refresh();if(map)drawMap();save();
}
function home(){
 const w=innerWidth,h=innerHeight,fit=Math.min(w/46,h/50);
 view.size();view.look(here==='bend'?28:34,here==='bend'?32:31,Math.max(7.6,fit));
}
function refresh(){
 for(const id of ['look','dig','pile'])$(id).setAttribute('aria-pressed',tool===id);
 $('undo').disabled=!undo.length;$('speed').textContent=speed+'×';
 $('dirt').textContent=Math.round(stock/YARD).toLocaleString('en-US')+' cubic yards of dirt to pile';
}
function save(){valley.save();world.set('trial/stock',stock);if(!valley.sites.bend.changed&&!valley.sites.ford.changed)world.remove('trial/stock')}

// Digging and piling follow the finger. Undo puts back the dirt, not the water.
function begin(){
 const s=site();
 undo.push({cut:s.cut.slice(),fill:s.fill.slice(),stock,changed:s.changed});if(undo.length>8)undo.shift();
 stroke={piled:Float32Array.from(s.fill),at:null};
}
function work(x,z,what=tool){
 const s=site();
 if(what==='dig')stock+=dig(s,x,z,DEEP,stroke.piled);
 else if(stock>.05)stock-=pile(s,x,z,.45-s.plan.slope*z,stock);
}
function drag(x,z){
 const a=stroke.at??[x,z],n=Math.max(1,Math.ceil(Math.hypot(x-a[0],z-a[1])/.5));
 for(let k=stroke.at?1:0;k<=n;k++)work(a[0]+(x-a[0])*k/n,a[1]+(z-a[1])*k/n);
 stroke.at=[x,z];refresh();
}
function* showMe(){
 const s=valley.sites.bend,c=s.plan.river(30),d=s.plan.river(36);
 begin();
 for(let x=c+1;x<=45.5;x+=.3){work(x,30,'dig');yield}
 for(let k=0;k<50;k++)yield;
 for(let x=d-7;x<=d+7;x+=.16){work(x,36,'pile');yield}
}

const fingers=new Map(),canvas=$('world');
canvas.addEventListener('pointerdown',e=>{
 if(job)return;
 canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);
 if(fingers.size===1&&tool!=='look'&&e.button===0){
  script=null;const p=view.pick(e.clientX,e.clientY);begin();drag(p[0],p[2]);
 }else if(fingers.size===2&&stroke){
  // A second finger means move, so take back what the first one just did.
  if(performance.now()-stroke.t0<250||!stroke.moved)takeBack();
  stroke=null;
 }
 if(stroke)stroke.t0=performance.now();
});
canvas.addEventListener('pointermove',e=>{
 const was=fingers.get(e.pointerId);if(!was)return;
 const now=[e.clientX,e.clientY];
 if(fingers.size===1){
  if(stroke){const p=view.pick(...now);if(Math.hypot(p[0]-stroke.at[0],p[2]-stroke.at[1])>.3){stroke.moved=true;drag(p[0],p[2])}}
  else view.pan(...was,...now);
 }else if(fingers.size===2){
  const other=[...fingers].find(([k])=>k!==e.pointerId)[1];
  const mid=p=>[(p[0]+other[0])/2,(p[1]+other[1])/2],gap=p=>Math.hypot(p[0]-other[0],p[1]-other[1]);
  view.pan(...mid(was),...mid(now));view.pinch(...mid(now),gap(now)/Math.max(10,gap(was)));
 }
 fingers.set(e.pointerId,now);
});
for(const t of ['pointerup','pointercancel'])canvas.addEventListener(t,e=>{fingers.delete(e.pointerId);if(!fingers.size&&stroke&&!script){stroke=null;save()}});
canvas.addEventListener('wheel',e=>{e.preventDefault();view.pinch(e.clientX,e.clientY,Math.exp(-e.deltaY*.0012))},{passive:false});
function takeBack(){
 const u=undo.pop(),s=site();if(!u)return;
 script=null;s.cut.set(u.cut);s.fill.set(u.fill);stock=u.stock;s.touched();refresh();save();
}
for(const id of ['look','dig','pile'])$(id).onclick=()=>{tool=id;script=null;refresh()};
$('undo').onclick=takeBack;
$('speed').onclick=()=>{speed=speed===1?5:1;refresh()};
$('demo').onclick=()=>{if(!script){home();script=showMe()}};
$('away').onclick=()=>{script=stroke=null;enter('map')};
$('reset').onclick=()=>{$('ask').hidden=false};
$('no').onclick=()=>{$('ask').hidden=true};
$('yes').onclick=()=>{
 $('ask').hidden=true;job=script=stroke=null;$('work').hidden=true;valley.reset();world.remove('trial/stock');
 valley=createValley(world);stock=START;speed=1;enter('bend');
};
$('waits').onclick=e=>{
 const t=+e.target.dataset?.wait;if(!t||job)return;
 job={run:valley.pass(t),text:e.target.textContent.replace('Wait ','')};
 $('workText').textContent='Letting '+job.text+' go by';$('workBar').style.width='0';
 job.timer=setTimeout(()=>{if(job)$('work').hidden=false},150);
 for(const b of $('waits').children)b.disabled=true;
};

// The map. Line width follows the depth, so a pulse can be seen on its way.
const routes={
 upper:[[120,86],[96,130],[132,170],[108,214]],lower:[[108,214],[92,270],[130,320],[150,372]],
 gulch:[[120,86],[190,104],[238,140],[262,186]],creek:[[262,236],[268,290],[216,330],[150,372]],main:[[150,372],[190,420],[150,470],[196,532]]
};
function spline(p,t){
 const n=p.length-1,i=Math.min(n-1,Math.floor(t*n)),f=t*n-i,a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(n,i+2)];
 return [0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(3*b[k]-a[k]-3*c[k]+d[k])*f**3));
}
function drawMap(){
 const f=valley.flow,parts=[];
 const path=(p,a,b)=>{let d='';for(let k=0;k<=6;k++){const [x,y]=spline(p,a+(b-a)*k/6);d+=(k?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}return d};
 parts.push('<path d="M120 20C138 44 104 62 120 86" fill="none" stroke="#45b5b1" stroke-width="15"/>');
 for(const [k,p] of Object.entries(routes)){
  const bed=k==='main'?19:13;
  parts.push(`<path d="${path(p,0,.34)}${path(p,.33,.67)}${path(p,.66,1)}" fill="none" stroke="#a98d55" stroke-width="${bed+3}" stroke-linecap="round"/>`);
  const n=18,r=valley.reaches[k];
  for(let i=0;i<n;i++){
   const deep=r.depthAt((i+.5)/n),full=r.depthFor(k==='main'?NORMAL+SIDE:NORMAL);
   if(deep>.03)parts.push(`<path d="${path(p,i/n,(i+1)/n+.01)}" fill="none" stroke="#45b5b1" stroke-linecap="round" stroke-width="${(bed*Math.min(1.15,deep/full)).toFixed(1)}"/>`);
  }
 }
 const wet=Math.min(1,valley.field.depth/.6),acres=Math.round(wet*10);
 parts.push(`<ellipse cx="262" cy="212" rx="44" ry="25" fill="#b9a04f"/><ellipse cx="262" cy="212" rx="${44*Math.sqrt(wet)}" ry="${25*Math.sqrt(wet)}" fill="#45b5b1"/>`);
 parts.push('<path d="M160 540Q196 520 232 540L226 572H166Z" fill="#45b5b1"/><path d="M158 574H234" stroke="#d8ccb0" stroke-width="10" stroke-linecap="round"/>');
 const ford=f.ford,spot=(x,y,id,name,a,b,end='start')=>`<g ${id?`role="button" tabindex="0" data-go="${id}"`:''}>${id?`<rect x="${end==='end'?x-112:x-10}" y="${y-22}" width="122" height="66" rx="12" fill="#275556" stroke="#112c2d" stroke-width="2"/>`:''}<text x="${x}" y="${y}" text-anchor="${end}">${name}</text><text class="sub" x="${x}" y="${y+18}" text-anchor="${end}">${a}</text><text class="sub" x="${x}" y="${y+35}" text-anchor="${end}">${b}</text></g>`;
 parts.push('<circle cx="120" cy="86" r="9" fill="#ffd766" stroke="#3a2712" stroke-width="3"/><circle cx="108" cy="214" r="9" fill="#ffd766" stroke="#3a2712" stroke-width="3"/>');
 parts.push(spot(152,48,'bend','Camp bend','Tap to go back',''),
  spot(86,196,'ford','Mill ford','2 miles down',share(ford)+'% of normal','end'),
  spot(262,256,'','Hollow Farm',acres?acres+' of 10 acres wet':'Dry fields',valley.field.depth>.02?feet(valley.field.depth)+' deep':'','middle'),
  spot(200,384,'','Streams meet','5 miles down',''),
  spot(142,540,'','Lowford Dam','43 miles down',share(f.dam,NORMAL+SIDE)+'% of normal','end'));
 $('map').innerHTML='<g transform="translate(36 8)">'+parts.join('')+'</g>';
}
const go=e=>{const id=e.target.closest?.('[data-go]')?.dataset.go;if(id&&!job)enter(id)};
$('map').addEventListener('click',go);$('map').addEventListener('keydown',e=>{if(e.key==='Enter')go(e)});

function clock(){
 const m=Math.floor(valley.clock/60)+480,h=Math.floor(m/60)%24;
 return 'Day '+(1+Math.floor(m/1440))+', '+((h+11)%12+1)+':'+String(m%60).padStart(2,'0')+(h<12?' AM':' PM');
}
function note(){
 const f=valley.flow,a=share(f.river),b=share(f.hollow),s=site();
 if(here==='map')return clock()+'. '+(share(f.ford)<90?'Mill ford is running low.':b>3&&f.farm<.1?'The new stream is on its way to the farm.':'Tap a yellow spot to go there.');
 if(!world.failed||!s?.changed){if(here==='ford')return share(f.ford)<5?'The mill has no river left. It all turned off upstream.':share(f.ford)<90?'Less water is reaching the mill.':'The river turns the mill wheel. What you do upstream lands here.'}
 if(!s.changed)return 'Drag to dig from the river to the dry hollow. Use two fingers to move.';
 if(b>85)return 'You turned the river. Open the map to see who loses it.';
 const dammed=s.fill.some(v=>v>.5);
 if(dammed&&a<40&&b<=85)return 'The river is turning. Give it a minute to fill the hollow.';
 if(b>3)return 'The river is splitting. Pile a dam below your ditch to turn it all.';
 if(a<90)return dammed?'The river is backing up behind your dirt.':'The river is filling your ditch.';
 return 'Reach the river and the hollow, and the water does the rest.';
}
function hud(){
 const f=valley.flow,n=note();
 if(n!==lastNote)$('note').textContent=lastNote=n;
 if(here==='map')return;
 const bend=here==='bend',rows=bend?[['Down the river',share(f.river)],['Down the hollow',share(f.hollow)]]:[['River arriving',share(f.ford)],['River leaving',share(f.fordOut)]];
 rows.forEach(([name,v],i)=>{const k='g'+(i+1);$(k+'n').textContent=name;$(k+'v').textContent=v+'%';$(k).style.width=Math.min(100,v)+'%'});
}
function tags(){
 const s=site(),at=(el,text,x,z)=>{const i=Math.round(x/STEP)+Math.round(z/STEP)*SIZE,p=view.screen(x,.6,z);el.textContent=text(s.water.depth[i]);el.style.transform=`translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`};
 const deep=d=>d>.05?feet(d)+' deep':'dry';
 if(here==='bend'){at($('tagA'),d=>'River, '+deep(d),s.plan.river(20),20);at($('tagB'),d=>'Hollow, '+deep(d),52,46);$('tagB').hidden=false}
 else{at($('tagA'),d=>'Ford, '+deep(d),s.plan.river(44),44);$('tagB').hidden=true}
}

const stats=new URLSearchParams(location.search).has('stats')?{frames:0,water:0,draw:0,from:performance.now()}:null;
let tick=0;
function frame(now){
 requestAnimationFrame(frame);
 const gap=Math.min(.4,(now-last)/1000||0),dt=Math.min(.05,gap);last=now;tick++;
 const t0=performance.now();
 if(job){
  let s;do s=job.run.next();while(!s.done&&performance.now()-t0<14);
  if(!s.done)$('workBar').style.width=Math.round(s.value*100)+'%';
  else{clearTimeout(job.timer);job=null;$('work').hidden=true;for(const b of $('waits').children)b.disabled=false;save();drawMap()}
  hud();return;
 }
 if(script){for(let k=0;k<gap*100&&script;k++)if(script.next().done){script=stroke=null;save()}refresh()}
 // Keep up with the clock only as fast as this phone can. Slow water beats
 // a frozen screen.
 const pace=slow>12?Math.max(.2,12/slow):1,run=valley.pass(dt*speed*pace);
 if(dt>0)while(!run.next().done);
 const t1=performance.now();slow+=((t1-t0)/pace-slow)*.05;
 if(here==='map'){if(tick%20===0)drawMap()}
 else{const f=valley.flow;view.draw(dt*speed*pace,here==='bend'?[NORMAL,f.river,f.hollow]:[f.ford,f.fordOut],true);if(tick%6===0)tags()}
 if(tick%12===0)hud();
 if((sinceSave+=dt)>4){sinceSave=0;if(!stroke)save()}
 if(stats){stats.frames++;stats.water+=t1-t0;stats.draw+=performance.now()-t1;
  if(now-stats.from>1000){const n=stats.frames;$('dirt').textContent=`${Math.round(n*1000/(now-stats.from))} fps, water ${(stats.water/n).toFixed(1)} ms, draw ${(stats.draw/n).toFixed(1)} ms, save ${Math.round(valley.saveSize()/1024)} KB`;Object.assign(stats,{frames:0,water:0,draw:0,from:now})}}
}
addEventListener('resize',()=>view.size());
addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});

view.size();enter('bend');requestAnimationFrame(frame);
openStorage(globalThis.indexedDB?factory:undefined).then(async storage=>{
 if(!storage)return;
 const w=createWorld(storage),v=createValley(w);
 try{const found=await v.load();await w.load(['trial/stock']);
  // Someone may already have started digging while the save was opening.
  if(valley.sites.bend.changed)return;
  world=w;valley=v;if(found)stock=w.get('trial/stock')??START;enter(here);
 }catch(err){console.warn('Starting fresh, the save could not be read',err)}
});
if(new URLSearchParams(location.search).has('debug'))Object.assign(globalThis,{trial:{get valley(){return valley},view,enter,showMe,get script(){return script}}});
