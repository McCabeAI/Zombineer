// What went wrong, kept on this device so the next report can be traced. The
// game carries on by itself. This only remembers, and says it once.
const key='zombineer-trouble',beat='zombineer-running',most=12;
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
function write(k,v){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{/* private windows refuse */}}

export function createTrouble(now=()=>Date.now()){
 const was=read(key),list=Array.isArray(was)?was.filter(n=>n&&typeof n.what==='string').slice(-most):[];
 let news='',last=-Infinity;
 const trouble={list,note,alive,closed,began,get news(){return news},told(){news=''}};
 // The same fault on every frame is one note with a count.
 function note(what,err,where=''){
  const why=String(err?.message??err??'').slice(0,160),old=list.at(-1);
  if(old?.what===what&&old.why===why&&now()-old.last<60000){old.times++;old.last=now();if(old.times%50)return old}
  else{
   list.push({what,why,where,stack:String(err?.stack??'').slice(0,600),first:now(),last:now(),times:1});
   if(list.length>most)list.shift();
   news=what+(why?': '+why:'');console.warn('Trouble',list.at(-1));
  }
  write(key,list);return list.at(-1);
 }
 // A mark while the game is running and on screen. If it is still there next
 // time, the page stopped without being closed.
 function alive(where){if(now()-last<1500)return;last=now();write(beat,{at:last,where:where()})}
 function closed(){last=-Infinity;write(beat,null)}
 function began(){const b=read(beat);closed();if(b?.where)note('The game stopped last time',new Date(b.at).toISOString().slice(11,19)+' UTC',b.where)}
 return trouble;
}
export const trouble=createTrouble();
