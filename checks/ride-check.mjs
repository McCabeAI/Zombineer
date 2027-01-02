// People called to Iron Ridge ride the pickup in and get out. Logs where
// everyone is four times a second and keeps a contact sheet of stills.
//   node checks/ride-check.mjs <checkout> [out dir] [seconds]
import {play} from './phone.mjs';
const [dir=process.cwd(),out='/tmp/ride',secs=70]=process.argv.slice(2);
const g=await play({dir,query:'?gpu'});
const mark=async(re,n=0)=>{const ok=await g.ev(([s,n])=>{document.querySelectorAll('[data-t]').forEach(e=>e.removeAttribute('data-t'));const b=[...document.querySelectorAll('#work-rows li')].flatMap(l=>[...l.querySelectorAll('button')].filter(b=>new RegExp(s).test((l.textContent+'|'+b.getAttribute('aria-label'))))).filter(b=>/more|Add|add/.test(b.getAttribute('aria-label')))[n];b?.setAttribute('data-t','x');return b?.getAttribute('aria-label')},[re,n]);return ok};
const c=await g.ev(()=>({x:Z['dig-site'].x,z:Z['dig-site'].z})),P=(x,z)=>g.at(c.x+x,c.z+z);
await g.ev(([x,z])=>Z_go({x,z:z+1,zoom:18}),[c.x,c.z]);await g.sleep(1500);await g.blind(1500);await g.press('#terrain');await g.sleep(2500);
if(process.env.RIDERS){await g.page.selectOption('#earth-kit','shovels').catch(e=>console.log(e.message.slice(0,200)));await g.sleep(300)}
await g.drag([await P(-5,3),await P(-2,5.5),await P(2,5.5)]);
await g.page.waitForFunction(()=>!document.querySelector('#earth-run').disabled,null,{timeout:30000});
await g.press('#earth-run');await g.sleep(300);await g.press('#leave-drive');await g.sleep(800);
await g.press('#work-open');await g.sleep(500);
console.log('rows',await g.ev(()=>[...document.querySelectorAll('#work-rows li')].map(l=>l.textContent)));
if(await g.ev(()=>{const e=document.querySelector('#work-mend');e?.scrollIntoView({block:'center'});return !!e&&!e.hidden})){await g.press('#work-mend');await g.sleep(400)}
for(let i=0;i<(+process.env.RIDERS||3);i++){const l=await mark('Raise|Dig|ground|Ground');console.log('add',l);if(!l)break;await g.ev(()=>document.querySelector('[data-t]').scrollIntoView({block:'center'}));await g.press('[data-t=x]').catch(e=>console.log(e.message));await g.sleep(300)}
await g.shot(out+'/work.png');
await g.press('#work-close');
await g.ev(([x,z])=>Z_go({x:x+6,z:z+10,zoom:9}),[c.x,c.z]);await g.sleep(1500);await g.blind(450);
const t0=Date.now();let i=0,last='';
while(Date.now()-t0<secs*1000){
 const s=await g.ev(()=>{const r=Z.worksite.ridge,y=r.pickup??{};return {t:0,truck:[r.yard?.phase,r.pickup?.phase],sim:+(r.job?.time??0),present:r.present,who:r.pickup?.save?.people.map(p=>p.phase).join(),seats:r.pickup?.save?.truck?.riders.length,people:r.site?.people?.length,msg:document.querySelector('#work-message,#message')?.textContent}});
 const k=JSON.stringify(s);if(k!==last)console.log(((Date.now()-t0)/1000).toFixed(1),k);last=k;
 if(i%2==0)await g.page.screenshot({path:`${out}/f${String(i/2).padStart(3,'0')}.png`});i++;await g.sleep(150);
}
console.log(i,JSON.stringify(await g.audit()),await g.frames(),g.errors);await g.close();
