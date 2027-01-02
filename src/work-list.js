// The list of work, on screen. Drag a job by its grip to change what comes
// first, add or take people with + and -, and tap a job for the rest.
// src/town.js holds the list and decides who moves.
const icons={
 fix:'<path d="M24 5a8 8 0 0 0-10 10L4 25l4 4 10-10A8 8 0 0 0 28 9l-5 4-4-4Z" fill="#b8ccd0"/>',
 wood:'<path d="m7 28 13-17" stroke="#8b4c28" stroke-width="4.5"/><path d="M15 6q7-5 12 1l-5 9q-1-6-9-6Z" fill="#dbe7df"/>',
 water:'<path d="M16 3q10 12 10 17a10 9 0 0 1-20 0Q6 15 16 3Z" fill="#62c6d4"/>',
 garden:'<path d="M16 29V14" stroke="#4d7a34" stroke-width="4"/><path d="M16 17Q4 18 4 6q12 0 12 11Zm0 0Q28 18 28 6q-12 0-12 11Z" fill="#a5cf57"/>',
 fetch:'<path d="M3 21V13h9l3-6h7l4 7 4 1v6Z" fill="#e9b93c"/><path d="M17 9h4l3 5h-7Z" fill="#b8ccd0"/><circle cx="9" cy="22" r="4" fill="#2c3436"/><circle cx="24" cy="22" r="4" fill="#2c3436"/>',
 ground:'<path d="M2 27 12 13l5 6 5-8 8 16Z" fill="#d4944c"/>'};
const grip='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
const people=n=>n+(n===1?' person':' people');
export const spell=m=>m<1?'under a minute':m<60?'about '+Math.round(m)+' min':'about '+(m/60).toFixed(1)+' h';
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const button=(cls,text,label,act)=>{const b=make('button',cls,text);b.type='button';b.setAttribute('aria-label',label);b.onclick=act;return b};
const put=(e,s)=>{if(e.textContent!==s)e.textContent=s};

