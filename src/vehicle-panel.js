import {mph} from './units.js';
import {fleet} from './fleet.js';
import {RISE} from './camera.js';
import {actors} from './driver.js';
import {adjust,assignConditions,categories,counts,runningLimit,settings,share,states} from './vehicle-mix.js';
import {vehicleNames,vehicleSpeeds} from './vehicle-speeds.js';

const key='zombineer.vehicle-mix.v1';
const legend=[
 ['Destroyed','×','#ff8567'],
 ['Fixable','+','#ffce57'],
 ['Already functioning','✓','#66e1ad']
];
const el=id=>document.getElementById(id);

// List each design once, even when the group also has overturned examples.
function showSpeeds(group){
 const note=el('class-note'),heading=document.createElement('strong');
 heading.textContent='Top speeds by model (mph)';
 note.replaceChildren(heading);
 const models=[...new Set(group.map(p=>p.body))].sort((a,b)=>vehicleSpeeds[b]-vehicleSpeeds[a]);
 for(const body of models){
  const entry=document.createElement('span'),value=document.createElement('b');
  value.textContent=mph(vehicleSpeeds[body]);
  entry.append(vehicleNames[body].replaceAll(' ','\u00a0')+'\u00a0',value);
  note.append(entry);
  if(body!==models.at(-1))note.append(' · ');
 }
}

// The optional condition key uses the same projection for both renderers.
// Only redraw on a camera or settings change, never on each animation frame.
function drawMarkers(enabled,{cam,w,h,travel}){
 const layer=el('condition-marks'),s=cam.zoom;
 layer.hidden=!enabled||travel||s<5;
 if(layer.hidden)return;
 const ratio=Math.min(2,devicePixelRatio);
 if(layer.width!==Math.round(w*ratio)||layer.height!==Math.round(h*ratio)){
  layer.width=Math.round(w*ratio);layer.height=Math.round(h*ratio);
 }
 const g=layer.getContext('2d');
 g.setTransform(ratio,0,0,ratio,0,0);
 g.clearRect(0,0,w,h);
 const r=Math.min(9,s*.77);
 g.font='900 '+Math.round(r*1.6)+'px system-ui';
 g.textAlign='center';g.textBaseline='middle';g.lineWidth=1.6;
 for(const group of Object.values(fleet.groups))for(const p of group){
  if(actors.dig?.hidden.has(p))continue;
  const x=w/2+s*(p.x-cam.x),y=h/2+s*RISE*(p.z-cam.z);
  if(x<0||y<0||x>w||y>h)continue;
  const [,glyph,color]=legend[states.indexOf(p.condition)];
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);
  g.fillStyle=color;g.fill();g.strokeStyle='#102324';g.stroke();
  if(r>=7){
   g.fillStyle='#102324';g.fillText(glyph,x,y-.5);
  }
 }
}

export function vehiclePanel(redraw){
 const panel=el('conditions'),picker=el('vehicle-class'),show=el('show-marks');
 const limits=Object.fromEntries(Object.entries(fleet.groups).map(([id,group])=>[id,runningLimit(group)]));
 let draft,current;
 try{current=settings(JSON.parse(localStorage.getItem(key)),limits)}
 catch{current=settings(null,limits);el('mix-storage').hidden=false}
 assignConditions(fleet.groups,current.mix);
 for(const [id,group] of Object.entries(categories))picker.add(new Option(group.name,id));
 const bars=panel.querySelectorAll('.mix-bar i');
 const rows=legend.map(([name,symbol],i)=>{
  const row=document.createElement('div');
  row.className='mix-row';
  row.innerHTML='<label for="mix-'+i+'"><span class="symbol" aria-hidden="true">'+symbol+'</span>'+
   name+'<span class="qty"></span><strong></strong></label>'+
   '<input type="range" id="mix-'+i+'" min="0" max="100" step="any" aria-label="'+name+'">';
  el('condition-sliders').append(row);
  const slider=row.querySelector('input');
  if(i===2){
   slider.setAttribute('aria-describedby','running-limit');
   row.insertAdjacentHTML('beforeend','<div id="running-limit"></div>');
  }
  // A drag can briefly hit 100%. Moving back should restore the other
  // end of the mix instead of leaving it stuck at zero.
  let start;
  slider.onpointerdown=()=>{start=draft.mix[picker.value]};
  slider.onpointerup=slider.onpointercancel=slider.onblur=()=>{start=null};
  // The green rail spans just the possible range. Each stop is one
  // vehicle, even when the group only contains a handful of machines.
  function change(value){
   const id=picker.value,n=fleet.groups[id].length;
   const next=i===2?share(Math.min(limits[id].count,Math.round(value*n/100)),n):Math.round(value);
   draft.mix[id]=adjust(start??draft.mix[id],i,next);
   render();
  }
  slider.oninput=()=>change(slider.valueAsNumber);
  slider.onkeydown=e=>{
   const step={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];
   if(!step)return;
   e.preventDefault();
   const delta=i===2?100/fleet.groups[picker.value].length:1;
   change(Math.max(0,Math.min(+slider.max,slider.valueAsNumber+step*delta)));
  };
  return {slider,count:row.querySelector('.qty'),percent:row.querySelector('strong')};
 });
 function render(){
  const id=picker.value,n=fleet.groups[id].length,values=draft.mix[id];
  const amounts=counts(n,values);
  const limit=limits[id];
  el('running-limit').textContent='Max '+limit.percent+'% · '+limit.count+' of '+n+' could run';
  el('eligible').textContent=n+' vehicles';
  show.checked=draft.markers;
  rows.forEach(({slider,count,percent},i)=>{
   const width=values[i]+'%';
   bars[i].style.width=width;
   const max=i===2?limit.percent:100;
   slider.max=max;slider.disabled=!max;
   slider.value=values[i];slider.style.setProperty('--at',share(values[i],max)+'%');
   slider.setAttribute('aria-valuetext',width+', '+amounts[i]+' of '+n);
   count.textContent=amounts[i];percent.textContent=width;
  });
 }
 function selectGroup(){
  showSpeeds(fleet.groups[picker.value]);
  render();
 }
 el('vehicles').onclick=()=>{
  draft=settings(current,limits);selectGroup();panel.showModal();panel.scrollTop=0;
 };
 picker.onchange=selectGroup;
 show.onchange=()=>{draft.markers=show.checked};
 el('close-mix').onclick=()=>panel.close();
 el('reset-mix').onclick=()=>{draft=settings(null,limits);render()};
 el('apply-mix').onclick=()=>{
  current=draft;
  assignConditions(fleet.groups,current.mix);
  try{localStorage.setItem(key,JSON.stringify(current))}
  catch{el('mix-storage').hidden=false}
  panel.close();redraw();
 };
 return dims=>drawMarkers(current.markers,dims);
}
