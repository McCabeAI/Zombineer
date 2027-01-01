// A stand-in for IndexedDB that copies values the way the browser does.
export function memory(disk=new Map()){
 return {disk,writes:[],async read(keys){return keys.map(k=>structuredClone(disk.get(k)))},
  async write(batch){this.writes.push(batch.map(b=>b[0]));for(const [k,v] of batch)v===undefined?disk.delete(k):disk.set(k,structuredClone(v))}};
}
