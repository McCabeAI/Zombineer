import {aged,openDoor,breach,ruin} from './decay.js';
// Most hardware is smaller than a pixel in the distant raster.
export function detail(k,lod) {
  if(!lod)return k;
  return {
    ...k,
    box(x,y,z,w,h,d,color,bevel,rx,ry,rz) {
      if(Math.max(w,h,d)<.21 || (w<.1 && d<.1))return;
      k.box(x,y,z,w,h,d,color,0,rx,ry,rz);
    },
    cyl(x,y,z,r,h,color,n,rx,ry,rz,top){
      if(r<.06 && h<.28)return;
      k.cyl(x,y,z,r,h,color,r>1?10:6,rx,ry,rz,top);
    },
    ball(x,y,z,w,h,d,color){
      if(w>.1)k.ball(x,y,z,w,h,d,color,6);
    },
    rod(a,b,r,color){if(r>.032)k.rod(a,b,r,color,5)},
    ring(x,y,z,r,t,color,n,m,rx,ry,rz){if(t>.05)k.ring(x,y,z,r,t,color,9,4,rx,ry,rz)}
  };
}

// Town frontages. The front stoop and awning stay within each lot.
const schemes = [
  // plaster / roof / trim / paint / shade / storeys
  ['#edbb78','#47758c','#ffedc7','#2b7178','#324e60',2],
  ['#bd6046','#496979','#ffdfa2','#1d7164','#743328',3],
  ['#83ad99','#a9513c','#fff1ca','#344f62','#416958',2],
  ['#edc7a1','#407c80','#fff2d4','#bc5131','#956040',2],
  ['#82a3b3','#345469','#ffe5af','#c4802c','#395c70',3],
]
const stone='#b7a185',iron='#353d49',glass='#23435a',sun='#6391a0',gold='#ea9828',oak='#8b5136'
const pi=Math.PI, sides=[-1,1]
const front=2.28, mid=-.48
export function townhouse(k,lod=0,variant=0){
 k=detail(k,lod)
 const stage=variant>>3
 k=aged(k,stage)
 const v=(variant&7)%5
 const [wall,roof,trim,paint,shadow,floors]=schemes[v]
 const h=[5.83,8.39,6.15,5.88,8.24][v]
 if(stage===3)return ruin(k,lod,v,5.55,5.47,h,mid,wall,roof)
 if(stage===2&&floors===2)breach(k,lod,v%2?-1.02:.85,h+1.74,-.62,3.32,2.85,-Math.PI/2,true)
 if(stage===2&&floors===3)breach(k,lod,v===1?-.582:.503,h+.769,mid+.417,2.42,1.69,-Math.PI/2+.159,true)
 const shop=v===1||v===3, handed=v===0||v===3?-1:1
 // The rear facade faces the camera on the far side of a curved street.
 // Keep the sills within the existing parapet so neighboring lots still fit.
 k.group(0,0,-3.24,0,pi,0,()=>{
   for(let j=0;j<floors;j++)for(const i of [-1,0,1]){
     const x=i*1.69,y=1.539+j*2.638
     const broken=stage===2&&((i===-1&&j===1)||(i===1&&!j))
     if(lod!==2){
       k.box(x,y,.051,1.104,1.481,.127,trim)
       k.box(x,y-.716,.089,1.19,.101,.192,stone)
     }
     k.box(x,y,.121,.94,1.293,.061,broken?'#272326':glass)
     if(broken&&!lod)breach(k,lod,x,y,.16,.974,1.263)
     if(lod!==2){
       k.box(x,y+.186,.147,.966,.069,.036,wall)
       if(!broken)k.box(x,y,.146,.069,1.31,.039,trim)
       else k.box(x,y+.03,.185,1.2,.167,.064,oak,0,0,0,.35)
     }
   }
 })
 if(lod===2)for(const s of sides)for(let j=0;j<floors;j++){
   for(const z of [-1.74,.73])k.box(s*2.815,1.539+j*2.638,z,.066,1.2,.97,glass)
 }
 if(lod===2) {
   k.box(0,h/2,mid,5.61,h,5.52,wall)
   k.box(0,h+.1,mid,6,.23,5.97,trim)
   for(let j=0;j<floors;j++){
     const y=1.58+2.64*j
     for(let i=-1;i<=1;i++)k.box(i*1.68,y,2.32,1.06,1.48,.12,glass)
     k.box(0,y-.84,2.37,5.59,.13,.19,trim)
   }
   if(stage)openDoor(k,lod,handed*1.515,1.49,front+.18,1.187,2.107,paint,handed,.861)
   if(shop)k.box(-handed*.824,2.31,2.86,3.18,.26,1.41,paint,0,.303)
   k.box(handed*1.515,.19,2.83,1.85,.38,1.424,stone)
   if(floors===3){
     k.box(0,h+.38,mid,5.75,.35,5.71,wall)
     k.box(0,h+.548,mid,5.36,.069,5.32,roof)
     k.box(v===1?-.58:.5,h+.67,-.07,2.72,.22,1.93,'#89b8ba')
   }else{
     k.box(0,h+.95,-.64,5.88,1.51,3.31,roof)
     for(const side of sides)
       k.box(0,h+.95,side>0?1.73:-2.84,5.87,.18,side>0?2.05:1.88,roof,0,side>0 ? .81 : -.93)
     k.box(v===3 ? .82 : 0,h+.78,1.79,1.53,1.18,.84,wall)
   }
   const top=h+(floors===3 ? .74 : 2.39),x=v%2?1.77:-1.86
   k.box(x,top-.26,-1.77,.81,1.14,.81,shadow)
   k.box(x,top+.35,-1.77,.86,.23,.93,iron)
   return
 }
 const face=(x,y,z,w,height,depth,color,bevel=0)=>k.box(x,y,front+z,w,height,depth,color,bevel)
 const bowl=(x,y,z,r,c)=>k.cyl(x,y,z,r,.075,c,7,pi/2)
 const rivet=(x,y,z,r=.077)=>bowl(x,y,z,r,iron)
 k.box(0,h/2,mid,5.61,h,5.52,wall,.114)
 k.box(0,.258,mid,5.805,.502,5.66,shadow,.064)
 k.box(0,.484,mid,5.89,.118,5.738,stone)
 for(const y of [2.856,...(floors===3?[5.47]:[])]){
   k.box(0,y-.062,mid,5.694,.194,5.65,shadow)
   k.box(0,y+.023,mid,5.85,.127,5.78,trim)
 }
 // Stone corner blocks and scattered differently fired bricks.
 for(const s of sides){
   face(s*2.602,h/2,.009,.378,h-.24,.18,v===1?shadow:trim)
   for(let i=0;i<Math.floor(h/.57);i++){
     if(lod || v!==1 && i%3!==0)continue
     face(s*2.577,.737+i*.57,.112,.518,.279,.075,v===1?'#d0825a':stone,.018)
   }
   if(!lod && (v===1||v===3))for(let j=0;j<22;j++){
      const y=3.112+(j*7%17)*.295
      if(y>h-.335)continue
      const x=2.08-(j*19%11)*.185
      face(s*x,y,.017,.326,.166,.052,j%3===0?shadow:(v===1?'#d37556':'#dfaa7f'))
   }
 }
 // Windows share a frame and sill but vary in light and shutter color.
 function pane(w,ht,lit){
   k.box(0,0,.06,w+.233,ht+.246,.132,shadow)
   k.box(0,0,.112,w+.158,ht+.163,.133,trim)
   k.box(0,0,.165,w,ht,.086,glass)
   k.box(0,0,.2,w-.115,ht-.109,.056,lit?'#6d9196':'#4f8192')
   k.box(0,ht*.288,.232,w-.118,ht*.34,.026,lit?'#a7c1bd':'#9ac7c7')
   k.box(0,0,.247,.067,ht,.056,trim)
   k.box(0,ht*.106,.25,w,.069,.069,trim)
   k.box(0,-ht/2-.119,.157,w+.351,.147,.405,trim,.024)
   k.box(0,ht/2+.119,.106,w+.353,.146,.281,trim)
 }
 function windowAt(x,y,w,ht,lit,depth=0){
   if(stage===2&&((x<0&&y>2.8)||(x>0&&y<2.8)))breach(k,lod,x,y,front+depth+.275,w,ht);
   k.group(x,y,front+depth,0,0,0,()=>pane(w,ht,lit))
 }
 function flowers(x,y,z,w){
   k.box(x,y,z,w,.203,.262,oak,.04)
   k.box(x,y+.093,z,w+.042,.071,.305,gold)
   if(!lod)for(let i=-2;i<=2;i++){
     const u=x+w*.173*i
     k.ball(u,y+.156,z,w*.143,.144,.145,i%2?'#5e964a':'#89ac3a',6)
     if(i%2===0)k.ball(u,y+.261,z+.05,.093,.091,.093,v%2?'#ffca36':'#f47648',6)
   }
 }
 function bay(x,y,lit){
   face(x,y,.232,1.71,1.923,.631,paint,.1)
   windowAt(x,y,1.354,1.371,lit,.515)
   for(const s of sides){
    face(x+s*.906,y,.194,.25,1.777,.48,trim)
    k.box(x+s*.918,y,front+.38,.507,1.36,.087,glass,0,0,s*1.06)
    k.box(x+s*.934,y+.087,front+.4,.514,.066,.081,trim,0,0,s*1.06)
   }
   face(x,y-.931,.36,2.133,.208,.892,trim,.06)
   face(x,y+1.011,.362,2.236,.209,.931,roof,.074)
   face(x,y+1.108,.338,2.006,.126,.808,paint)
 }
 const dx=handed*1.515
 for(let f=1;f<floors;f++){
   const y=4.194+2.644*(f-1)
   if(v===0||v===4){
     bay(-handed*.978,y,f===2)
     windowAt(dx,y,.978,1.535,f===1)
     if(f===1)flowers(dx,y-.931,front+.371,1.24)
   }else{
     for(let i=-1;i<=1;i++){
       const x=i*1.68
       windowAt(x,y,1.005,1.47,(i+v+f)%3===0)
       if(i===1&&f===1||i===-1&&v===2)flowers(x,y-.898,front+.38,1.294)
     }
     if(f===1&&v===1){
       face(0,y-1.032,.41,4.516,.172,.893,iron)
       face(0,y-.306,.846,4.371,.07,.076,iron)
       for(let i=-7;i<=7;i++) face(i*.306,y-.646,.847,.044,.694,.048,iron)
     }
   }
 }
 // End lots expose the party wall. Its few windows stay nearly flush.
 for(const s of sides){
   k.group(2.785*s,0,mid,0,s*pi/2,0,()=>{
     for(let f=0;f<floors;f++)for(let i of sides){
       const y=1.56+2.637*f
       k.box(i*1.18,y,.044,1.188,1.476,.14,trim)
       k.box(i*1.18,y,.122,.999,1.291,.054,glass)
       k.box(i*1.18,y,.148,.068,1.291,.046,trim)
       k.box(i*1.18,y+.137,.148,.999,.058,.052,trim)
       k.box(i*1.18,y-.759,.104,1.264,.114,.23,stone)
     }
   })
   face(s*2.574,h/2,.196,.1,h-.29,.1,iron)
   for(const y of [.775,2.566,h-.314])face(s*2.574,y,.197,.164,.123,.166,gold)
 }
 // Entry, brass door furniture and a shallow stair with rails.
 face(dx,1.425,.111,1.514,2.484,.308,trim,.042)
 if(stage)openDoor(k,lod,dx,1.49,front+.296,1.187,2.107,paint,handed,.861)
 else {
 face(dx,1.386,.267,1.276,2.338,.075,shadow)
 face(dx,1.398,.322,1.116,2.19,.08,paint)
 face(dx,1.948,.377,.839,.727,.044,glass)
 face(dx,1.961,.415,.711,.608,.051,sun)
 face(dx,1.955,.45,.058,.669,.043,paint)
 for(const s of sides)face(dx+s*.236,1.014,.391,.38,.69,.069,shadow,.033)
 bowl(dx-handed*.403,1.412,front+.431,.09,gold)
 }
 const steps=shop?2:3
 for(let i=0;i<steps;i++){
   face(dx,.071+i*.142,.71-i*.133,1.842-i*.121,.142,1.105-i*.236,stone,.042)
 }
 if(shop){
   const x=-handed*.824
   face(x,1.455,.116,2.978,2.396,.245,paint)
   face(x,1.481,.237,2.704,1.641,.084,glass)
   for(let i=-1;i<=1;i++){
     face(x+i*.864,1.453,.283,.77,1.46,.042,i===0?'#496875':'#618b92')
     face(x+i*.864,1.826,.321,.77,.579,.043,'#86aab0')
     face(x+i*.864,1.089,.334,.479,.51,.079,i===0?oak:paint,.051)
   }
   face(x,.61,.333,2.87,.167,.293,trim)
   for(const [j,a] of [[0,.22],[1,-.28]]) {
     const px=x+(v===1?-.32:.32), py=1.12+j*.57
     k.box(px,py,front+.424,2.22,.244,.104,j?oak:'#b57745',0,0,0,a)
     if(!lod)for(const s of sides)bowl(px+s*.96,py+s*.96*Math.sin(a),front+.492,.042,iron)
   }
   // Striped canvas with a scalloped lip, kept below the upper balcony.
   for(let i=-4;i<=4;i+=lod?4:1){
     const c=i%2===0?paint:'#fff1cd',xx=x+i*.352
     k.box(xx,2.479,front+.676,.354,.125,1.163,c,0,.303)
     face(xx,2.195,1.209,.353,.226,.148,c)
     k.cyl(xx,2.109,front+1.21,.174,.142,c,10,pi/2)
   }
   face(dx,2.556,.342,1.675,.229,.601,paint,.042)
 }else{
   if(v===2)bay(-handed*.958,1.521,false)
   else windowAt(-handed*.979,1.582,1.797,1.377,true)
   if(v!==2)flowers(-handed*.979,.621,front+.423,1.841)
   face(dx,2.647,.308,1.771,.193,.706,paint,.054)
   for(const s of sides){
     k.rod([dx+s*.878,.962,front+.392],[dx+s*.878,.697,front+1.142],.048,iron,6)
     face(dx+s*.878,.411,1.136,.082,.573,.083,iron)
   }
 }
 // Cornice built up from painted metal, small brackets and bolt heads.
 k.box(0,h-.074,mid,5.836,.248,5.751,shadow)
 k.box(0,h+.11,mid,6.014,.213,5.99,trim,.057)
 for(let j=-3;j<=3;j++){
   face(j*.83,h-.122,.178,.218,.338,.294,trim,.031)
   rivet(j*.83,h-.102,front+.324)
 }
 const stackX=v%2?1.774:-1.856
 if(floors===3){
   // Flat parapet and a broad glazed roof light.
   k.box(0,h+.242,mid,5.881,.096,5.846,roof)
   for(const s of sides){
     k.box(s*2.812,h+.399,mid,.19,.322,5.785,wall)
     k.box(0,h+.399,mid+2.782*s,5.792,.322,.198,wall)
     k.box(s*2.819,h+.572,mid,.254,.083,5.909,trim)
     k.box(0,h+.586,mid+2.801*s,5.89,.105,.269,trim)
   }
   k.group(v===1?-.582:.503,h+.313,mid+.417,0,0,0,()=>{
     k.box(0,.119,0,2.718,.289,1.948,iron,.064)
     k.box(0,.3,0,2.5,.168,1.809,'#75aab8',0,.159)
     for(let j=-2;j<=2;j++)k.box(j*.606,.401,0,.094,.106,1.811,trim,0,.159)
     for(const z of sides)k.box(0,.393-.13*z,z*.864,2.567,.106,.134,trim)
   })
   k.box(stackX,h+.252,-1.94,.843,.982,.756,shadow)
 }else{
   // A standing-seam city roof, with slope breaks and a street-facing dormer.
   const profile=[[-3.408,.197],[-2.56,1.479],[-2.29,1.704],[.982,1.704],[1.259,1.554],[2.448,.198]]
   const points=(x,i)=>[x,h+profile[i][1],profile[i][0]]
   for(let j=0;j<profile.length-1;j++){
     const a=points(-2.919,j),b=points(2.919,j),c=points(2.919,j+1),d=points(-2.919,j+1)
     k.quad(a,d,c,b,roof)
     k.tri([-2.919,h+.168,mid],d,a,wall)
     k.tri([2.919,h+.168,mid],b,c,wall)
     for(let i=-4;i<=4;i+=lod?4:1){
       const cap=Math.abs(i)===4
       k.beam(points(i*.724,j),points(i*.724,j+1),cap?.126:.064,cap?.129:.074,cap?trim:iron)
     }
   }
   const dormer=v===3 ? .82 : 0
   face(dormer,h+.749,-.484,1.512,1.13,.835,wall)
   windowAt(dormer,h+.799,.904,.651,false,-.105)
   face(dormer,h+1.389,-.444,1.772,.169,1.418,trim,.057)
   face(dormer,h+1.479,-.444,1.667,.122,1.349,paint,.048)
   k.box(stackX,h+1.893,-1.68,.764,.996,.792,shadow,.033)
 }
 const top=h+(floors===3?.743:2.391)
 k.box(stackX,top,-1.78,.924,.179,.979,trim,.045)
 for(const s of sides){
   k.cyl(stackX+.195*s,top+.229,-1.78,.159,.348,clayColor(v),9)
   k.cyl(stackX+.195*s,top+.39,-1.78,.18,.108,iron,9)
   k.cyl(stackX+.195*s,top+.45,-1.78,.108,.035,'#241e23',9)
 }
}
function clayColor(v){return v%2?'#a95239':'#c97447'}

