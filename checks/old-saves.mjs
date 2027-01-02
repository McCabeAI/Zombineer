// Plays an older build on a phone-sized screen, then opens the new one over its
// saves, twice.   node checks/old-saves.mjs <new checkout> <old checkout> <out dir> [seconds]
import {play,bundle} from './phone.mjs';
import {readFileSync} from 'node:fs';
const [dir,old,out,secs='25']=process.argv.slice(2),now=await bundle(dir);
const g=await play({dir,html:now});await g.page.close();
g.use(readFileSync(old+'/index.html','utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,''));
const page=g.page=await g.context.newPage();page.on('pageerror',e=>console.log('old page error',e.message.slice(0,200)));
// Start clean: the first look was with the new one.
await page.goto(g.url);await page.evaluate(async()=>{localStorage.clear();for(const d of await indexedDB.databases())await new Promise(r=>{const q=indexedDB.deleteDatabase(d.name);q.onsuccess=q.onerror=q.onblocked=r})});
await page.reload();await page.waitForFunction(()=>!document.querySelector('#status'),null,{timeout:60000});g.cdp=await g.context.newCDPSession(page);await g.sleep(2500);
await g.press('#terrain');await g.sleep(3500);await page.screenshot({path:out+'-old-editor.png'});
const disabled=()=>page.evaluate(()=>document.querySelector('#earth-run').disabled);
// Iron Ridge fills the middle of the screen in the older builds.
if(await page.$('#earth-lower'))await g.press('#earth-lower');
for(const [x,y] of [[120,330],[120,420],[200,470],[230,300],[90,250]]){await g.drag([[x,y],[x+45,y+25],[x+90,y+20]],500);await g.sleep(1500);if(!await disabled())break}
console.log('old can start',!await disabled(),(await page.evaluate(()=>document.querySelector('#earth-info')?.textContent)));
if(!await disabled())await g.press('#earth-run');await g.sleep(800);
if(await page.$('#work-open')){await g.press('#leave-drive').catch(()=>{});await g.sleep(800);await g.press('#work-open').catch(e=>console.log(e.message));await g.sleep(500);for(let i=0;i<2;i++){await page.evaluate(()=>{const b=document.querySelector('#work-rows li [aria-label^="Add"]');b?.click()});await g.sleep(300)}await g.press('#work-close').catch(()=>{})}
await g.sleep(secs*1000);await page.screenshot({path:out+'-old-end.png'});
const keys=()=>g.page.evaluate(async()=>{const l=[];for(const d of await indexedDB.databases()){const db=await new Promise(r=>{const q=indexedDB.open(d.name);q.onsuccess=()=>r(q.result)});for(const s of db.objectStoreNames)l.push(d.name+' v'+d.version+'/'+s+': '+(await new Promise(r=>{const q=db.transaction(s).objectStore(s).getAllKeys();q.onsuccess=()=>r(q.result)})).join(' '));db.close()}return l.join(' | ')});
await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));dispatchEvent(new Event('pagehide'))});await g.sleep(800);
console.log('old saves',(await keys()).slice(0,900));
g.use(now);const look=()=>g.ev(()=>{const r=Z.worksite.ridge,{cut,fill}=r.soil.layers;return {dug:+cut.reduce((a,b)=>a+b,0).toFixed(1),piled:+fill.reduce((a,b)=>a+b,0).toFixed(1),heap:Math.round(r.heap.kg),job:r.job&&{done:r.job.done,moved:Math.round(r.job.moved??0),note:r.job.note},present:r.present,people:Z_board.town.state.people.map(p=>p.id+':'+p.job+'@'+p.site).join(' ')}});
await g.open();console.log('new',JSON.stringify(await look()));await g.sleep(2500);await g.ev(()=>Z_go({x:Z['dig-site'].x,z:Z['dig-site'].z,zoom:18}));await g.sleep(1500);await g.shot(out+'-new.png');
const a=await g.audit();console.log('new later',JSON.stringify(await look()),'faults',a.faults.length,a.faults.slice(0,2),'dirt',a.total,'trouble',a.trouble);
await g.sleep(5000);await g.open();console.log('again',JSON.stringify(await look()));console.log('errors',g.errors);await g.close();
