import {createKit} from './kit.js';
import {dozerAt} from './machinery.js';
import {BLADE} from './blade.js';

// The bulldozer with a blade that moves. Build it once at each end of the
// travel, then slide every point between the two.
export function bladeModel(){
 const built=new Map();
 return (lod,variant,raise)=>{
  const key=lod+':'+variant;
  let m=built.get(key);
  if(!m){
   const [low,high]=[BLADE.low,BLADE.high].map(h=>{const k=createKit();dozerAt(k,lod,variant,h);return k.finish()});
   m={geo:low.clone(),low,high,raise:null};
   m.geo.boundingSphere.radius+=1;built.set(key,m);
  }
  if(m.raise===raise)return m.geo;
  m.raise=raise;
  const t=(raise-BLADE.low)/(BLADE.high-BLADE.low);
  for(const name of ['position','normal']){
   const a=m.low.attributes[name].array,b=m.high.attributes[name].array,to=m.geo.attributes[name];
   for(let i=0;i<a.length;i++)to.array[i]=a[i]+(b[i]-a[i])*t;
   to.needsUpdate=true;
  }
  return m.geo;
 };
}
