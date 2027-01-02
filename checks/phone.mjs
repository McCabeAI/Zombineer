// Drives the real page on an iPhone 17 Pro sized screen with real touches.
//   const g=await play({dir:'/path/to/checkout'})
// The page is built from dir's source with one extra line that hands the
// game's modules to the test as window.Z, so a check can count dirt and water.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import path from 'node:path';
const require=createRequire(import.meta.url);
export const PHONE={width:402,height:874};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Modules the tests may want. Missing ones are left out.
const MODS=['dig-site','fleet','pace','wilds','worksite','ridge-dozer','driver','solids','soil','trouble','region','valley','world-save','camera','work-list','town','map-solids','park'];
export async function bundle(dir,extra=[]){
 const req=createRequire(path.join(dir,'package.json')),{build,transform}=req('esbuild');
 const read=f=>readFileSync(path.join(dir,f),'utf8');
 const mods=[...MODS,...extra].filter(m=>existsSync(path.join(dir,'src',m+'.js')));
 const all=[...mods.map(m=>[m,'./src/'+m+'.js']),...['solid-check','crew-solid-check'].filter(m=>existsSync(path.join(dir,'tests',m+'.js'))).map(m=>[m,'./tests/'+m+'.js'])];
 const out=await build({stdin:{contents:all.map(([n,f],i)=>`import * as m${i} from '${f}';`).join('')+`window.Z={${all.map(([n],i)=>JSON.stringify(n)+':m'+i).join(',')}};import './src/main.js';`,resolveDir:dir},
  bundle:true,format:'iife',write:false,target:['safari16','chrome106'],plugins:[{name:'hook',setup(b){b.onLoad({filter:/src\/work-board\.js$/},a=>({contents:readFileSync(a.path,'utf8').replace('town=createTown(','window.Z_crew=()=>crew;town=createTown(')}));b.onLoad({filter:/src\/main\.js$/},a=>({contents:readFileSync(a.path,'utf8').replace('const crew=workBoard(','const crew=window.Z_board=workBoard(').replace('map.paint(t);','(window.Z_blind&&performance.now()-(window.Z_drawn??-1e9)<Z_blind||(window.Z_drawn=performance.now(),map.paint(t)));').replace('let simulationTime=0',';window.Z_cam=()=>dims;window.Z_go=c=>cycle.frame(c);window.Z_stats=()=>map.stats();let simulationTime=0')}))}}]});
 const css=await transform(read('style.css'),{loader:'css'}),js=out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
 return read('src/shell.html').replace('<!-- styles -->',()=>'<style>'+css.code+'</style>').replace('<!-- game -->',()=>'<script>'+js+'</script>').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,'');
}
// How long the game's own code takes each frame, and every stall over 250 ms.
// The picture is drawn by software here, so frame rate means nothing: the
// script's own time is what carries over to a phone.
function watchFrames(){
 const raf=window.requestAnimationFrame.bind(window),F=window.Z_frames={ms:[],long:[]};
 window.requestAnimationFrame=f=>raf(t=>{const a=performance.now();try{f(t)}finally{const d=performance.now()-a;F.ms.push(d);if(F.ms.length>4000)F.ms.shift();if(d>100)F.long.push([Math.round(a),Math.round(d)])}});
}
export async function play({dir,query='?gpu',scale=1,video=null,size=PHONE,html=null,extra}={}){
 html??=await bundle(dir,extra);
 const server=createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(html)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const {chromium}=require('playwright');
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const context=await browser.newContext({viewport:size,deviceScaleFactor:scale,hasTouch:true,isMobile:true,...video&&{recordVideo:{dir:video,size}}});
 const errors=[],url='http://127.0.0.1:'+server.address().port+'/'+query;
 const g={browser,context,errors,url,sleep,page:null,
  // Swap the game for another build on the same phone, with its saves.
  use:h=>{html=h}};
 g.open=async()=>{
  if(g.page)await g.page.close();
  const page=g.page=await context.newPage();
  page.on('pageerror',e=>errors.push('page: '+e.stack?.slice(0,500)));
  page.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text()))errors.push(m.type()+': '+m.text().slice(0,600))});
  await page.addInitScript(watchFrames);
  await page.addInitScript('window.ridgeAudit='+ridgeAudit);
  await page.goto(url);await page.waitForFunction(()=>!document.querySelector('#status')&&window.Z_board?.town,null,{timeout:60000});
  g.cdp=await context.newCDPSession(page);
  return page;
 };
 const touch=(type,pts)=>g.cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))});
 g.touch=touch;
 g.tap=async(x,y)=>{await touch('touchStart',[[x,y]]);await sleep(40);await touch('touchEnd',[])};
 // Tap a control where a finger would, and fail if something covers it.
 g.press=async sel=>{
  const p=await g.page.evaluate(s=>{const e=document.querySelector(s);if(!e)return {why:'missing'};const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return {x,y,w:r.width,h:r.height,why:!r.width?'hidden':e.disabled?'disabled':t&&(e.contains(t)||t.contains(e))?'':'covered by '+(t?.id||t?.tagName)}},sel);
  if(p.why)throw Error(sel+' '+p.why);
  await g.tap(p.x,p.y);await sleep(120);return p;
 };
 g.drag=async(pts,ms=400)=>{
  await touch('touchStart',[pts[0]]);
  for(let i=1;i<pts.length;i++)for(let k=1;k<=8;k++){const a=pts[i-1],b=pts[i];await touch('touchMove',[[a[0]+(b[0]-a[0])*k/8,a[1]+(b[1]-a[1])*k/8]]);await sleep(ms/8/(pts.length-1))}
  await touch('touchEnd',[]);
 };
 g.pinch=async(x,y,from,to)=>{
  await touch('touchStart',[[x-from/2,y]]);await touch('touchStart',[[x-from/2,y],[x+from/2,y]]);
  for(let k=1;k<=10;k++){const d=from+(to-from)*k/10;await touch('touchMove',[[x-d/2,y],[x+d/2,y]]);await sleep(25)}
  await touch('touchEnd',[]);
 };
 g.frames=(clear=true)=>g.page.evaluate(c=>{const F=Z_frames,a=[...F.ms].sort((x,y)=>x-y),q=k=>+(a[Math.floor(k*(a.length-1))]??0).toFixed(1),r={n:a.length,p50:q(.5),p95:q(.95),max:q(1),long:F.long.slice(-12)};if(c){F.ms=[];F.long=[]}return r},clear);
 // Draw only now and then, so the game itself runs at a phone's pace here.
 g.blind=ms=>g.page.evaluate(v=>{window.Z_blind=v},ms);
 g.shot=async f=>{await g.page.evaluate(()=>{window.Z_drawn=-1e9});await sleep(350);mkdirSync(path.dirname(f),{recursive:true});return g.page.screenshot({path:f})};
 g.ev=(f,a)=>g.page.evaluate(f,a);
 // World point to screen point, the way the game draws it.
 g.at=(x,z)=>g.ev(([x,z])=>{const {cam,w,h}=Z_cam();return [w/2+(x-cam.x)*cam.zoom,h/2+(z-cam.z)*cam.zoom*Z.camera.pitchAt(cam.zoom)]},[x,z]);
 g.text=()=>g.page.evaluate(()=>[...document.querySelectorAll('strong,span,small,button,h1,h2')].filter(e=>e.offsetWidth&&e.textContent.trim()&&!e.querySelector('strong,span,small,button')).map(e=>(e.id?'#'+e.id+' ':'')+e.textContent.trim()+(e.disabled?' (disabled)':'')));
 g.audit=()=>g.page.evaluate(()=>ridgeAudit());
 g.close=async()=>{const v=g.page?.video();await context.close();await browser.close();server.close();return v?.path()};
 await g.open();return g;
}

