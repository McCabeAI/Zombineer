import {aged,openDoor} from './decay.js';
// The mill outlet and the tank inlet share the one metre pipe height.
// Rotors are separate so the renderer can turn them about their local origins.
const PI = Math.PI, H = PI / 2, TAU = PI * 2;
const { sin, cos } = Math;
const oak = '#ac612d', light = '#df9951', grain = '#894523', shade = '#5d3021';
const iron = '#34464b', edge = '#192c36', steel = '#86a6ab', copper = '#ae5624';
const gold = '#ffb53b', brass = '#e5922b', glint = '#ffe28f';
const red = '#db3726', rust = '#8a3025', pipe = '#417d95';
const sea = '#67b8c2', deep = '#355d67', cream = '#ffe1a2';

function around(n, fn) {
  for (let i = 0; i < n; i++) fn(TAU * i / n, i);
}

function legs(k, lod, width, top, height) {
  for (let i = 0; i < 4; i++) {
    k.group(0, 0, 0, 0, H*i, 0, () => {
      k.beam([width, 0, width], [top, height, top], .34, .34, i % 2 ? oak : '#c27a40');
      if (lod === 2) return;
      k.box(width, .15, width, .52, .31, .52, brass, lod ? 0 : .035);
      k.box(top, height-.07, top, .48, .41, .48, gold, lod ? 0 : .038);
      k.beam([width-.06, .32, width-.06], [-top, height-.14, top], .2, .17, oak);
      if (lod === 1) return;
      k.beam([top, height-.14, top-.17], [-width+.06, .3, width-.25], .16, .14, grain);
      k.box(width, .05, width, .57, .1, .57, iron);
      k.cyl(width, .2, width+.26, .086, .048, deep, 6, H);
      k.cyl(top, height-.07, top+.24, .116, .07, iron, 8, H);
      k.cyl(top, height-.07, top+.29, .066, .053, glint, 6, H);
    });
  }
}

function faucet(k, lod) {
  // The bend is swept as one heavy casting. Cross sections stay perpendicular
  // to its centre line so the lip is round from the side and above.
  if (lod === 2) {
    k.cyl(0, 0, 2.43, .29, 1.36, gold, 6, H);
    k.rod([0, 0, 3.06], [0, -.36, 3.62], .29, gold, 6);
    k.cyl(0, -.59, 3.62, .305, .68, brass, 6);
    return;
  }
  const n = lod ? 10 : 16, steps = lod ? 5 : 8;
  const tube = .29, bend = .6, start = 3.06;
  k.cyl(0, 0, 1.88, .68, .21, deep, n, H);
  k.cyl(0, 0, 2.02, .57, .23, brass, n, H);
  k.cyl(0, 0, 2.58, tube, 1.02, gold, n, H);
  if (!lod) {
    around(6, a => k.cyl(.476*sin(a), .476*cos(a), 2.17, .069, .095, glint, 6, H));
    k.cyl(0, 0, 2.18, .37, .13, '#ffca57', n, H);
    k.cyl(0, 0, 2.29, .314, .05, copper, n, H);
  }
  function section(i, j) {
    const theta = i * H / steps, a = j * TAU / n;
    const r = bend + tube * cos(a);
    return [tube * sin(a), r*cos(theta)-bend, start+r*sin(theta)];
  }
  for (let i=0; i<steps; i++) {
    for (let j=0; j<n; j++) {
      k.quad(section(i,j),section(i+1,j),section(i+1,j+1),section(i,j+1),gold);
    }
  }
  k.cyl(0, -.705, 3.66, tube, .22, gold, n);
  k.cyl(0, -.84, 3.66, .37, .17, brass, n);
  k.cyl(0, -.94, 3.66, .38, .07, '#ffcf64', n);
  k.cyl(0, -.98, 3.66, .24, .025, edge, n);
  k.cyl(0, .27, 2.72, .16, .36, brass, n);
  k.cyl(0, .52, 2.72, .088, .22, iron, n);
  k.cyl(0, .63, 2.72, .092, .89, brass, n, 0, 0, H);
  for (const sign of [-1,1]) k.ball(sign*.44, .63, 2.72, .125,.125,.125, gold, lod ? 6 : 10);
  if (!lod) {
    k.cyl(0, .444, 2.72, .19, .09, gold, 8);
    k.cyl(0, .724, 2.72, .089, .083, glint, 6);
  }
}

