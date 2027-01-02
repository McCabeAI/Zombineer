// What stands in water, and what would float or sink on the real ground?
// node checks/standing-check.mjs <checkout>
import path from 'node:path';import {pathToFileURL} from 'node:url';
const dir=path.resolve(process.argv[2]??'.'),mod=f=>import(pathToFileURL(path.join(dir,'src',f+'.js')));
const {land,waterLevel,wet}=await mod('land'),{scenery}=await mod('scenery'),{fleet}=await mod('fleet'),{regionChunk}=await mod('wilds'),{TILE}=await mod('valley'),R=await mod('region');
const over=/span|dam|runner|cabin|landing|pier|boat|dock|bridge|wharf|water|lily|reed|buoy|wheel|jetty|gate|crane/i,by={};
const add=(k,p)=>{const b=by[k]??={n:0,at:[]};b.n++;if(b.at.length<3)b.at.push(Math.round(p.x)+','+Math.round(p.z))};
for(const p of [...scenery,...fleet.vehicles])if(wet(p.x,p.z)&&!over.test(p.type))add('in water: '+p.type+' ('+(p.site??'')+')',p);
// Wild growth in a belt along the river and round every lake.
let n=0;const seen=new Set(),look=(x,z)=>{const i=Math.floor(x/TILE),j=Math.floor(z/TILE),k=i+','+j;if(seen.has(k))return;seen.add(k);for(const p of regionChunk(i,j)){n++;if(wet(p.x,p.z)&&!over.test(p.type))add('wild in water: '+p.type,p)}};
for(let z=-68000;z<78000;z+=900)for(const s of [-1,1])look(R.channel(z)+s*R.bank(z),z);
for(const l of R.lakes)for(let a=0;a<6.28;a+=.15)look(l.x+l.w*Math.cos(a),l.z+l.h*Math.sin(a));
// Trunks on steep ground: the downhill side hangs in the air.
let steep=0,wild=0;for(let k=0;k<400;k++){const a=k*2.399,r=Math.sqrt(k/400)*55000;for(const p of regionChunk(Math.floor(r*Math.cos(a)/TILE),Math.floor(r*Math.sin(a)/TILE))){if(!/rock|granite|peak|ore/.test(p.type))continue;wild++;const q=1.5*(p.scale??1),h=[[q,0],[-q,0],[0,q],[0,-q]].map(([u,v])=>land(p.x+u,p.z+v));if(Math.max(...h)-Math.min(...h)>1.2)steep++}}
console.log('wild things near water',n,'· rocks whose base spans over 4 ft of height',steep,'of',wild);
for(const [k,b] of Object.entries(by).sort((a,b)=>b[1].n-a[1].n))console.log(b.n,k,b.at.join(' | '));
