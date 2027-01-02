import {coach,crush,metal as M,sides,tint} from './coachwork.js';
const {PI}=Math,H=PI/2;
const paints=['#f2ad2b','#b9533a','#7d966b','#a8683f'];

// Hood, lamps, fenders and cab of a town truck, in the pickup's own size.
// Bigger trucks stretch it to fit. hinge tilts the hood when it is left open.
export function front(k,g,{c,open=false,broken=false,worn=false,side=1,hinge=-1.15,roof=c,boards=true}){
 const {near,mid}=g,lo=tint(c,-.28),front=1.56,nc=near?.03:0;
 function nose(){
  const high=z=>1.44-.055*(z-.9);
  // Long hood, widening into the cowl.
  const list=[[.84,.76,.56,1.45,.2,.03],[1.3,.67,.56,high(1.3),.2,.05],[1.95,.52,.56,high(1.95),.19,.05],[2.1,.49,.56,1.33,.18,.05]];
  g.along(g.roll(open?list.map(([z,u,a,b,q])=>[z,u,a,b-.14,q,0]):list,.12),c,[0,1]);
  if(open)engine();
  else if(near){
   k.rod([0,1.5,.98],[0,1.392,2.1],.016,lo,5);
   k.ball(0,1.4,2.1,.035,.06,.07,M.chrome,7);
  }
  for(const s of sides){
   if(mid)k.rod([s*.715,1.13,1.02],[s*.55,1.08,1.8],.022,M.chrome,near?6:4);
   if(near)for(let i=0;i<4;i++)k.beam([s*(.705-i*.026),1.2,1.06+i*.12],[s*(.705-i*.026),1.31-i*.008,1.06+i*.12],.03,.045,lo);
   g.fender(s,.79,.52,front,.51,.235,.15,-.1,PI,c);
   // The lamp sits in the front of its own pod.
   k.group(s*.76,0,0,0,0,0,()=>g.along(g.roll([[1.66,.13,.84,1.12,.13],[1.86,.19,.76,1.17,.18],[2.1,.2,.74,1.15,.19]],.09),c,[0,1]));
   g.lamp(s*.76,.955,2.2,.135,{out:broken&&s===side});
   if(near)k.ball(s*.93,.72,2.14,.045,.045,.04,M.amber,6);
  }
  g.grille(.66,1.22,2.225,.33,{bars:6});
  g.bumper(.52,2.44,.99,.17,.11,.2);
  if(near)for(const s of sides)k.beam([s*.45,.5,2.1],[s*.45,.5,2.4],.09,.09,M.dark);
 }
 // A block between the fenders, with the hood propped over it.
 function engine(){
  k.box(0,1.27,1.5,.9,.05,1.0,M.well);
  k.box(0,1.33,1.5,.34,.2,.66,M.iron,nc);
  k.cyl(0,1.44,1.42,.15,.1,lo,near?12:7);
  k.cyl(.3,1.35,1.86,.09,.16,M.brass,near?9:6);
  k.box(-.32,1.33,1.16,.2,.14,.26,M.well,nc);
  if(near){
   k.cyl(0,1.5,1.42,.05,.04,M.chrome,7);
   for(let i=0;i<4;i++){k.rod([.18,1.38,1.24+i*.16],[.33,1.3,1.24+i*.16],.022,M.hub,5);k.rod([-.17,1.4,1.24+i*.16],[-.26,1.34,1.2+i*.06],.012,M.red,4)}
   k.cyl(0,1.32,1.9,.17,.03,M.steel,10,H);
  }
  k.group(0,1.42,.92,hinge,0,worn?.07:0,()=>{
   g.along([[0,.7,-.03,.03,.03,.05],[.5,.62,-.03,.03,.03,.08],[1.1,.5,-.03,.02,.03,.07]],c);
   if(mid)k.box(0,-.035,.55,.84,.02,.86,lo);
   if(near)for(const s of sides)k.beam([s*.4,-.05,.1],[s*.3,-.05,1],.05,.04,M.steel);
  });
  if(mid)k.rod([.5,1.3,1.5],[.46,1.95,1.2],.016,M.chrome,4);
 }
 function cab(){
  g.upward([[.5,.78,-.07,1,.12],[.62,.84,-.07,1.02,.15],[1.3,.85,-.07,1,.16],[1.45,.82,-.06,.95,.17,.03],[1.5,.79,-.05,.9,.17],[2.0,.71,0,.6,.17]],c,[1,0]);
  g.upward([[2.0,.745,-.04,.66,.19,.05],[2.06,.745,-.04,.66,.2,.05],...(mid?[[2.13,.69,0,.59,.2,.04],[2.185,.57,.1,.47,.2,.03]]:[]),[2.215,.3,.2,.36,.1]],roof);
  const glass={glass:broken?'#2b464f':M.glass,r:.1};
  g.pane([[-.62,1.53,.895],[.62,1.53,.895],[.54,1.97,.635],[-.54,1.97,.635]],{...glass,broken});
  g.pane([[.46,1.56,-.04],[-.46,1.56,-.04],[-.42,1.93,-.005],[.42,1.93,-.005]],glass);
  if(mid)k.beam([0,1.52,.925],[0,1.99,.64],.05,.03,c);
  if(near)for(const x of [-.5,.14])k.rod([x,1.545,.915],[x+.3,1.64,.86],.012,M.well,4);
  for(const s of sides){
   const q=[[.792,1.53,.74],[.792,1.53,.1],[.722,1.95,.13],[.722,1.95,.48]].map(([x,y,z])=>[s*x,y,z]);
   g.pane(s>0?q:[q[1],q[0],q[3],q[2]],{...glass,broken:broken&&s===side});
   if(near){
    for(const [a,b] of [[[.85,.68,.05],[.852,1.4,.05]],[[.85,.68,.05],[.85,.68,.8]],[[.85,.68,.8],[.852,1.4,.84]]])g.seam([s*a[0],a[1],a[2]],[s*b[0],b[1],b[2]]);
    for(const y of [.86,1.26])k.cyl(s*.855,y,.86,.026,.1,M.brass,6);
    g.bolt(s*.52,2.125,.5,.03,lo);g.bolt(s*.6,2.1,.02,.03,lo);
   }
   g.handle(s,.872,1.3,.17);
   g.mirror(s,[s*.81,1.5,.86],[s*.965,1.64,.86]);
  }
 }
 for(const s of sides){
  g.well(s,.58,.55,front,.5);
  if(!boards)continue;
  k.box(s*.86,.45,.04,.3,.09,1.95,M.iron,nc);
  if(near)for(let i=-3;i<=3;i++)k.box(s*.88,.5,.04+i*.24,.2,.02,.06,M.steel);
 }
 nose();cab();
}

