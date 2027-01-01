// Who does what. The player's list decides which work gets people. Skill
// decides who goes. Plain data in, plain data out, so it can be tested alone.
//
// A job is {id, skill, site, want, most, firm}, in the player's order. want is
// how many people it asks for. firm means the player set that number by hand,
// so it is met before any other job gets a second person. most is how many it
// can use when people are spare. A person is {id, skills, job, site}.
const STAY=3,TRIP=2;
export const fit=(p,job)=>p.skills[job.skill]??1;

// How many people each job gets. Everything on the list gets one person
// before anything gets two. Then come the numbers the player set, then what
// each job asks for, and whoever is left helps where another pair of hands is
// useful. Always from the top down.
export function share(jobs,people){
 const count=new Map(jobs.map(j=>[j.id,0]));
 let left=people.length;
 for(const goal of [j=>Math.min(1,j.want),j=>j.firm?j.want:0,j=>j.want,j=>j.most])for(const j of jobs){
  const more=Math.max(0,Math.min(left,goal(j)-count.get(j.id)));
  count.set(j.id,count.get(j.id)+more);left-=more;
 }
 return count;
}
// Near ties go to whoever is already there, then to whoever is close by, so
// nobody keeps changing their mind. The top of the list wins an even match.
const worth=(p,job,rank)=>fit(p,job)*(1-.01*rank)+(p.job===job.id?STAY:0)-(p.site!==job.site?TRIP:0);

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
 const count=share(jobs,people),slots=jobs.flatMap((job,rank)=>Array.from({length:count.get(job.id)},()=>({job,rank})));
 return new Map(pair(slots,people).map((job,i)=>[people[i].id,job]));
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
