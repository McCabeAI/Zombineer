import {detail} from './urban-art.js';
// The origin lies between the supports or wheels. The local front faces +Z.
const PI = Math.PI, H = PI/2, sides = [-1,1]
const ink = '#182c38', iron = '#3a5259', zinc = '#9eb5b1', chrome = '#d3dfcb'
const brass = '#dd8928', gold = '#ffbf34', amber = '#ff8e16', ivory = '#fff1ba'
const tan = '#bd6e32', rust = '#a84d28'
const {sin, cos} = Math
function line(k, pts, r, color, n=6) {
  for (let i=1; i<pts.length; i++) k.rod(pts[i-1],pts[i],r,color,n)
  for (let i=1; i<pts.length-1; i++) k.ball(...pts[i],r,r,r,color,n)
}

// The waist, windscreen and roof are lofts of the same rounded section.
// Keeping the front and rear extents independent gives the van a short bonnet.
function shell(k, sections) {
  let prev
  for (const [y,w,back,front,r,c] of sections) {
    const ring=[]
    for (let corner=0;corner<4;corner++) {
      const x=corner<2?w-r:r-w,z=corner===0||corner===3?front-r:back+r
      for (let j=0;j<=4;j++) {
        const a=H*(corner+j/4)
        ring.push([x+r*sin(a),y,z+r*cos(a)])
      }
    }
    for (let i=0;i<ring.length;i++) {
      const j=(i+1)%ring.length
      if(prev) k.quad(prev[i],prev[j],ring[j],ring[i],c)
      else k.tri([0,y,(back+front)/2],ring[j],ring[i],c)
      if(sections.at(-1)[0]===y) k.tri([0,y,(back+front)/2],ring[i],ring[j],c)
    }
    prev=ring
  }
}

// Two uneven concentric patches expose primer and rust through the remaining paint.
function chip(k,x,y,z,a,b,v) {
  for(const m of [1,.78]){
    const p=i=>{
      const q=i*PI/6
      const f=m*(1+.17*cos(5*q+v)+.12*sin(3*q+v))
      return [x+a*sin(q)*f,y+(1-m)*.008,z+b*cos(q)*f]
    }
    for(let i=0;i<12;i++) k.tri([x,y+(1-m)*.008,z],p(i),p(i+1),m===1?'#daa269':rust)
  }
}
function wheel(k,s,z,c) {
  const x=.795*s
  k.cyl(x,.34,z,.278,.16,'#2e3030',16,0,0,H)
  k.ring(x,.34,z,.252,.088,'#23252b',20,7,0,H)
  k.cyl(.875*s,.34,z,.201,.042,iron,16,0,0,H)
  k.ring(.898*s,.34,z,.169,.021,chrome,16,5,0,H)
  k.ball(.887*s,.34,z,.04,.145,.145,zinc,12)
  k.cyl(.923*s,.34,z,.054,.008,brass,6,0,0,H)
  // Raised half-fender with a recessed black tyre well and a pinched outer lip.
  const p=(i,r,u)=>[r*cos(PI*i/12),.34+r*sin(PI*i/12),u]
  k.group(0,0,z,0,s*H,0,()=>{
    for(let i=0;i<12;i++){
      k.quad(p(i,.237,.814),p(i,.439,.814),p(i+1,.439,.814),p(i+1,.237,.814),ink)
      k.quad(p(i,.374,.89),p(i,.444,.87),p(i+1,.444,.87),p(i+1,.374,.89),c)
      k.quad(p(i,.444,.87),p(i,.466,.786),p(i+1,.466,.786),p(i+1,.444,.87),c)
    }
  })
}