export function tank(k, lod) {
  k=aged(k,1);
  const n=[28,16,8][lod], r=1.91, y=3.59;
  legs(k,lod,1.38,1.03,2.4);
  k.cyl(0, 2.27, 0, 1.55, .22, lod === 2 ? grain : iron, n);
  k.ball(0, y, 0, r, r, r, sea, n);
  if (lod < 2) {
    k.cyl(0, 2.43, 0, 1.59, .12, brass, n);
    for (const line of (lod ? [0] : [-.73,0,.73])) {
      k.ring(0, y+line, 0, Math.sqrt(r*r-line*line)+(lod ? .012 : -.016), lod ? .06 : .047, deep, n, 4, H);
    }
    for (let i=0; i<(lod ? 2 : 4); i++)
      k.ring(0, y, 0, r+(lod ? .014 : -.021), lod ? .06 : .045, deep, n, 4, 0, i*(lod ? H : PI/4));
    if (!lod) {
      // Thin gold rail on one meridian, with dark steel bands on the others.
      k.ring(0, y, 0, r+.01, .075, brass, n, 6, 0, PI/6);
      around(8, a => {
        for (const h of [-1.14,-.41,.37,1.11]) {
          const radius=Math.sqrt(r*r-h*h)-.01;
          const x=radius*sin(a), z=radius*cos(a);
          k.ball(x, y+h, z, .081, .081, .081, iron, 6);
          k.ball(x*1.023, y+h+.01, z*1.023, .052, .052, .052, cream, 6);
        }
      });
    }
  }
  // Steel service line terminating on the same centre as the incoming main.
  if (lod === 2) {
    k.beam([-2.45,1,0],[-1.91,1,0],.41,.41,pipe);
    k.beam([-1.98,.93,0],[-1.31,2.56,0],.41,.41,pipe);
  } else {
    k.rod([-2.45,1,0], [-1.91,1,0], .214, pipe, lod ? 7 : 12);
    k.rod([-1.91,1,0],[-1.91,2.04,0], .214, pipe, lod ? 7 : 12);
    k.rod([-1.91,2.04,0],[-1.28,2.53,0], .214, pipe, lod ? 7 : 12);
    k.ball(-1.91,1,0,.245,.245,.245,pipe,8);
    k.ball(-1.91,2.04,0,.24,.24,.24,pipe,8);
    k.cyl(-2.31,1,0,.29,.18,gold,n,0,0,H);
    k.cyl(-1.91,1.44,0,.26,.135,brass,n);
    k.cyl(-1.56,2.31,0,.28,.2,gold,n,0,0,-.9);
  }
  k.group(0,y+.04,0,0,.97,0, () => faucet(k,lod));
  if (lod === 2) {
    k.cyl(0,5.77,0,.38,.77,brass,6,0,0,0,.21);
    k.ring(0,6.15,0,1.21,.18,red,n,4,H);
    around(3, a => k.beam([0,6.15,0],[1.21*sin(a),6.15,1.21*cos(a)],.19,.19,red));
  } else {
    k.cyl(0,5.47,0,.62,.18,brass,n);
    k.cyl(0,5.6,0,.49,.14,iron,n);
    k.cyl(0,5.71,0,.35,.15,gold,n);
    if (!lod) around(8, a => k.cyl(.52*sin(a),5.59,.52*cos(a),.053,.073,cream,6));
    k.cyl(0,5.89,0,.18,.76,edge,lod ? 8 : 14);
    k.cyl(0,6.15,0,.297,.23,red,n);
    k.ring(0,6.15,0,1.21,.16,red,n,lod ? 5 : 9,H);
    around(3, a => k.rod([0,6.15,0],[1.21*sin(a),6.15,1.21*cos(a)],.09,red,lod ? 5 : 9));
    k.cyl(0,6.31,0,.17,.11,gold,6);
    if (!lod) {
      k.cyl(0,6.38,0,.098,.067,steel,6);
      k.ring(0,6.04,0,1.21,.077,rust,n,5,H);
    }
  }
}

