// Who does what. The player's list decides which work gets people. Skill
// decides who goes. Plain data in, plain data out, so it can be tested alone.
//
// A job is {id, skill, site, want, most}, in the player's order. want is how
// many people it asks for. most is how many it can use when people are spare.
// A person is {id, skills, job, site, far}. far says how far off each job is, in
// points of skill: a point and a half at most across Camp, so the nearer of two
// people who would do about as well goes, and two for the trip to Iron Ridge.
const STAY=3,TRIP=2;
export const fit=(p,job)=>p.skills[job.skill]??1;

// Nobody with a job is called away by another one. Only people with nothing
// to do, or who are only lending a hand, are handed out: one to each job that
// has nobody, then to jobs short of what they ask for, then wherever another
// pair of hands is useful. Always from the top of the list down.
export function share(jobs,held,left){
 const count=new Map(jobs.map(j=>[j.id,held.get(j.id)??0]));
 for(const goal of [j=>Math.min(1,j.want),j=>j.want,j=>j.most])for(const j of jobs){
  const more=Math.max(0,Math.min(left,goal(j)-count.get(j.id)));
  count.set(j.id,count.get(j.id)+more);left-=more;
 }
 return count;
}
// Near ties go to whoever is already there, then to whoever is close by, so
// nobody keeps changing their mind. The top of the list wins an even match.
export const away=(p,job)=>p.far?.[job.id]??(p.site!==job.site?TRIP:0);
const worth=(p,job,rank)=>fit(p,job)*(1-.01*rank)+(p.job===job.id?STAY:0)-away(p,job);

// The best people for these places taken together, so a mechanic isn't used up
// on digging while something lower down needs fixing. Hungarian method.
function pair(slots,people){
 const n=slots.length,m=people.length,u=Array(n+1).fill(0),v=Array(m+1).fill(0),on=Array(m+1).fill(0),way=Array(m+1).fill(0);
 for(let i=1;i<=n;i++){
  on[0]=i;let j0=0;const low=Array(m+1).fill(Infinity),used=Array(m+1).fill(false);
  do{
   used[j0]=true;const i0=on[j0];let gap=Infinity,next=0;
   for(let j=1;j<=m;j++)if(!used[j]){
    const c=-worth(people[j-1],slots[i0-1].job,slots[i0-1].rank)-u[i0]-v[j];
    if(c<low[j]){low[j]=c;way[j]=j0}
    if(low[j]<gap){gap=low[j];next=j}
   }
   for(let j=0;j<=m;j++)if(used[j]){u[on[j]]+=gap;v[j]-=gap}else low[j]-=gap;
   j0=next;
  }while(on[j0]);
  do{const j1=way[j0];on[j0]=on[j1];j0=j1}while(j0);
 }
 return people.map((_,j)=>on[j+1]?slots[on[j+1]-1].job.id:null);
}
// Returns a Map of person to job, or null for somebody with nothing to do.
export function assign(jobs,people){
 const result=new Map(people.map(p=>[p.id,null])),held=new Map();
 for(const job of jobs){
  // When a job needs fewer people, the best at it stay. Somebody still on
  // the way turns back before anyone already there has to leave.
  const use=p=>fit(p,job)-away(p,job);
  const stay=people.filter(p=>p.job===job.id).sort((a,b)=>use(b)-use(a)).slice(0,job.want);
  for(const p of stay)result.set(p.id,job.id);
  held.set(job.id,stay.length);
 }
 const free=people.filter(p=>!result.get(p.id)),count=share(jobs,held,free.length);
 const slots=jobs.flatMap((job,rank)=>Array.from({length:count.get(job.id)-held.get(job.id)},()=>({job,rank})));
 pair(slots,free).forEach((job,i)=>result.set(free[i].id,job));
 return result;
}

// How full a store is decides how many people top it up: 0 low, 1 between,
// 2 nearly full, 3 full. Each line has some give, so a store sitting right on
// one doesn't send people back and forth. A full one is left alone until it
// has fallen to the high line.
const GIVE=3;
export function band(level,was,{low,high}){
 if(was===3&&level>high)return 3;
 if(was===0&&level<=low+GIVE)return 0;
 if(was===2&&level>=high-GIVE&&level<100)return 2;
 return level>=100?3:level>=high?2:level<=low?0:1;
}