export function car(k,lod=0,variant=0) {
  k=detail(k,lod)
  const v=variant%3,van=v===2
  const paint=['#d65a3d','#558b9d','#dba13c'][v], fender=['#ab3c2f','#356579','#a46828'][v]
  const roof=['#f7d5a2','#c1d1bc','#f0ce93'][v], glass='#284655', sky='#477483'
  const rear=van?-1.75:-1.3, front=van?1.15:.99, crown=van?1.758:1.483
  const tail=van?-1.67:-.946, brow=van ? .78:.506
  shell(k,[
    [.269,.704,-1.78,1.78,.246,ink],[.346,.789,-1.886,1.9,.24,iron],
    [.526,.812,-1.912,1.929,.253,fender],[.815,.812,-1.904,1.93,.262,paint],
    [.902,.798,-1.88,1.902,.25,paint],[.969,.734,-1.813,1.837,.223,paint],
    [1,.665,-1.743,1.762,.18,paint]
  ])
  shell(k,[
    [.92,.753,rear-.04,front+.045,.156,fender],
    [.978,.746,rear,front,.155,chrome],
    [1.005,.738,rear,front,.167,ink],
    [crown,.638,tail,brow,.158,sky]
  ])
  shell(k,[
    [crown-.018,.672,tail-.038,brow+.052,.18,iron],
    [crown+.026,.683,tail-.043,brow+.053,.181,roof],
    [crown+.094,.624,tail+.017,brow+.004,.182,roof],
    [crown+.124,.51,tail+.118,brow-.09,.14,roof]
  ])
  // Fitted glass follows the lean of the windscreen. A narrow bright strip
  // across the top contrasts with the dark band behind the wipers.
  const ws=(x,t)=>[x,1.005+(crown-1.005)*t,front+(brow-front)*t+.005]
  for(const [a,b,c] of [[.01,.24,glass],[.78,.95,'#67909b']]) {
    k.quad(ws(-.483,a),ws(.483,a),ws(.483,b),ws(-.483,b),c)
  }
  for(const x of [-.275,.19]) k.rod(ws(x-.097,.075),ws(x+.159,.182),.016,ink)
  line(k,[ws(-.463,.875),ws(-.32,.616),ws(-.338,.548),ws(-.234,.388)],.008,zinc,5)
  k.rod(ws(-.32,.616),ws(-.181,.621),.008,zinc,5)
  k.rod(ws(0,0),ws(0,.96),.024,iron)
  for(const s of sides) {
    for(const z of [-1.225,1.243]) wheel(k,s,z,fender)
    k.rod([s*.812,.818,-1.602],[s*.812,.818,1.613],.025,chrome)
    k.rod([s*.813,.372,-.738],[s*.813,.372,.748],.039,rust)
    k.rod([s*.738,.975,.008],[s*.64,crown,.008],.046,paint)
    k.rod([s*.812,.391,.008],[s*.812,.911,.008],.011,fender)
    for (const [a,b] of [[rear+.045,tail+.035],[front-.046,brow-.04]]) {
      k.rod([s*.704,.966,a],[s*.605,crown,b],.061,paint,9)
      k.rod([s*.57,.98,a],[s*.493,crown,b],.031,iron,8)
    }
    for (const z of van?[.205]:[-.625,.204]) {
      k.rod([s*.816,.737,z-.079],[s*.816,.737,z+.079],.023,chrome)
    }
    if(van) {
      const d=(x,y,z)=>[s*x,y,z]
      const pts=[d(.743,1.003,-1.587),d(.743,1.003,-.042),d(.645,crown,-.042),d(.645,crown,-1.587)]
      k.quad(...(s>0?pts.reverse():pts),paint)
    }
    k.rod([s*.711,1.048,front-.24],[s*.861,1.114,front-.175],.025,iron)
    k.ball(s*.864,1.128,front-.18,.065,.061,.081,chrome,8)
    // Round sealed beams in painted bezels, with one dim lens.
    k.cyl(s*.568,.774,1.899,.18,.124,fender,16,H)
    k.ring(s*.568,.774,1.967,.133,.025,chrome,14,6)
    k.ball(s*.568,.774,1.968,.116,.116,.055,s===(v===1?-1:1)?'#d4ad77':ivory,12)
    k.cyl(s*.592,.727,-1.905,.108,.075,iron,12,H)
    k.cyl(s*.592,.727,-1.95,.086,.035,'#c73222',12,H)
    k.box(0,.453,1.944*s,1.615,.138,.149,zinc,.057)
    for(const x of [-.524,.524])k.box(x,.459,1.987*s,.109,.237,.108,iron,.048)
  }
  k.box(0,.707,1.934,.784,.326,.096,chrome,.046)
  k.box(0,.71,1.961,.713,.261,.073,ink,.036)
  for(let j=-3;j<=3;j++)k.cyl(j*.095,.704,1.996,.021,.219,zinc,7,0,0,.035*j)
  k.ball(0,.889,1.913,.09,.051,.048,brass)
  k.box(0,.693,-1.921,.428,.148,.048,'#e4bd77',.022)
  k.rod([0,1.006,front+.02],[0,1.005,1.706],.019,chrome)
  chip(k,v===1?-.279:.25,1.002,1.468,.158,.19,v)
  chip(k,v===1?-.413:.43,1.002,1.577,.042,.047,v+1)
  chip(k,v===1?.28:-.236,crown+.126,tail+.354,.153,.108,v+.6)
  chip(k,.155,crown+.126,brow-.213,.06,.041,1.7)
}