// Everything at Iron Ridge that must add up: dirt in kg, water in m3, and any
// two drawn solids sharing a space, there and at Camp.
function ridgeAudit(){
 const {ridge}=Z.worksite,{soil,job,heap}=ridge,{cut,fill}=soil.layers,a=soil.step**2;
 let kg=0;for(let n=0;n<cut.length;n++)kg+=fill[n]*a*Z.soil.LOOSE_DENSITY-cut[n]*a*Z.soil.NATIVE_DENSITY;
 const m=job&&!job.done?job.machine??{}:{},load=job?.packers?.load??0,lift=(m.bucket??0)+(m.air??0);
 const truck=ridge.truck?.load??0,total=kg+heap.kg+truck+load+(typeof lift==='number'?lift:0);
 const faults=[...Z['solid-check'].faults(ridge.site),...Z['crew-solid-check'].faults(Z_crew())];
 const w=ridge.water?.audit?.();
 return {total:Math.round(total),ground:Math.round(kg),heap:Math.round(heap.kg),truck:Math.round(truck),hand:Math.round(load),air:lift,water:w&&{held:+w.held.toFixed(2),adrift:+w.adrift.toFixed(5)},
  job:job&&{done:!!job.done,paused:!!job.paused,stopped:!!job.stopped,moved:Math.round(job.moved),progress:job.progress,held:ridge.held,present:ridge.present,left:ridge.minutesLeft},faults,
  trouble:JSON.parse(localStorage.getItem('zombineer-trouble')||'[]').map(t=>t.what+': '+t.why+' x'+t.times)};
}
