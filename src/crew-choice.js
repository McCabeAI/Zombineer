// How people decide. Each way of doing a job says what it needs and how long
// the whole job takes, hauling included. The crew uses the quickest one it has
// everything for. Nobody assigns tools by hand.
export function quickest(ways,owned){
 return ways.filter(w=>w.needs.every(n=>owned.has(n))).sort((a,b)=>a.minutes-b.minutes)[0]??null;
}
// The same for one person's next move. Options cost seconds and the cheapest
// wins. An option that can't be done costs Infinity, or is null.
export const best=options=>options.filter(o=>o&&o.cost<Infinity).sort((a,b)=>a.cost-b.cost)[0]??null;
// Running somewhere tires people, so each second of it counts double. That is
// why they ride when a ride is going their way, yet walk a short hop.
export const onFoot=seconds=>seconds*2;
// How many should leave with a load, when the rest could go on working.
// Counts the seconds until `left` more loads' worth of work is ready, trying
// every number of riders. there is one way in seconds, load what is aboard,
// room what the vehicle takes, each the seconds one person spends on a piece.
// alone and helped are the seconds to take a piece off. Handling heavy things
// alone is hard on people, which counts for a little too.
export function riders({crew,seats,left,there,load,room,each,alone,helped,strain=4}){
 if(!left)return Math.min(crew,seats);
 return best(Array.from({length:Math.min(crew,seats)},(_,i)=>{
  const n=i+1,out=2*there+5+load*(n>1?helped:alone),ahead=Math.min(left,room,(crew-n)*out/each);
  return {n,cost:out+(left-ahead)*each/crew+ahead*5/crew+(n>1?0:load*strain)};
 }))?.n??1;
}