// `about(id)` adds what only the job itself knows: {name, line, detail}.
export function workList({town,about,visit}){
 const panel=document.getElementById('work'),open=document.getElementById('work-open'),list=document.getElementById('work-rows'),rest=document.getElementById('work-rest');
 const note=document.getElementById('work-note'),free=document.getElementById('work-free'),undo=document.getElementById('work-undo');
 const rows=new Map();let chosen=null,drag=null,last=null,told='',timer=0;
 open.disabled=false;
 open.onclick=()=>{panel.hidden=false;document.body.classList.add('working');told='';draw();panel.querySelector('#work-close').focus({preventScroll:true})};
 const close=()=>{panel.hidden=true;document.body.classList.remove('working');open.focus({preventScroll:true})};
 document.getElementById('work-close').onclick=close;
 panel.onkeydown=e=>{if(e.key==='Escape')close();e.stopPropagation()};
 // Test only, so the pickup can be seen at work without waiting for repairs.
 const mend=document.getElementById('work-mend');
 mend.onclick=()=>{town.mend();told='';draw()};
 undo.onclick=()=>{const back=last?.back;if(!back)return;last=null;after(town.undo(back),false)};

 const title=id=>about(id).name??town.view().list.find(r=>r.id===id)?.name;
 // Say who moved, where from and where to, and mark it on both rows.
 function after(result,canUndo=true){
  if(!result)return;
  const {moves,dropped}=result;last=canUndo&&(moves.length||dropped.length)?result:null;
  clearTimeout(timer);timer=setTimeout(()=>{last=null;told='';draw()},9000);
  result.text=[...moves.map(m=>m.name+': '+(m.from?names.get(m.from):'free')+' → '+(m.to?names.get(m.to):'free')),
   ...dropped.map(({id,back})=>names.get(id)+(back?' waits until someone is free':' is off the list'))].join('. ');
  if(!canUndo)last={...result,back:null};
  told='';draw();
 }
 const names=new Map();
 function row(id){
  const el=make('li','job'),top=make('div','job-top'),hold=make('button','job-grip'),pic=make('i','job-icon'),body=make('button','job-body'),name=make('strong'),line=make('span'),crew=make('div','job-crew'),bar=make('div','job-bar'),fill=make('i'),more=make('div','job-more');
  hold.type=body.type='button';hold.innerHTML=grip;pic.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true">'+icons[id]+'</svg>';
  body.append(name,line);bar.append(fill);
  const less=button('step','−','',()=>after(town.fewer(id))),count=make('b'),add=button('step','+','',()=>after(town.more(id)));
  const steps=make('div','job-steps');steps.append(less,count,add);
  top.append(hold,pic,body,steps);el.append(top,bar,crew,more);
  body.onclick=()=>{chosen=chosen===id?null:id;told='';draw()};
  hold.onpointerdown=e=>grab(e,id,el);
  hold.onkeydown=e=>{const by={ArrowUp:-1,ArrowDown:1}[e.key];if(!by)return;e.preventDefault();const at=town.view().list.findIndex(r=>r.id===id)+by;if(at<0||at>=list.children.length)return;after(town.drag(id,at));hold.focus()};
  const r={id,el,hold,name,line,crew,bar,fill,more,less,count,add,body,built:''};rows.set(id,r);return r;
 }
 // Follow the finger, and open a gap where the job would land.
 function grab(e,id,el){
  if(e.button)return;e.preventDefault();
  const all=[...list.children],from=all.indexOf(el),boxes=all.map(n=>n.getBoundingClientRect()),y=e.clientY,tall=boxes[from].height+7,scroll=list.parentNode.scrollTop;
  drag={id,to:from};el.classList.add('held');e.target.closest('button').setPointerCapture(e.pointerId);
  const hold=e.target.closest('button');
  hold.onpointermove=m=>{
   const frame=list.parentNode,view=frame.getBoundingClientRect();
   if(m.clientY<view.top+40)frame.scrollTop-=8;if(m.clientY>view.bottom-40)frame.scrollTop+=8;
   const by=m.clientY-y+frame.scrollTop-scroll,mid=boxes[from].top+boxes[from].height/2+by;
   drag.to=boxes.filter((b,i)=>i!==from&&b.top+b.height/2<mid).length;
   el.style.transform='translateY('+by+'px)';
   all.forEach((n,i)=>{if(i!==from)n.style.transform=i>from&&i<=drag.to?'translateY('+-tall+'px)':i<from&&i>=drag.to?'translateY('+tall+'px)':''});
  };
  const end=ok=>()=>{
   hold.onpointermove=hold.onpointerup=hold.onpointercancel=null;const {to}=drag;drag=null;
   el.classList.remove('held');for(const n of all)n.style.transform='';
   if(ok&&to!==from)after(town.drag(id,to));else{told='';draw()}
  };
  hold.onpointerup=end(true);hold.onpointercancel=end(false);
 }
 const pick=(label,value,values,act)=>{
  const s=make('select');s.setAttribute('aria-label',label);
  for(const v of values){const o=make('option','',v+'%');o.value=v;s.append(o)}
  s.value=value;s.onchange=()=>act(+s.value);return s;
 };
 const range=(a,b)=>Array.from({length:Math.floor((b-a)/5)+1},(_,i)=>a+i*5);
 // How many people come at each level, for work that keeps a store topped up.
 function levels(r,box){
  const {id}=r,{low,high,people:n}=r.levels,set=(k,v)=>after(town.set(id,k,v));
  const step=(i,first,words)=>{
   const line=make('div','level'+(r.band===i?' now':'')),label=make('span');label.append(...first,words);
   const steps=make('div','job-steps'),less=button('step','−','Fewer people '+words,()=>set(i,n[i]-1)),add=button('step','+','More people '+words,()=>set(i,n[i]+1));
   less.disabled=n[i]<2;add.disabled=n[i]>=r.room;steps.append(less,make('b','',n[i]),add);line.append(label,steps);box.append(line);
  };
  step(0,[pick('Low level',low,range(5,high-10),v=>set('low',v))],' full or less');
  step(1,[],'In between');
  step(2,[pick('High level',high,range(low+10,95),v=>set('high',v))],' full or more');
 }
 function draw(){
  if(panel.hidden||drag)return;
  const v=town.view(),extra=new Map([...v.list,...v.resting,...v.off].map(r=>[r.id,about(r.id,r)]));
  for(const r of [...v.list,...v.resting,...v.off])names.set(r.id,extra.get(r.id).name??r.name);
  const sign=JSON.stringify([v,[...extra],chosen,last?.text]);
  if(sign===told)return;told=sign;
  const moves=last?.moves??[];
  v.list.forEach((r,i)=>{
   const e=rows.get(r.id)??row(r.id),x=extra.get(r.id),coming=r.people.filter(p=>p.coming).length;
   if(list.children[i]!==e.el)list.insertBefore(e.el,list.children[i]??null);
   const title=names.get(r.id);put(e.name,title);
   e.hold.setAttribute('aria-label','Move '+title+'. Number '+(i+1)+' on the list');
   e.line.hidden=!(x.line||r.level!==null);put(e.line,x.line??Math.round(r.level)+'% full');
   put(e.count,String(r.people.length));e.less.setAttribute('aria-label','Take one person off '+title);e.add.setAttribute('aria-label','Add one person to '+title);
   e.add.disabled=!r.canAdd;e.less.disabled=!r.people.length;
   const done=r.level??(x.done??r.done)*100;e.bar.hidden=!Number.isFinite(done);e.fill.style.width=Math.min(100,done)+'%';e.bar.dataset.low=String(r.level!==null&&r.band===0);
   e.el.classList.toggle('waiting',!r.people.length);
   // Who is here, who just came and who just left.
   e.crew.replaceChildren(...r.people.map(p=>make('span','who'+(moves.some(m=>m.id===p.id&&m.to===r.id)?' came':p.coming?' coming':''),(moves.some(m=>m.id===p.id&&m.to===r.id)?'+ ':'')+p.name)),
    ...moves.filter(m=>m.from===r.id).map(m=>make('span','who went','− '+m.name)),
    ...!r.people.length?[make('span','none','Waiting for someone to be free')]:coming?[make('span','none',coming===r.people.length?'on the way':coming+' on the way')]:[]);
   const show=chosen===r.id;e.el.classList.toggle('open',show);e.body.setAttribute('aria-expanded',String(show));
   const built=show?JSON.stringify([r.levels,r.band,r.people,x.detail]):'';
   // Leave the boxes alone while somebody is choosing from one.
   if(built!==e.built&&!(show&&e.built&&e.more.contains(document.activeElement)&&document.activeElement.tagName==='SELECT')){
    e.built=built;e.more.replaceChildren();
    if(show){
     if(r.levels)levels(r,e.more);
     for(const s of x.detail??[])e.more.append(make('p','',s));
     if(r.people.length)e.more.append(make('p','',r.people.map(p=>p.name+', '+p.role.toLowerCase()).join(' · ')));
     e.more.append(button('see','See it','See '+title,()=>{visit(r.id);close()}));
    }
   }
  });
  while(list.children.length>v.list.length)list.lastChild.remove();
  const quiet=[...v.resting.map(r=>({...r,back:false})),...v.off.map(r=>({...r,why:r.waits?'Waits until someone is free':'Off the list',back:true}))];
  rest.hidden=!quiet.length;
  rest.replaceChildren(...quiet.map(r=>{
   const el=make('div','quiet'),text=make('span');text.append(make('strong','',names.get(r.id)),' '+r.why);el.append(text);
   if(r.back)el.append(button('step','+','Put '+names.get(r.id)+' back on the list',()=>after(town.restore(r.id))));
   return el;
  }));
  mend.hidden=!!town.state.jobs.fix.done;
  put(free,v.free.length?'Free: '+v.free.map(p=>p.name).join(', '):'Everyone has work');
  put(note,last?.text??'');note.parentNode.hidden=!last?.text;undo.hidden=!last?.back;
 }
 return {draw,get shown(){return !panel.hidden}};
}
