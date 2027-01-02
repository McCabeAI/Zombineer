// Builds each model the first time a view asks for it, a little in every
// frame, so that no frame waits for a whole street. Until the right one is
// ready, the same model in another level of detail stands in for it.
//
// make(name,level,variant) returns the finished model. `all` lists every
// [name,variant] on the map: their simplest versions are built ahead of time,
// so that there is always something to stand in.
const QUICK=3,clock=()=>performance.now();
// Simpler stand-ins first: they cost the least to draw.
const order=[[1,2],[2,0],[1,0]];
export function modelStore(make,{all=[],now=clock}={}){
 const built=new Map(),wanted=new Map(),id=(name,l,v)=>name+':'+l+':'+v;
 let left=Infinity,next=0,owed=false;
 function get(name,l,v){
  const key=id(name,l,v);let found=built.get(key);
  if(!found){
   const from=now();found={...make(name,l,v),key};built.set(key,found);wanted.delete(key);
   left-=now()-from;
  }
  return found;
 }
 const has=(name,v)=>[2,1,0].some(l=>built.has(id(name,l,v)));
 return {get,built,has,
  // For a view being laid out. May hand back a stand-in.
  pick(name,l,v){
   const key=id(name,l,v),ready=built.get(key);
   if(ready||left>0)return ready??get(name,l,v);
   for(const o of order[l]){
    const other=built.get(id(name,o,v));if(!other)continue;
    wanted.set(key,[name,l,v]);return other;
   }
   if(l===2)return get(name,l,v);
   wanted.set(key,[name,l,v]);return get(name,2,v);
  },
  // Start laying out a view. What an older view still wanted no longer counts.
  // The first view ever is built in full, since there is nothing to show yet.
  begin(first=false){wanted.clear();owed=false;left=first?Infinity:QUICK},
  // Spend a few milliseconds building. True when the view should be laid out
  // again, because everything it was waiting for is there.
  tend(ms=QUICK){
   const until=now()+ms;
   while(wanted.size&&now()<until){const [job]=wanted.values();get(...job);owed=true}
   if(wanted.size)return false;
   while(next<all.length&&now()<until){const [name,v]=all[next++];get(name,2,v)}
   const done=owed;owed=false;return done;
  },
  get busy(){return wanted.size>0||next<all.length}};
}
