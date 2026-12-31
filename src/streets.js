// Local coordinates, in metres. The highways and street renderer use the same
// through streets, down to their bends. Minor roads meet a named control point.
const {ceil,hypot}=Math;
export function curve(knots){
 const path=[knots[0]];
 for(let i=1;i<knots.length;i++){
  const a=knots[i-2]||knots[i-1], b=knots[i-1], c=knots[i], d=knots[i+1]||c;
  const n=ceil(hypot(c[0]-b[0],c[1]-b[1])/4);
  for(let j=1;j<n;j++){
   const t=j/n,u=1-t;
   path.push(b.map((v,k)=>v+(c[k]-v)*t*t*(3-2*t)
     +.5*t*u*(u*(c[k]-a[k])-t*(d[k]-v))));
  }
  path.push(c);
 }
 return path;
}
function survey(id){
 const city=id==='city', ford=id==='ford';
 const roads=[],routes={};
 function draw(kind,width,...knots){
   const path=curve(knots);
   roads.push({kind,r:width/2,path});
   return path;
 }
 const lane=(...pts)=>draw('lane',city?5.9:5,...pts);
 const avenue=(...pts)=>draw('avenue',city?7.3:6.1,...pts);
 function through(name,width,...pts){
   const path=draw('main',width,...pts);
   const zero=path.findIndex(([x,z])=>!x&&!z);
   routes[name[0]]=path.slice(0,zero+1).reverse();
   routes[name[1]]=path.slice(zero);
 }
 let green;
 if(id==='larch'){
   // The foothill road climbs in two bends. Shorter lanes double back
   // along the western slope, with the common below the old shop row.
   through('we',6.8,[-145,0],[-122,0],[-96,-8],[-77,-18],[-53,-16],[-24,-8],
     [0,0],[33,2],[57,-5],[84,-16],[109,-13],[127,0],[145,0]);
   through('ns',6.2,[0,-126],[0,-105],[-14,-80],[-12,-49],[-3,-24],
     [0,0],[-3,29],[-18,51],[-20,74],[-3,105],[0,125]);
   avenue([-77,-18],[-69,-38],[-43,-55],[-12,-49],[18,-36],[36,-18],[33,2]);
   lane([-96,-8],[-102,16],[-88,31],[-63,23],[-53,-16]);
   lane([-88,31],[-66,54],[-39,63],[-18,51]);
   lane([-63,23],[-36,34],[-3,29],[25,38],[58,31],[70,13],[57,-5]);
   lane([-43,-55],[-48,-78],[-32,-93],[-14,-80]);
   lane([18,-36],[43,-55],[68,-48],[84,-16]);
   green=[-23,13];
 }else if(id==='heath'){
   // A long sweep across the plain splits into two residential arcs.
   // The older north-south street carries the shops past the green.
   through('ns',7.2,[0,-126],[0,-103],[11,-73],[8,-45],[1,-22],[0,0],
     [5,25],[19,54],[16,80],[0,106],[0,125]);
   through('we',6.3,[-145,0],[-118,0],[-82,8],[-54,16],[-29,12],
     [0,0],[32,-1],[62,6],[95,6],[121,0],[145,0]);
   avenue([8,-45],[41,-47],[66,-31],[62,6],[59,37],[41,54],[19,54]);
   lane([41,-47],[61,-70],[94,-64],[107,-41],[95,6]);
   lane([95,6],[91,36],[68,63],[45,76],[16,80]);
   lane([-82,8],[-78,-24],[-54,-42],[-22,-39],[1,-22]);
   lane([-54,16],[-50,40],[-23,54],[5,25]);
   lane([-78,-24],[-96,-46],[-84,-68],[-45,-78],[-22,-39]);
   green=[27,-20];
 }else if(id==='bell'){
   // Two oblique lanes wrap the southern market, then narrow towards
   // the lower terrace of houses on the long western approach.
   through('we',7,[-145,0],[-122,0],[-103,13],[-81,24],[-54,19],[-28,5],
     [0,0],[28,-4],[56,-16],[85,-24],[108,-16],[126,0],[145,0]);
   through('ns',6.6,[0,-126],[0,-99],[-15,-68],[-9,-36],[0,0],
     [-6,30],[1,56],[8,84],[0,108],[0,125]);
   avenue([-81,24],[-87,-6],[-70,-34],[-39,-48],[-9,-36],
     [28,-49],[52,-42],[56,-16]);
   lane([-28,5],[-44,-17],[-39,-48],[-37,-74],[-15,-68]);
   lane([-54,19],[-42,44],[-6,30],[27,40],[52,24],[56,-16]);
   lane([-81,24],[-76,51],[-55,75],[-27,79],[1,56]);
   lane([27,40],[34,68],[60,72],[84,50],[75,22],[52,24]);
   lane([75,22],[108,-16]);
   green=[21,16];
 }else if(!city){
   // Millbank grew along a bend in the trading road. The common separates
   // the shopfronts from a crescent of porches. Lowford uses a different set of approach lanes.
   through('we',7.4,[-145,0],[-116,1],[-92,9],[-68,13],[-45,12],[-22,5],
     [0,0],[27,-4],[52,-6],[75,-2],[97,8],[124,3],[145,0]);
   through('ns',6.5,[0,-126],[-1,-97],[-9,-71],[-14,-46],[-6,-22],
     [0,0],[2,23],[-3,41],[-7,64],[0,91],[0,125]);
   avenue([-92,9],[-97,-14],[-83,-37],[-60,-49],[-37,-47],[-14,-46],
          [20,-52],[50,-43],[57,-26],[52,-6]);
   lane([-45,12],[-46,-9],[-54,-27],[-60,-49],[-50,-72],[-31,-83],[-9,-71]);
   lane([-83,-37],[-103,-55],[-126,-50]);
   lane([-54,-27],[-31,-22],[-6,-22]);
   lane([-68,13],[-74,38],[-56,55],[-26,56],[-3,41],[21,32],[41,17],[52,-6]);
   lane([41,17],[68,28],[86,22],[97,8]);
   lane([50,-43],[75,-56],[92,-43],[86,-22],[75,-2]);
   if(ford){
    lane([86,22],[108,41],[99,60],[76,62],[59,44],[68,28]);
    lane([-97,-14],[-120,-21],[-135,-13],[-145,0]);
    lane([-26,56],[-19,81],[0,91]);
   }else{
    lane([-74,38],[-101,45],[-115,35],[-116,1]);
    lane([21,32],[26,56],[47,73],[64,55],[68,28]);
    lane([20,-52],[29,-73],[21,-91],[-1,-97]);
    lane([-56,55],[-46,78],[-24,88]);
   }
   green=[19,13];
 }else{
   // The waterfront highway is straight. Older streets fan out from it.
   through('we',10.6,[-240,0],[-191,0],[-155,0],[-121,0],[-83,0],[-42,0],[0,0],
      [45,0],[84,0],[115,0],[150,0],[187,0],[240,0]);
   through('ns',9.3,[0,-203],[-2,-164],[-10,-123],[-7,-85],[-2,-44],
      [0,0],[5,41],[16,80],[12,109],[-1,146],[0,193]);
   avenue([-155,0],[-142,-31],[-112,-53],[-84,-52],[-44,-46],[-2,-44],
         [40,-41],[87,-37],[124,-52],[152,-42],[150,0]);
   avenue([-121,0],[-105,22],[-78,36],[-39,38],[5,41],[41,45],[76,45],[106,34],[115,0]);
   avenue([-83,0],[-84,-52],[-72,-87],[-41,-92],[-7,-85],[33,-82],[71,-86],[99,-72],[124,-52]);
   avenue([-44,-46],[-42,0],[-39,38],[-48,76],[-76,87],[-105,70],[-105,22]);
   avenue([33,-82],[40,-41],[45,0],[41,45],[53,79],[84,99],[113,92],[128,65],[106,34]);
   lane([71,-86],[87,-37],[84,0],[76,45],[53,79],[16,80],[-19,72],[-48,76]);
   lane([-41,-92],[-44,-46]);
   lane([-78,36],[-83,0]);
   lane([-72,-87],[-104,-103],[-131,-91],[-122,-72],[-112,-53],[-121,0]);
   lane([-104,-103],[-63,-120],[-35,-115],[-10,-123],[19,-133],[47,-119],[71,-86]);
   lane([-191,0],[-177,-31],[-155,-58],[-131,-91]);
   lane([-142,-31],[-155,-58],[-183,-80],[-207,-68]);
   lane([-191,0],[-188,29],[-170,49],[-138,43],[-105,22]);
   lane([-155,0],[-138,43],[-137,79],[-105,97],[-76,87],[-47,115],[-22,112],[12,109]);
   lane([-47,115],[-36,136],[-1,146],[42,140],[79,126],[84,99]);
   lane([12,109],[45,116],[53,79]);
   lane([128,65],[158,49],[180,24],[187,0],[175,-29],[152,-42],[142,-83],[108,-108],[71,-86]);
   lane([158,49],[178,63],[206,52],[211,34]);
   lane([150,0],[158,49]);
   lane([108,-108],[84,-140],[41,-151],[19,-133]);
   lane([175,-29],[199,-55],[197,-79]);
   lane([-35,-115],[-46,-146],[-74,-154]);
   green=[-20,20];
 }
 // Return lanes serve the existing lots. They occupy the same pavement
 // layer as the other streets without generating another row of buildings.
 const link=(...knots)=>roads.push({kind:'lane',r:city?2.95:2.5,path:curve(knots),connector:true});
 if(city){
   link([-207,-68],[-224,-53],[-220,-22],[-191,0]);
   link([211,34],[225,25],[240,0]);
   link([197,-79],[182,-110],[146,-129],[115,-144],[84,-140]);
   link([-74,-154],[-94,-165],[-91,-183],[-62,-192],[-24,-187],[-2,-164]);
 }else if(ford){
   link([-126,-50],[-140,-40],[-142,-24],[-135,-13]);
 }else if(id==='mill'){
   link([-126,-50],[-140,-43],[-149,-24],[-145,0]);
   link([-24,88],[-23,103],[-14,117],[0,125]);
 }
 if(ford){
   // Turn the bend south while preserving the regional connections.
   for(const r of roads)r.path=r.path.map(([x,z])=>[x,-z]);
   for(const k of ['w','e','n','s'])routes[k]=routes[k].map(([x,z])=>[x,-z]);
   [routes.n,routes.s]=[routes.s,routes.n];
   green[1]*=-1;
 }
 return {roads,routes,green};
}
export const streets=Object.fromEntries(['mill','ford','city','larch','heath','bell'].map(id=>[id,survey(id)]));