function curvedRoof(k, lod) {
  const count = [14,8,5][lod], delta = 2.18 / count, r = 2.48;
  const step = 2 * r * Math.tan(delta / 2);
  const sheets = ['#7096a2','#7ca5ad','#8eb1b1','#74a0ae'];
  for (let i=0; i<count; i++) {
    const a = -1.09 + (i+.5)*delta;
    const x = r*sin(a), y = 1.87 + r*cos(a);
    k.box(x,y,0,step+.022,.21,4.19,sheets[i%4],0,0,0,-a);
    for (const side of [-1,1]) {
      const z=side*1.79;
      const point = angle => [r*sin(angle),1.87+r*cos(angle),z];
      const left = point(a-delta/2), right = point(a+delta/2);
      k.tri([0,2.95,z],side>0 ? right : left,side>0 ? left : right,shade);
      if (lod === 2) continue;
      k.box(x,y,side*2.01,step+.035,.32,.245,cream,0,0,0,-a);
      if (!lod) {
        k.box(x,y,side*.84,step+.018,.268,.075,iron,0,0,0,-a);
        k.cyl(x,y,side*2.14,.048,.05,brass,6,H);
      }
    }
    if (!lod) {
      k.group(0,1.87,0,0,0,-a, () => {
        k.box(-step*.485,r+.1,0,.039,.033,3.78,deep);
        for (const z of [-1.6,0,1.6])
          k.cyl(-step*.26,r+.13,z,.047,.051,cream,6);
      });
    }
  }
}

function chimney(k, x, y, z, lod) {
  if (lod === 2) return;
  k.cyl(x,y+.41,z,.205,1.44,iron,12);
  k.cyl(x,y+.05,z,.369,.28,copper,12,0,0,0,.275);
  k.cyl(x,y+1.14,z,.288,.21,brass,12);
  k.cyl(x,y+1.25,z,.204,.018,edge,12);
  if (!lod) k.ring(x,y+1.26,z,.244,.047,copper,12,5,H);
}

export function mill(k,lod) {
  k=aged(k,1);
  const n = [16,9,6][lod];
  for (const x of [-1.83,1.83]) {
    for (const z of [-1.55,1.55]) {
      k.box(x,-.06,z,.39,1.37,.39,grain);
      if (!lod) k.box(x,.236,z,.43,.145,.43,iron);
    }
  }
  k.box(0,.62,0,4.75,.32,4.16,grain, lod ? 0 : .05);
  k.box(0,1.91,0,4.18,2.33,3.58,oak);
  if (lod < 2) {
    for (const side of [-1,1]) {
      k.box(0,.786,side*2.012,4.71,.089,.156,light);
      k.box(0,2.99,side*1.837,4.38,.28,.23,grain);
      k.box(side*2.14,1.324,0,.2,.116,3.62,grain);
      k.box(side*2.14,2.923,0,.25,.278,3.78,grain);
      for (const z of [-1.73,1.73]) {
        k.box(side*2.01,1.885,z,.297,2.37,.359,light);
        k.box(side*2.01,.955,z,.334,.343,.412,iron);
        if (!lod) {
          for (const y of [.97,2.86]) k.cyl(side*2.01,y,z+.21,.078,.044,gold,6,H);
        }
      }
      if (!lod) {
        for (let j=0; j<8; j++) {
          const p=j-3.5;
          k.box(p*.46,1.854,side*1.794,.432,2.15,.025,j%3 ? oak : '#c9763a');
          k.box(side*2.091,1.854,p*.394,.026,2.15,.369,j%2 ? grain : oak);
        }
        k.beam([side*2.24,1.452,.35],[side*2.24,2.87,1.60],.116,.142,light);
        k.beam([side*2.24,1.452,-.35],[side*2.24,2.87,-1.60],.116,.142,light);
      }
    }
  }
  curvedRoof(k,lod);
  chimney(k,1.50,3.86,-.91,lod);
  // Hatch and inspection window on the landward face.
  k.box(-.48,1.693,1.834,1.617,1.84,.101,shade);
  openDoor(k,lod,-.48,1.684,1.894,1.303,1.746,deep);
  if (lod < 2) {
    for (const x of [-1.23,.27]) k.box(x,1.698,1.99,.164,1.88,.142,cream);
    k.box(-.48,2.652,1.97,1.79,.196,.161,gold);
    k.box(-.48,2.75,2,1.94,.14,.68,brass,0,.228);
    k.cyl(1.142,2.059,1.869,.535,.153,brass,n,H);
    k.cyl(1.142,2.059,1.971,.429,.069,edge,n,H);
    k.box(1.142,2.059,2.017,.068,.84,.048,gold);
    k.box(1.142,2.059,2.017,.84,.069,.048,gold);
    k.box(0,3.502,1.817,1.008,.518,.151,iron);
    k.box(0,3.502,1.906,.854,.335,.088,edge);
    if (!lod) {
      for (const x of [-.284,-.094,.094,.284])
        k.box(x,3.502,1.963,.074,.336,.058,brass);
      for (const x of [-2.01,2.01]) {
        k.box(x,3.01,2.081,.435,.414,.278,brass,.055,0,0,x<0 ? .33 : -.33);
        k.cyl(x,3.01,2.23,.098,.084,iron,6,H);
      }
    }
  }
  k.cyl(2.271,1,0,.323,.29,gold,n,0,0,H);
  k.cyl(-2.25,1.22,0,.432,.33,iron,n,0,0,H);
}

