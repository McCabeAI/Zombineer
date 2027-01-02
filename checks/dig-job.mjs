import {play} from './phone.mjs';
const g=await play({dir:process.argv[2]??process.cwd()});
await g.sleep(2500);
console.log('start',JSON.stringify(await g.audit()));
await g.blind(1500);await g.press('#terrain');await g.sleep(2500);
const ctr=await g.ev(()=>({x:Z['dig-site'].x,z:Z['dig-site'].z}));
const P=async(x,z)=>g.at(ctr.x+x,ctr.z+z);
await g.drag([await P(-5,3),await P(-2,5.5),await P(2,5.5)]);await g.sleep(3000);
await g.shot('/tmp/s/plan.png');
await g.page.waitForFunction(()=>!document.querySelector('#earth-run').disabled,null,{timeout:30000});console.log((await g.text()).filter(t=>/message|info/.test(t)));await g.press('#earth-run');await g.sleep(500);
await g.press('#leave-drive');await g.sleep(1500);await g.press('#work-open');await g.sleep(600);await g.shot('/tmp/s/work2.png');const add=await g.ev(()=>[...document.querySelectorAll('#work-rows li')].map(l=>l.textContent+'|'+[...l.querySelectorAll('button')].map(b=>b.getAttribute('aria-label')).join(';')));console.log(add);await g.ev(()=>{document.querySelector('#work-rows li [aria-label*="more"],#work-rows li [aria-label*="Add"]')?.setAttribute('data-t','add')});await g.press('[data-t=add]');await g.sleep(500);await g.shot('/tmp/s/work3.png');await g.press('#work-close');await g.press('#terrain');await g.sleep(1500);await g.press('#earth-speed');await g.press('#earth-speed');
for(let i=0;i<26;i++){await g.sleep(4000);const a=await g.audit();console.log(i,a.total,JSON.stringify(a.job),JSON.stringify(a.water),a.faults,a.trouble,(await g.text()).filter(t=>/message|info/.test(t)).join('|'));if(i%5==4)await g.shot('/tmp/s/job'+i+'.png');if(a.job?.done)break}
console.log(await g.frames(),g.errors);await g.close();
