// How a crew picks its tools and transport. Each way of doing a job says what
// it needs and how long the whole job takes, hauling included. The crew uses
// the quickest one it has everything for. Nobody assigns tools by hand.
export function quickest(ways,owned){
 return ways.filter(w=>w.needs.every(n=>owned.has(n))).sort((a,b)=>a.minutes-b.minutes)[0]??null;
}
