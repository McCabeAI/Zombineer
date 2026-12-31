import {fleet} from './fleet.js';
import {RISE} from './camera.js';
import {adjust,assignConditions,categories,counts,settings,states} from './vehicle-mix.js';

const key='zombineer.vehicle-mix.v1';
const legend=[
 ['Destroyed','×','#ff8567'],
 ['Fixable','+','#ffce57'],
 ['Already functioning','✓','#66e1ad']
];
const el=id=>document.getElementById(id);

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
 let draft,current;
 try{current=settings(JSON.parse(localStorage.getItem(key)))}
 catch{current=settings();el('mix-storage').hidden=false}
 assignConditions(fleet.groups,current.mix);
 for(const [id,group] of Object.entries(categories))picker.add(new Option(group.name,id));
 const bars=panel.querySelectorAll('.mix-bar i');
 const rows=legend.map(([name,symbol],i)=>{
  const row=document.createElement('div');
  row.className='mix-row';
  row.innerHTML='<label for="mix-'+i+'"><span class="symbol" aria-hidden="true">'+symbol+'</span>'+
   name+'<span class="qty"></span><strong></strong></label>'+
   '<input type="range" id="mix-'+i+'" min="0" max="100" step="1" aria-label="'+name+'">';
  el('condition-sliders').append(row);
  const slider=row.querySelector('input');
  // A drag can briefly hit 100%. Moving back should restore the other
  // end of the mix instead of leaving it stuck at zero.
  let start;
  slider.onpointerdown=()=>{start=draft.mix[picker.value]};
  slider.onpointerup=slider.onpointercancel=slider.onblur=()=>{start=null};
  slider.oninput=()=>{
   const id=picker.value;
   draft.mix[id]=adjust(start??draft.mix[id],i,slider.valueAsNumber);
   render();
  };
  return {slider,count:row.querySelector('.qty'),percent:row.querySelector('strong')};
 });
 function render(){
  const id=picker.value,n=fleet.groups[id].length,values=draft.mix[id];
  const amounts=counts(n,values);
  el('class-note').textContent=categories[id].includes;
  el('eligible').textContent=n+' vehicles';
  show.checked=draft.markers;
  rows.forEach(({slider,count,percent},i)=>{
   const width=values[i]+'%';
   bars[i].style.width=width;
   slider.value=values[i];slider.style.setProperty('--at',width);
   slider.setAttribute('aria-valuetext',width+', '+amounts[i]+' of '+n);
   count.textContent=amounts[i];percent.textContent=width;
  });
 }
 el('vehicles').onclick=()=>{
  draft=settings(current);render();panel.showModal();panel.scrollTop=0;
 };
 picker.onchange=render;
 show.onchange=()=>{draft.markers=show.checked};
 el('close-mix').onclick=()=>panel.close();
 el('reset-mix').onclick=()=>{draft=settings();render()};
 el('apply-mix').onclick=()=>{
  current=draft;
  assignConditions(fleet.groups,current.mix);
  try{localStorage.setItem(key,JSON.stringify(current))}
  catch{el('mix-storage').hidden=false}
  panel.close();redraw();
 };
 return dims=>drawMarkers(current.markers,dims);
}