// Separate palette for the city.
export function highrise(k,lod=0,variant=0) {
// Each instance occupies a single narrow city lot.
const H=Math.PI/2, T=Math.PI*2, both=[-1,1];
const iron='#294451', coal='#243442', green='#38787a', petrol='#236175',
  blue='#599db3', cool='#84c1cd', stone='#d6b183', ivory='#f8dfab',
  white='#fff3d2', brick='#b85136', coral='#d36a47', terra='#994631',
  bronze='#c97735', gold='#ffb737', zinc='#8a9593', clay='#ac5a36',
  graphite='#445862', dark='#253b49', wood='#884732', trim='#efe5ca';
const glass=['#386078','#4a7891','#33566a','#48748a','#7cb0b8','#335566','#8fa7ac','#47758a'];
  k=detail(k,lod);
  const stage=variant>>3,type=(variant&7)%5;
  k=aged(k,stage);
  if(stage===3)return ruin(k,lod,type,8,8,[14.4,24.8,19.66,13.15,16.67][type],0,[brick,blue,stone,ivory,terra][type],graphite);
  let panes=0;
  const {box:b,cyl:c,group:g}=k;
  // At regional zoom, window bands stand in for individual panes.
  if(lod===2){
    const height=[14.4,24.8,19.66,13.15,16.67][type]
    const color=[brick,blue,stone,ivory,terra][type]
    const trimColor=[brick,white,ivory,green,coral][type]
    b(0,1.65,0,8,3.3,8,iron)
    b(0,3.16,0,8.53,.34,8.53,ivory)
    b(0,2.57,4.31,7,.32,.9,trimColor)
    if(stage)for(let i=0;i<4;i++)g(0,0,0,0,i*H,0,()=>openDoor(k,lod,0,1.24,4.03,.92,2.085,green))
    if(type===1){
      for(const [lo,hi,w] of [[3.3,8.72,8.48],[8.72,22.11,7.48],[22.11,24.8,6.12]])
        b(0,(lo+hi)/2,0,w,hi-lo,w,blue)
      for(let j=0;j<8;j++){
        const w=j<2?8.6:j<7?7.6:6.25
        b(0,3.54+j*2.68,0,w,.37,w,ivory)
      }
      b(2.83,12.61,4,1.22,18.45,.78,ivory)
      b(0,25.65,-.58,4.46,1.57,2.94,petrol)
      b(0,26.8,-.58,3.85,.98,1.55,zinc)
      c(-1.98,27.59,-.58,.1,2.3,iron,4)
      k.ball(-1.98,28.76,-.58,.17,.17,.17,coral,5)
    }else if(type===2){
      b(0,8.18,0,8.1,9.76,8.1,stone)
      b(0,14.33,0,6.6,2.62,6.6,stone)
      b(0,17.63,0,5.48,4.07,5.48,stone)
      for(const s of both)for(const x of [.94,2.35])
        b(s*x,8.22,4.05,1.09,9.3,.17,petrol)
      c(0,17.72,2.96,1.66,.39,petrol,10,H)
      c(0,17.72,3.21,1.32,.16,white,10,H)
      b(.19,18.02,3.31,.18,.95,.14,iron,0,0,0,-.62)
      c(0,21.42,0,3.56,3.43,green,8,0,Math.PI/8,.39)
      c(0,23.57,0,.18,1.28,bronze,5)
      k.ball(0,24.23,0,.31,.38,.31,gold,5)
    }else{
      b(0,(height+3.3)/2,0,8.11,height-3.3,8.11,color)
      const count=type===0?4:type===3?3:5
      for(let j=0;j<count;j++){
        const y=3.32+(j+.5)*(height-3.32)/count
        for(const x of [-2.44,0,2.44])b(x,y,4.06,1.54,1.87,.19,petrol)
        b(0,y-1,4.13,7.94,.21,.32,ivory)
      }
      b(0,height,0,8.84,.54,8.84,trimColor)
      b(0,height+.27,0,8.25,.11,8.25,graphite)
      if(type===0){
        c(-1.86,16.64,-1.78,1.37,2.22,clay,8)
        c(-1.86,18.07,-1.78,1.57,.75,petrol,8,0,0,0,.15)
        b(1.65,15.46,-2.06,2.43,1.53,2.55,terra)
      }else if(type===3){
        b(-1.46,14.1,-1.77,3.31,1.67,2.93,brick)
        b(2.45,13.91,-1.1,1.7,.91,3.21,zinc)
        b(-1.64,16.02,-1.73,.16,1.96,.16,iron)
      }else{
        c(-2.47,10.12,2.47,2,13.47,petrol,8)
        k.ball(-2.47,17.02,2.47,2,1.64,2,green,7)
        c(-2.47,18.98,2.47,.19,1.12,gold,5)
        b(-1.4,17.67,-1.89,2.81,1.64,2.42,ivory)
      }
    }
    return
  }
  const around=fn=>{for(let i=0;i<4;i++)g(0,0,0,0,i*H,0,()=>fn(i))};
  const shell=(w,y,h,col,r=.12)=>b(0,y+h/2,0,w,h,w,col,r);
  const belt=(w,y,h,col)=>b(0,y,0,w,h,w,col,.07);
  const bolt=(x,y,z)=>{c(x,y,z,.124,.125,iron,8,H); c(x,y,z+.067,.085,.067,gold,6,H)};
  function pane(x,y,z,w,h,col,lit=false){
    if(stage===2&&++panes%4===1)breach(k,lod,x,y,z+.187,w*.91,h*.96);
    b(x,y,z,w,h,.143,col);
    b(x,y,z+.071,w-.215,h-.215,.084,dark);
    b(x,y+.054,z+.123,w-.373,h-.497,.034,lit);
    if(lod)return;
    b(x,y-h*.49,z+.029,w+.12,.148,.321,col);
    b(x,y+.25*h,z+.15,w-.303,.085,.031,col);
    if(w>1.58)b(x,y,z+.141,.077,h-.196,.049,col);
  }
  function fan(x,y,z){
    b(x,y+.44,z,1.73,.85,1.53,zinc,.11);
    c(x,y+.91,z,.607,.123,iron,14);
    c(x,y+.983,z,.425,.066,coal,14);
    for(let j=-2;j<=2;j++)b(x+j*.164,y+1.021,z,.062,.061,.985-.064*Math.abs(j),zinc);
    for(let j=-1;j<=1;j++)b(x,y+.41+j*.143,z+.771,1.284,.06,.04,iron);
    c(x,y+1.074,z,.133,.111,bronze,8);
  }
  function tank(x,y,z){
    g(x,y,z,0,.24,0,()=>{
      around(()=>{
        b(-.834,.675,.834,.152,1.35,.152,iron);
        k.beam([-.835,.05,.84],[.835,1.17,.84],.1,.107,iron);
      });
      c(0,1.257,0,1.485,.197,iron,16);
      c(0,2.23,0,1.346,1.984,clay,16);
      for(let i=0;i<16;i++)g(0,0,0,0,i*T/16,0,()=>b(0,2.207,1.34,.064,1.93,.065,wood));
      for(const dy of [1.432,2.21,3.079])c(0,dy,0,1.387,.115,iron,16);
      c(0,3.497,0,1.562,.633,petrol,16,0,0,0,.156);
      c(0,3.272,0,1.566,.117,bronze,16);
      c(0,3.843,0,.181,.14,gold,8);
    });
  }
  function rooftop(w,y,trimcolor){
    belt(w,y,.31,trimcolor);
    belt(w-.44,y+.17,.086,graphite);
    around(()=>b(0,y+.264,w/2-.11,w-.23,.28,.211,trimcolor));
  }
  function lobby(col,striped=true){
    shell(8,0,3.32,iron);
    belt(8.41,.163,.324,stone);
    around(side=>{
      for(const x of [-3.715,-.975,.975,3.715]){
        b(x,1.537,4,.36,2.87,.354,col,.05);
        b(x,.425,4,.439,.395,.423,stone);
      }
      for(const sign of both){
        b(sign*2.34,1.308,4.038,2.194,1.849,.12,side%2?petrol:blue);
        b(sign*2.34,1.939,4.117,2.185,.109,.069,ivory);
        b(sign*2.34,1.216,4.106,.078,1.686,.081,ivory);
        if(stage)openDoor(k,lod,sign*.398,1.244,4.066,.77,2.085,green,-sign,.9);
        else {
        b(sign*.398,1.244,4.038,.765,2.085,.107,green);
        b(sign*.392,1.543,4.109,.543,1.243,.07,dark);
        b(sign*.195,1.119,4.166,.06,.407,.08,gold);
        }
      }
      if(side===0 || side===3){
        if(striped)for(let i=-5;i<=5;i++){
          const shade=i%2?creamColor:col;
          b(i*.664,2.511,4.305,.665,.136,.956,shade,0,.362);
          b(i*.664,2.249,4.702,.659,.282,.128,shade,.041);
        }else{
          b(0,2.577,4.311,6.88,.256,.894,col,.105);
          b(0,2.523,4.761,6.52,.084,.056,gold);
        }
      }
    });
    belt(8.538,3.164,.37,ivory);
    belt(8.48,2.95,.09,bronze);
  }
  const creamColor=white;
  function brickBlock(){
    lobby(green);
    shell(8.12,3.32,10.68,brick);
    around(side=>{
      for(let i=0;i<4;i++) {
        const y=4.69+2.57*i;
        for(let j=0;j<3;j++) {
          const x=(j-1)*2.411;
          pane(x,y,4.078,1.558,1.958,i===3?ivory:stone,glass[(j*5+i*3+side)%8]);
          if(i===3)b(x,y+1.015,4.134,1.841,.212,.316,ivory);
        }
      }
      for(const sign of both) {
        b(sign*3.778,8.71,4.034,.375,10.758,.299,coral);
        for(const y of [3.581,11.081,13.683])b(sign*3.778,y,4.091,.5,.348,.287,ivory);
      }
    });
    belt(8.603,11.037,.213,terra);
    belt(8.492,13.916,.337,terra);
    belt(8.682,14.166,.274,ivory);
    rooftop(8.945,14.401,brick);
    tank(-1.867,14.628,-1.783);
    fan(1.806,14.626,1.742);
    b(1.63,15.411,-2.064,2.34,1.585,2.427,terra,.112);
    b(1.63,16.214,-2.064,2.608,.233,2.745,stone,.063);
    b(1.63,15.39,-.82,1.047,1.531,.076,iron);
    for(let i=0;i<2;i++){
      c(-2.891+i*.78,15.137,2.733,.267,1.068,iron,10);
      c(-2.891+i*.78,15.68,2.733,.327,.171,bronze,10);
    }
  }
  function offices(){
    lobby(petrol,false);
    // Ribbon windows turn the corners without a masonry seam.
    for(let floor=0;floor<8;floor++){
      const w=floor<2?8.481:floor<7?7.483:6.124;
      const y=3.368+floor*2.678;
      shell(w,y,2.7,floor%2 ? blue : '#528ca1',.424);
      belt(w+.185,y+.159,.283,white);
      around(side=>{
        for(let j=0;j<4;j++){
          const width=(w-.88)/4,x=(j-1.5)*width;
          const tint=['#528eaa','#649fb3','#448299','#498a9c','#6faaba','#87bdc8'][(j+2*side+Math.floor(floor/2)+floor)%6];
          b(x,y+1.321,w*.5,width-.055,1.935,.056,tint);
          b(x,y+.49,w*.5+.036,width-.043,.282,.051,petrol);
          b(x-.5*width,y+1.341,w*.5+.052,.078,2.112,.081,deepBlue);
        }
        b(0,y+2.448,w*.5,w-.446,.31,.169,ivory);
      });
    }
    around(side=>{
      const x=side%2?-2.841:2.841;
      b(x,12.606,3.989,1.204,18.45,.786,ivory,.228);
      b(x,12.99,4.384,.309,16.64,.111,brassColor);
      for(const y of [4.011,20.914])bolt(x,y,4.45);
    });
    rooftop(6.586,24.806,white);
    b(0,25.639,-.584,4.38,1.501,2.87,petrol,.218);
    b(0,26.345,-.584,4.64,.207,3.089,ivory,.091);
    for(const x of [-1.003,1.003])fan(x,26.461,-.632);
    c(-1.982,27.594,-.58,.077,2.295,iron,7);
    k.ball(-1.982,28.771,-.58,.155,.155,.155,coral);
  }
  const deepBlue=petrol,brassColor=gold;
  function clock(){
    lobby(terra,false);
    for(const [bottom,h,w] of [[3.355,9.711,8.103],[13.026,2.631,6.598],[15.527,4.131,5.478]]) {
      shell(w,bottom,h,stone);
      around(()=>{
        for(const sign of both){
          const px=w*.5;
          b(sign*(px-.488),bottom+h*.5,px,.468,h+.081,.288,ivory,.086);
          if(bottom<14){
            for(let j=0;j<(bottom<10?2:1);j++){
              const x=sign*(j===0?.92:2.344);
              b(x,bottom+h*.5,px,1.088,h-.387,.174,deepBlue);
              for(let r=0;r<(bottom<10?4:1);r++){
                const y=bottom+.373+r*2.363;
                b(x,y,px+.126,1.071,.38,.136,green);
                b(x,y+1.209,px+.111,.082,1.838,.059,stone);
              }
            }
          }
        }
        b(0,bottom+h*.5,w*.5+.031,.354,h,.217,gold);
      });
      belt(w+.471,bottom+h,.303,ivory);
      belt(w+.603,bottom+h-.241,.133,bronze);
    }
    around(()=>{
      c(0,17.722,2.956,1.648,.331,petrol,20,H);
      c(0,17.722,3.164,1.454,.192,gold,20,H);
      c(0,17.722,3.298,1.229,.093,white,20,H);
      for(let i=0;i<12;i++)g(0,17.722,3.38,0,0,i*T/12,()=>b(0,1.002,0,.084,.222,.056,iron));
      k.rod([0,17.722,3.395],[.73,18.236,3.395],.077,iron,8);
      k.rod([0,17.722,3.395],[-.49,18.082,3.395],.104,iron,8);
      c(0,17.722,3.493,.164,.127,bronze,10,H);
    });
    c(0,20.522,0,3.562,1.568,petrol,8,0,Math.PI/8,0,2.076);
    c(0,21.337,0,2.179,.247,gold,8,0,Math.PI/8);
    c(0,22.184,0,1.891,1.613,green,8,0,Math.PI/8,0,.46);
    c(0,23.516,0,.166,1.467,bronze,8);
    k.ball(0,24.205,0,.327,.401,.327,gold,10);
  }
  function flats(){
    lobby(brick);
    shell(8.004,3.296,9.653,ivory);
    around(side=>{
      b(2.911,8.036,4.013,1.818,9.472,.208,clay);
      for(let i=0;i<3;i++){
        const y=4.901+i*3.129;
        pane(2.933,y,4.162,1.329,1.849,ivory,glass[(side+i*3)%8]);
        pane(-2.772,y,4.016,1.476,1.879,terra,glass[(side+i*3+4)%8]);
        b(0,y-.275,4.032,2.481,2.483,.172,petrol);
        for(const sign of both)b(.566*sign,y-.12,4.144,1.011,1.934,.13,glass[(side+i*3+5)%8]);
        b(0,y-1.37,4.333,3.301,.276,.866,stone,.085);
        b(0,y-.581,4.68,3.242,.135,.182,green);
        for(let j=-3;j<=3;j++)b(j*.525,y-.944,4.69,.079,.781,.085,green);
        if(!(i%2)){
          b(.891,y-1.012,4.395,.762,.387,.344,clay);
          k.ball(.91,y-.725,4.404,.451,.334,.306,'#719546',8);
        }
      }
    });
    belt(8.781,12.806,.4,green);
    rooftop(8.94,13.154,ivory);
    b(-1.458,14.117,-1.768,3.008,1.577,2.799,brick,.135);
    b(-1.458,14.909,-1.768,3.382,.278,3.136,creamColor,.084);
    for(const z of [-2.223,-.453])fan(2.441,13.366,z);
    for(let i=0;i<3;i++){
      const x=i*2.065-2.076;
      b(x,13.706,2.595,1.862,.536,.97,wood,.067);
      for(let j=0;j<3;j++)k.ball(x+(j-1)*.493,14.01,2.573,.438,.47+.116*(j%2),.446,['#6d893b','#809942','#9bae38'][j],8);
    }
    c(-1.706,15.959,-1.737,.079,2.025,iron,8);
    for(const y of [16.323,16.667,16.945])b(-1.706,y,-1.737,1.671,.093,.087,zinc);
  }
  function roundHotel(){
    lobby(coral,false);
    shell(7.99,3.24,13.295,terra,.34);
    for(let i=0;i<5;i++){
      const y=3.347+i*2.642;
      belt(8.218,y,.231,ivory);
      around(side=>{
        for(let j=0;j<3;j++)pane(j*2.314-2.298,y+1.3,4.018,1.927,1.747,stone,glass[(i+side+j)%8]);
      });
      c(-2.468,y+1.277,2.468,1.978,2.596,petrol,16);
      c(-2.468,y,2.468,2.208,.304,ivory,16);
      for(let j=0;j<6;j++)g(-2.468,y+1.277,2.468,0,-2.054+j*.506,0,()=>b(0,0,1.978,.136,2.412,.172,gold));
    }
    rooftop(8.472,16.665,coral);
    c(-2.468,16.794,2.468,2.213,.437,ivory,16);
    k.ball(-2.468,17.016,2.468,1.989,1.625,1.989,green,18);
    c(-2.468,18.919,2.468,.174,.945,gold,8);
    k.ball(-2.468,19.374,2.468,.268,.27,.268,bronze,8);
    for(let i=0;i<2;i++)fan(2.4,16.881,i*2.013-2.274);
    b(-1.401,17.669,-1.891,2.793,1.640,2.423,ivory,.131);
    b(-1.401,18.508,-1.891,2.978,.242,2.622,coral,.078);
  }
  [brickBlock,offices,clock,flats,roundHotel][type]();
}
