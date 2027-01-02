// The first few minutes of a new game, by touch, with a still at each step.
//   node checks/first-minutes.mjs <checkout> <out dir>
import {play} from './phone.mjs';
const [dir,out]=process.argv.slice(2),t0=Date.now(),g=await play({dir,query:'?gpu',scale:1});let n=0;
const snap=async k=>{await g.shot(`${out}/${String(n++).padStart(2,'0')}-${k}.png`);console.log(((Date.now()-t0)/1000).toFixed(0),k,(await g.text()).filter?.(t=>/message|info|trip|rest|note|state/.test(t)).slice(0,6).join(' ; '))};
const press=async s=>{try{await g.press(s)}catch(e){console.log('CANNOT PRESS',e.message)}};
await g.sleep(1500);await snap('opening');
await g.tap(200,430);await g.sleep(700);await snap('tap-middle');
await g.drag([[300,500],[120,420]],400);await g.sleep(900);await snap('panned');
await press('#terrain');await g.sleep(1500);await press('#earth-lower');await snap('editor');
await g.drag([[110,360],[200,380],[280,370]],700);await g.sleep(3000);await snap('drawn');
if(await g.ev(()=>document.querySelector('#earth-run').disabled)){await press('#earth-clear');await g.drag([[120,260],[250,250]],600);await g.sleep(3000);await snap('drawn-again')}
await press('#earth-run');await g.sleep(1200);await snap('started');
await press('#leave-drive');await g.sleep(700);await press('#work-open');await g.sleep(600);await snap('work');
for(let i=0;i<3;i++){await g.ev(()=>{document.querySelectorAll('[data-t]').forEach(e=>e.removeAttribute('data-t'));document.querySelector('#work-rows li [aria-label^="Add"]')?.setAttribute('data-t','x')});await press('[data-t=x]');await g.sleep(300)}
await snap('work-added');await press('#work-close');await g.sleep(9000);await snap('digging');for(let i=0;i<4;i++){await g.sleep(9000);await snap('digging-'+i)}console.log('job',await g.ev(()=>{const j=Z_board.crew?.job;return Z_board.town.state.people.map(p=>p.id+':'+p.job+'@'+p.site).join(' ')}));
await g.frames();await g.pinch(200,430,260,60);await g.sleep(900);await snap('zoomed-out');await g.pinch(200,430,260,60);await g.sleep(900);await snap('zoomed-out-2');await g.pinch(200,430,260,40);await g.sleep(1200);await snap('zoomed-out-3');console.log('zoom frames',JSON.stringify(await g.frames()));
for(const b of await g.ev(()=>[...document.querySelectorAll('[data-place]')].map((e,i)=>{e.dataset.p=i;return [i,e.textContent.trim(),!!e.offsetWidth]}))){if(!b[2])continue;await press(`[data-p="${b[0]}"]`);await g.sleep(3500);await snap('place-'+b[1].replace(/\W+/g,''))}
console.log('places frames',JSON.stringify(await g.frames()),'errors',g.errors);const a=await g.audit();console.log('faults',a.faults,a.trouble);await g.close();
