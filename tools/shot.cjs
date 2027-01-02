// node shot.cjs out place|x,z,zoom [w h] 
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const [,,file,...views]=process.argv;const W=+(process.env.W||393),H=+(process.env.H||852);
const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,400))});
await p.goto('file://'+(process.env.HTML||'/home/user/Zombineer/index.html')+'?gpu&stats');await p.waitForTimeout(1500);
for(let i=0;i<views.length;i++){const v=views[i];
 if(v.includes(',')){const [x,z,zoom]=v.split(',').map(Number);await p.evaluate(([x,z,zoom])=>window.zombineer.look({x,z,zoom}),[x,z,zoom])}
 else await p.evaluate(v=>window.zombineer.go(v),v);
 await p.waitForTimeout(2200);await p.screenshot({path:file+i+'.png'});console.log(v,await p.evaluate(()=>document.querySelector('output').textContent));}
await b.close()})();