export function wheel(k,lod) {
  const n=[24,16,10][lod], count=[12,12,8][lod];
  // Two flanges carry the paddles. The axle runs right into the mill.
  k.cyl(.17,0,0,.2,1.91,iron,n,0,0,H);
  if (lod === 2) {
    around(3, a => k.box(-.48,0,0,.176,3.01,.168,oak,0,a));
  }
  for (const sign of [-1,1]) {
    const x=.482*sign;
    k.ring(x,0,0,1.524,.141,oak,n,lod ? 4 : 6,0,H);
    k.cyl(x,0,0,.418,.292,grain,n,0,0,H);
    if (lod === 2) continue;
    k.cyl(x+sign*.17,0,0,.307,.12,brass,n,0,0,H);
    if (!lod) {
      k.ring(x+sign*.112,0,0,1.557,.052,light,n,5,0,H);
      k.ring(x+sign*.117,0,0,1.467,.046,grain,n,4,0,H);
    }
    around(6, a => k.group(x,0,0,a,0,0, () => {
      k.box(0,.876,0,.173,1.19,.175,oak);
      if (!lod) {
        k.box(0,1.411,0,.236,.215,.233,iron);
        k.cyl(sign*.162,1.51,0,.072,.108,brass,6,0,0,H);
      }
    }));
  }
  around(count, (a,j) => k.group(0,0,0,a,0,0,() => {
    k.box(0,1.65,0,1.24,.401,.154,j%2 ? light : '#bf7237',0,-.122);
    if (!lod) {
      k.box(0,1.816,0,1.25,.07,.178,cream,0,-.122);
      for (const x of [-.43,.43]) k.box(x,1.611,0,.105,.182,.275,grain);
    }
  }));
}

