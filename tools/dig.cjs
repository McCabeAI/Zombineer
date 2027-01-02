// node dig.cjs out x,z,zoom tool "dx,dz;dx,dz;..." (metres about look point)  [secs]
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const [,,file,look,...rest]=process.argv;const W=+(process.env.W||900),H=+(process.env.H||640);
const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
const heard=new Set();p.on('pageerror',e=>{if(!heard.has(e.message)){heard.add(e.message);console.log('ERR',e.stack.slice(0,300))}});p.on('console',m=>{const t=m.text();if((m.type()==='error'||m.type()==='warning')&&!/GL Driver/.test(t))console.log(t.slice(0,300))});
await p.goto('file:///home/user/Zombineer/index.html?gpu&stats');await p.waitForTimeout(1500);
const [x,z,zoom]=look.split(',').map(Number);await p.evaluate(([x,z,zoom])=>window.zombineer.look({x,z,zoom}),[x,z,zoom]);await p.waitForTimeout(800);
await p.click('#terrain');await p.waitForTimeout(1200);
const at=(u,v)=>p.evaluate(([u,v])=>{const Z=window.zombineer,{cam,w,h}=Z.view;let best=null,d=1e9;for(let i=0;i<w;i+=6)for(let j=0;j<h;j+=6){const q=Z.worldAt(i,j),e=Math.hypot(q.x-u,q.z-v);if(e<d){d=e;best=[i,j]}}return best},[u,v]);
let n=0;const shot=async()=>p.screenshot({path:file+(n++)+'.png'});
for(const s of rest){
 if(s.startsWith('wait')){await p.waitForTimeout(1000*+s.slice(4));continue}
 if(s.startsWith('more')){for(let i=0;i<+(s.slice(4)||1);i++)await p.evaluate(()=>window.zombineer.town.more('ground'));continue}
 if(s==='arrive'){await p.evaluate(async()=>{const {town,crew}=window.zombineer;for(let n=0;n<14&&crew.present<2;n++){for(const q of town.state.people)if(q.trip>1)q.trip=.5;await new Promise(r=>setTimeout(r,700))}});continue}
 if(s.startsWith('ff')){await p.evaluate(async secs=>{const {sites,crew,town}=window.zombineer,send=crew.staff;crew.staff=()=>{};const t0=performance.now();for(let t=0;t<secs&&crew.job&&!crew.job.done;t+=.1){send(3);sites.tick(.1,Infinity,window.zombineer.view);if(Math.round(t*10)%50===0)await new Promise(r=>setTimeout(r,0));if(performance.now()-t0>+(window.most??25000))break}crew.staff=send},+s.slice(2));continue}
 if(s==='exit'){await p.click('#earth-leave, #terrain-close, .earth-close').catch(()=>{});continue}
 if(s==='shot'){await shot();continue}
 if(s.startsWith('#')){await p.click(s);await p.waitForTimeout(300);continue}
 if(s.startsWith('depth')){await p.click('.earth-depths button:nth-child('+s.slice(5)+')');continue}
 const pts=s.split(';').map(q=>q.split(',').map(Number));
 const a=[];for(const [u,v] of pts)a.push(await at(x+u,z+v));
 await p.mouse.move(...a[0]);await p.mouse.down();for(const q of a.slice(1))await p.mouse.move(...q,{steps:6});await p.mouse.up();await p.waitForTimeout(700);await p.waitForFunction(()=>!/Working out/.test(document.querySelector('#earth-message').textContent),null,{timeout:20000});
}
await shot();
console.log(await p.evaluate(()=>{const {crew,sites}=window.zombineer;return JSON.stringify({job:!!crew.job,done:crew.job?.done,moved:crew.job?.moved|0,kg:crew.plan?.kg|0,note:crew.job?.note,present:crew.present,list:sites.list.length,msg:document.querySelector('#earth-message').textContent,info:document.querySelector('#earth-info').textContent,out:document.querySelector('output').textContent})}));
await b.close()})();