export function lamp(k,lod=0,variant=0) {
  k=detail(k,lod)
  const cap=['#267578','#46616e','#a95734'][variant%3]
  k.cyl(0,.046,0,.203,.092,iron,12)
  k.cyl(0,.18,0,.164,.2,cap,12,0,0,0,.095)
  k.cyl(0,.316,0,.112,.076,brass,12)
  k.cyl(0,1.522,0,.076,2.39,iron,10,0,0,0,.052)
  for(const y of [.445,2.472,2.568]) k.cyl(0,y,0,y<1 ? .083 : .073,.047,brass,10)
  k.cyl(0,2.687,0,.083,.152,cap,12,0,0,0,.186)
  k.cyl(0,2.762,0,.209,.062,ink,12)
  k.cyl(0,2.798,0,.191,.052,brass,12)
  k.cyl(0,2.992,0,.154,.376,'#ffe087',12,0,0,0,.215)
  k.ball(0,2.987,0,.191,.222,.191,'#fff5b6',12)
  for (let i=0;i<4;i++) {
    const a=H*(i+.5)
    k.rod([.178*sin(a),2.787,.178*cos(a)],[.239*sin(a),3.183,.239*cos(a)],.02,iron)
    k.cyl(.157*sin(a),.106,.157*cos(a),.022,.035,zinc,6)
  }
  k.cyl(0,3.185,0,.269,.057,iron,12)
  k.ball(0,3.232,0,.316,.069,.316,cap,16)
  k.ring(0,3.216,0,.299,.021,brass,16,5,H)
  k.cyl(0,3.311,0,.266,.146,cap,12,0,0,0,.063)
  k.cyl(0,3.399,0,.072,.064,iron,10)
  k.ball(0,3.446,0,.054,.054,.054,gold,10)
}

export function bench(k,lod=0) {
  k=detail(k,lod)
  for(const s of sides){
    const x=.671*s
    for(const z of [-.209,.204]) {
      const base=[x,.042,z]
      k.cyl(...base,.067,.084,iron,10)
      k.rod(base,[x,.4,z*.64],.041,iron,8)
    }
    k.rod([x,.382,-.252],[x,.382,.272],.047,iron,8)
    line(k,[[x,.388,-.189],[x,.62,-.277],[x,.947,-.35]],.042,iron)
    line(k,[[x,.408,.208],[x,.571,.237],[x,.654,.161],[x,.669,-.118],[x,.637,-.26]],.032,iron)
    k.ball(x,.946,-.352,.049,.048,.049,brass)
  }
  for(let i=0;i<4;i++)k.box(0,.45,-.176+i*.132,1.7,.077,.118,i%2?tan:'#db9051',.025)
  for (let i=0;i<3;i++) {
    const y=.578+i*.154,z=-.191-i*.041
    k.box(0,y,z,1.7,.139,.069,i===1?tan:'#db9051',.023,-.24)
    for(const s of sides)k.cyl(s*.671,y,z+.041,.022,.021,brass,6,H)
  }
}

// A split delivery crate and a dropped traffic cone by a vacated frontage.
export function litter(k,lod=0){
  k.group(-.38,0,0,0,-.24,0,()=>{
    k.box(0,.085,0,.86,.17,.74,iron);
    for(const s of sides){
      k.box(.396*s,.391,0,.08,.545,.72,tan);
      for(const t of sides)k.box(.334*s,.383,.306*t,.078,.722,.08,'#83542f');
      for(const y of [.231,.424,.617]){
        if(y>.4&&s>0)continue;
        k.box(0,y,.36*s,.836,.154,.078,y>.42?tan:'#d29455');
      }
    }
    if(!lod){
      for(const s of sides)k.cyl(s*.125,.252,.113,.11,.179,s>0?capColor:zinc,7);
      k.box(-.21,.373,.39,.5,.111,.063,'#bf8243',0,0,0,-.197);
    }
  });
  k.group(.43,.231,.11,0,.28,0,()=>{
    k.box(0,0,0,.077,.462,.462,ink,.026);
    k.cyl(.244,0,0,.169,.416,'#ed6429',8,0,0,-H,.041);
    k.cyl(.305,0,0,.112,.093,ivory,8,0,0,-H,.083);
  });
}
const capColor='#c9412e';
