// A dig away from Iron Ridge, drawn and watched by touch at iPhone size, with a
// reload part way.   node checks/dig-anywhere.mjs <checkout> <out dir> x,z tool "ax,az;bx,bz" [seconds]
import {play} from './phone.mjs';
const [dir,out,at,tool='lower',line='-3,-1;3,1',secs='40']=process.argv.slice(2),[x,z]=at.split(',').map(Number);
const g=await play({dir,query:'?gpu&stats'}),W='window.zombineer';let n=0;
const snap=async k=>{await g.shot(`${out}/${String(n++).padStart(2,'0')}-${k}.png`)};
const state=()=>g.ev(()=>{const Z=window.zombineer,c=Z.crew,j=c.job;return {job:j&&{done:j.done,moved:Math.round(j.moved),pct:Math.round(100*(j.progress??j.moved/c.plan.kg)),note:j.note},present:c.present,sent:c.sent,queue:Z.sites.queue.length,list:Z.sites.list.length,saving:c.saving,message:document.querySelector('#earth-message')?.textContent,info:document.querySelector('#earth-info')?.textContent}});
const P=(u,v)=>g.ev(([u,v])=>{const Z=window.zombineer,{w,h}=Z.view;let b,d=1e9;for(let i=4;i<w;i+=6)for(let j=4;j<h;j+=6){const q=Z.worldAt(i,j),e=Math.hypot(q.x-u,q.z-v);if(e<d){d=e;b=[i,j]}}return b},[x+u,z+v]);
await g.ev(([x,z])=>window.zombineer.look({x,z,zoom:26}),[x,z]);await g.sleep(1500);await snap('look');
await g.press('#terrain');await g.sleep(1500);await g.press('#earth-'+tool);
const pts=[];for(const p of line.split(';'))pts.push(await P(...p.split(',').map(Number)));
await g.drag(pts,700);await g.sleep(2500);await snap('plan');console.log('plan',JSON.stringify(await state()));
await g.page.waitForFunction(()=>!document.querySelector('#earth-run').disabled,null,{timeout:20000});
await g.press('#earth-run');await g.sleep(600);await snap('started');console.log('started',JSON.stringify(await state()));
await g.press('#leave-drive');await g.sleep(700);await g.press('#work-open');await g.sleep(500);await snap('work');
const add=async()=>{const t=await g.ev(()=>{document.querySelectorAll('[data-t]').forEach(e=>e.removeAttribute('data-t'));const b=document.querySelector('#work-rows li [aria-label^="Add"]');b?.setAttribute('data-t','x');return b?.getAttribute('aria-label')});if(t)await g.press('[data-t=x]').catch(e=>console.log(e.message));return t};
console.log(await add());await g.sleep(500);console.log(await add());await g.sleep(300);await snap('work2');await g.press('#work-close');
await g.blind(700);const t0=Date.now();let k=0,loaded=false;
while(Date.now()-t0<secs*1000){
 await g.sleep(2500);const s=await state();console.log(((Date.now()-t0)/1000).toFixed(0),JSON.stringify(s.job),s.present,s.sent);if(k++%3==0)await snap('dig');
 if(!loaded&&s.job?.moved>150){loaded=true;const was=await g.ev(([x,z])=>window.zombineer.change(x,z),[x,z]);await g.sleep(400);await g.open();await g.ev(([x,z])=>window.zombineer.look({x,z,zoom:26}),[x,z]);await g.sleep(2500);console.log('reloaded',JSON.stringify(await state()),'middle was',was,'now',await g.ev(([x,z])=>window.zombineer.change(x,z),[x,z]));await snap('reloaded');await g.blind(700)}
 if(s.job?.done)break;
}
await snap('end');console.log(JSON.stringify(await state()),JSON.stringify(await g.frames()),g.errors);await g.close();