export function windmill(k,lod,variant=0) {
  const stage=variant>>3;
  k=aged(k,stage);
  const n=[24,14,9][lod];
  k.cyl(0,3.54,0,2.23,7.08,'#f0c387',n,0,0,0,1.42);
  k.cyl(0,.288,0,2.32,.576,'#876754',n);
  k.cyl(0,6.93,0,1.67,.27,grain,n);
  k.cyl(0,7.73,0,1.94,1.44,deep,n,0,0,0,.344);
  k.cyl(0,7.86,0,1.86,1.34,'#54869a',n,0,0,0,.293);
  k.cyl(0,6.55,1.937,.336,1.534,iron,10,H);
  k.cyl(0,3.22,0,2.51,.225,oak,n);
  k.box(0,1.03,2.162,1.26,2.06,.244,shade);
  if (lod === 2) return;
  k.cyl(0,7.078,0,1.955,.126,brass,n);
  k.cyl(0,8.53,0,.313,.147,brass,12);
  k.ball(0,8.796,0,.204,.267,.204,gold,10);
  k.cyl(0,6.55,1.587,.492,.227,brass,12,H);
  k.cyl(0,3.048,0,2.115,.265,shade,n);
  k.cyl(0,3.327,0,2.53,.088,light,n);
  k.cyl(0,.632,0,2.251,.144,grain,n);
  k.cyl(0,5.598,0,1.655,.14,grain,n);
  around(8, (a,i) => k.group(0,0,0,0,a,0, () => {
    if (i%2) {
      k.beam([0,.635,2.16],[0,6.823,1.452],.191,.18,oak);
      k.beam([0,2.28,1.938],[0,3.07,2.453],.19,.16,grain);
    } else if(i){
      k.cyl(0,1.886,2.011,.49,.174,grain,12,H);
      k.cyl(0,1.886,2.102,.356,.06,edge,10,H);
      k.box(0,1.885,2.163,.071,.699,.052,cream);
      k.box(0,1.885,2.163,.712,.071,.052,cream);
    }
    if (!lod) {
      k.box(0,3.695,2.396,.097,.707,.117,grain);
      k.beam([0,4.031,2.396],[1.694,4.031,1.694],.103,.095,light);
      k.cyl(0,4.08,2.396,.098,.135,gold,8);
      k.beam([0,7.134,1.863],[0,8.505,.278],.073,.102,steel);
    }
  }));
  for(const side of [-1,1]) {
    k.box(side*.641,1.079,2.254,.153,2.158,.174,light);
    if(stage)openDoor(k,lod,side*.247,1.016,2.295,.472,1.837,red,-side,.49);
    else k.box(side*.251,.955,2.295,.482,1.884,.062,red);
    k.box(side*1.738,4.733,0,.135,1.118,.754,oak);
    k.box(side*1.802,4.733,0,.142,.893,.568,deep);
    if (!lod) {
      k.box(side*1.889,4.733,0,.07,.815,.068,cream);
      k.box(side*1.889,4.733,0,.061,.077,.568,cream);
    }
  }
  k.box(0,2.113,2.147,1.636,.205,.445,grain);
  k.box(0,2.296,2.154,1.932,.135,.766,red,0,.16);
  if (!lod) {
    if(!stage)k.cyl(.122,.918,2.388,.082,.09,gold,8,H);
    if(!stage)for (const y of [.468,1.515])
      k.box(0,y,2.337,1.05,.107,.088,grain);
    around(12, a => k.group(0,0,0,0,a,0,()=>{
      k.box(0,.31,2.275,1.132,.419,.178,'#ae8a66',.056);
    }));
  }
}

export function sails(k,lod) {
  around(4, a => k.group(0,0,0,0,0,a, () => {
    k.box(0,2,0,.157,3.9,.15,grain);
    // Broadside canvas, bound to a tapered wooden frame.
    const bl = [-.029,1.23,-.01], br = [.462,1.23,-.01];
    const tr = [1.015,3.792,-.01], tl = [-.029,3.792,-.01];
    k.quad(bl,br,tr,tl,cream);
    k.quad(tl,tr,br,bl,cream);
    k.box(.484,3.739,0,1.074,.159,.12,red);
    if (lod === 2) return;
    k.beam(br,tr,.063,.085,oak);
    k.box(.229,1.222,0,.53,.101,.109,light);
    k.box(0,1.033,0,.18,.185,.193,brass);
    k.box(.462,3.482,.007,.96,.223,.045,red);
    if (!lod) {
      k.box(0,3.853,0,.186,.189,.182,brass);
      for(let j=1; j<5; j++){
        const t=j/5;
        const w=.47+.546*t;
        k.box(w/2,1.23+2.562*t,.022,w,.06,.054,light);
      }
      for(const y of [1.04,3.738]) k.cyl(0,y,.098,.05,.069,iron,6,H);
    }
  }));
  const n=[20,12,8][lod];
  k.cyl(0,0,0,.515,.43,brass,n,H);
  k.cyl(0,0,.216,.38,.18,red,n,H);
  if(lod<2) k.cyl(0,0,.333,.199,.13,gold,8,H);
  if(!lod) around(8, a => k.cyl(.429*sin(a),.429*cos(a),.228,.05,.086,cream,6,H));
}