// The yellow pickup. Bed floor, bed room and footprint are fixed, because
// crews and logs ride in it. Everything else follows the town's trucks.
// hit: 1 nose, 2 tail, 3 hood left open.
export function pickup(k,l,v,hit=0){
 const g=coach(k,l),{near,mid}=g,c=paints[v],hi=tint(c,.25),lo=tint(c,-.28),worn=v===3,broken=worn||!!hit;
 const r=.47,ahead=1.56,rear=-1.5,side=v%2?1:-1,open=hit===3||worn&&!hit;
 const nc=near?.03:0;
 function wheels(){
  for(const s of sides){
   g.wheel(s,.83,rear,r,.33,{hub:lo,flat:hit===2&&s===side});
   g.wheel(s,.83,ahead,r,.33,{hub:lo,flat:(hit===1||open)&&s===side,bent:hit===1&&s===side?.22:0});
  }
  if(mid)for(const z of [ahead,rear])k.cyl(0,r,z,.07,1.4,M.dark,6,0,0,H);
 }
 function bed(){
  const back=-2.36,cabin=-.11,deep=cabin-back,mz=(back+cabin)/2;
  k.box(0,1.0,mz,1.64,.46,deep,lo);
  // Plank floor, always at the same height.
  if(near)for(let i=-3;i<=3;i++)k.box(i*.228,1.245,mz,.22,.04,deep-.04,i%2?M.wood:'#96592f');
  else k.box(0,1.245,mz,1.6,.04,deep-.04,M.wood);
  for(const s of sides){
   k.group(s*.845,0,0,0,0,0,()=>g.along([[back,.045,.72,1.5,.04],[cabin,.045,.72,1.5,.04]],c));
   k.box(s*.795,1.37,mz,.02,.22,deep-.06,M.woodDark);
   if(mid)k.rod([s*.85,1.51,back+.02],[s*.85,1.51,cabin-.02],.055,hi,near?8:5);
   if(near){
    for(const z of [back+.06,-1.24,cabin-.06]){k.box(s*.85,1.52,z,.15,.06,.13,lo,.02);g.bolt(s*.85,1.56,z,.028)}
    k.box(s*.892,1.34,mz,.012,.1,deep-.5,hi);
    g.seam([s*.895,1.18,back+.2],[s*.895,1.18,cabin-.15]);
   }
   g.fender(s,.81,.52,rear,.51,.215,.15,-.02,PI*1.02,c);
   k.box(s*.9,.95,back-.02,.15,.3,.07,c,nc);
   if(mid)k.cyl(s*.91,1.0,back-.07,.075,.05,M.red,near?12:7,H);
   if(near)k.ring(s*.91,1.0,back-.09,.078,.016,M.chrome,12,4);
  }
  k.box(0,1.36,cabin+.01,1.66,.3,.07,c,nc);
  // Tailgate on two chains.
  k.group(0,0,back,0,0,0,()=>{
   k.box(0,1.12,-.02,1.6,.78,.08,c,nc);
   k.box(0,1.37,.035,1.56,.22,.02,M.woodDark);
   if(mid){k.box(0,1.12,-.07,1.2,.36,.03,hi,near?.014:0);k.rod([-.8,1.51,-.02],[.8,1.51,-.02],.055,hi,near?8:5)}
   if(near){
    k.box(0,1.12,-.09,1.02,.22,.02,c,.009);k.box(0,1.4,-.075,.2,.05,.04,M.chrome,.015);
    for(const s of sides){g.path([[s*.78,1.5,-.06],[s*.77,1.38,-.09],[s*.7,1.3,-.07]],.014,M.steel,4);k.cyl(s*.6,.76,-.05,.035,.2,M.steel,7,0,0,H)}
   }
  });
  g.bumper(.54,-2.44,.93,.14,.1,.12,M.steel,{back:true,guards:false});
  if(mid){k.box(0,.56,-2.498,.34,.14,.02,M.cream);k.cyl(.45,.42,-2.35,.045,.24,M.iron,near?8:5,H)}
  if(near)for(const s of sides)g.bolt(s*.7,.54,-2.475,.03,M.brass);
 }
 const body=()=>{
  k.box(0,.5,0,1.05,.2,4.5,M.dark);
  for(const s of sides)g.well(s,.64,.55,rear,.5);
  front(k,g,{c,open,broken,worn,side,hinge:hit===3&&v%2?-.85:-1.15});
  bed();
 };
 if(hit===1)k.warp(crush({from:.95,to:2.5,depth:.62,side,wide:1.035,drop:.16,tent:.3,top:1.4}),body,mid?.5:0);
 else if(hit===2)k.warp(crush({from:-1.0,to:-2.5,depth:.55,side,wide:1.035,drop:.12,tent:.12,top:1.4}),body,mid?.9:0);
 else body();
 wheels();
 if(worn&&!hit||v===3){g.blister(.3,2.19,.3,.16);g.blister(-.35,1.46,1.2,.14)}
}
