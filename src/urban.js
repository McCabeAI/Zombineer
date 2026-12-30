import {townhouse,highrise} from './urban-art.js';
import {car,lamp,bench,litter} from './urban-props.js';
import {rng} from './valley.js';

export const urbanModels={townhouse,highrise,car,lamp,bench,litter};
const half=Math.PI/2;
const plans=new Map();

// The road grid and lots share one seeded survey. Distances are in metres.
// The outermost streets are half streets. Only the central axes continue
// into the region, with no curb across the road at the boundary.
function survey(city,id){
  const key=city?73801:id==='ford'?56313:27064;
  if(plans.has(key)) return plans.get(key);
  const rx=city?240:122,rz=city?170:90,n=city?5:3,m=city?4:3;
  const pitchX=rx/n,pitchZ=rz/m;
  const lane=i=>i===0?(city?5.55:4.55):(city?4.16:3.36);
  const walk=city?2.78:2.26;
  const rand=rng(key);
  const items=[],blocks=[],junctions=[];
  const add=(type,x,z,variant=0,yaw=0,scale=1)=>items.push({x,z,type,yaw,variant,scale});
  const pick=a=>a[Math.floor(rand()*a.length)];
  for(let i=-n;i<n;i++)for(let j=-m;j<m;j++){
    const x0=i*pitchX,z0=j*pitchZ,x1=(i+1)*pitchX,z1=(j+1)*pitchZ;
    const a=x0+lane(i),b=z0+lane(j),w=x1-lane(i+1)-a,d=z1-lane(j+1)-b;
    const cx=a+w/2,cz=b+d/2;
    const park=(i===-2 && j===1)||(city&&((i===2&&j===-2)||(i===3&&j===2)));
    const shade=pick(city?['#948977','#8c877d','#9b937c']:['#929361','#7d9059','#a59978']);
    const block={a,b,w,d,park,shade,roots:[]};
    blocks.push(block);
    function tree(x,z,s,street=false){
      add('tree',x,z,pick([0,1,0,1,2]),0,s);
      if(street)block.roots.push([x,z]);
      else add('bush',x+1.23,z+1.24,1,0,.67);
    }
    // Offices tend towards downtown. The clock has a single civic address.
    const central=(i===-1||i===0)&&(j===-1||j===0);
    for(const side of [-1,1]){
      const low=city&&(!central&&rand()<.17);
      const tall=city&&!low;
      const count=tall?3:4;
      const space=tall?10.28:low?6.94:6.39;
      const z=cz+side*(d/2-walk-(tall?5.06:3.82));
      const first=Math.floor(rand()*5);
      for(let q=0;q<count;q++){
        const x=cx+(q-(count-1)*.5)*space;
        const corner=central&&j===0&&side===-1&&((i===-1&&q===count-1)||(i===0&&q===0));
        if(park || corner || (!central&&rand()<.122)){
          tree(x-.37,z+.27,.81+rand()*.18);
          if(park||corner)add('bench',x-.02,z-2.33,0,Math.PI);
        }else if(tall){
          let v=pick([0,1,3,4,3,0]);
          if(i===-1&&j===-1&&side===1)v=[1,0,2][q];
          if(i===0&&j===-1&&side===1)v=[4,1,3][q];
          if(central&&j===0&&side===-1)v=(i<0?[4,0,3]:[3,3,4])[q];
          if(central&&j===0&&side===1)v=(i<0?[1,3,4]:[3,0,1])[q];
          add('highrise',x,z,v);
        }else{
          const v=(first+q*(side===1?2:3))%5;
          add('townhouse',x,z+(rand()-.5)*.28,v);
        }
      }
      const edge=cz+side*(d/2-1.06);
      for(const e of [-1,1]){
        const px=cx+e*(w/2-1.08);
        add('lamp',px,edge);
        tree(cx+e*(w/2-6.5),edge,pick([.48,.52,.56]),true);
      }
      if(rand()<.58)add('bench',cx-3.8,edge,0,side>0?0:Math.PI);
      else add('bush',cx-3.76,edge,1,0,.59);
      if(rand()<.66)add('lamp',cx+2.95,edge);
      if((i+3*j+side)%3===0 || central&&j===-1&&side===1)
        add('litter',cx+(side>0?.93:-.87),edge);
      // Cars stay clear of the crossings. Some were left across a lane.
      const zStreet=side<0?j:j+1;
      if(Math.abs(zStreet)<m&&(rand()<.56||central)){
        const entry=i===0&&j===-1&&side===1;
        const stranded=rand()<.19||entry;
        const gap=stranded?2.08:1.33;
        const pos=cx+pick([-6,-3,3,6]),color=pick([0,1,2]);
        add('car',entry?13.25:pos,edge+side*(1.06+gap),entry?0:color,
          stranded?half-.46:side*half);
      }
      const xStreet=side<0?i:i+1;
      if(Math.abs(xStreet)<n&&rand()<.53)
        add('car',cx+side*(w/2+1.35),cz+pick([-2,0,2]),pick([0,1,2]),side<0?0:Math.PI);
    }
  }
  for(let i=1-n;i<n;i++)for(let j=1-m;j<m;j++)
    junctions.push({x:i*pitchX,z:j*pitchZ,u:lane(i),v:lane(j),seed:12033+i*19+j});
  const plan={rx,rz,pitchX,pitchZ,walk,items,blocks,junctions};
  plans.set(key,plan);
  return plan;
}

export function urbanPlaces(city,id){return survey(city,id).items}

export function paintStreets(g,city,id){
  const {rx,rz,pitchX,pitchZ,walk,blocks,junctions}=survey(city,id);
  const t=g.getTransform(),ppm=Math.abs(t.a);
  const xMin=-t.e/t.a,xMax=xMin+g.canvas.width/t.a;
  const zMin=-t.f/t.d,zMax=zMin+g.canvas.height/t.d;
  const visible=(x,z,w,d)=>x+w>=xMin&&x<=xMax&&z+d>=zMin&&z<=zMax;
  const fine=ppm>6;
  function rect(x,z,w,d,col,r=0){
    g.fillStyle=col;
    if(!r||!g.roundRect)g.fillRect(x,z,w,d);
    else {g.beginPath();g.roundRect(x,z,w,d,r);g.fill();}
  }
  g.save();
  rect(-rx,-rz,rx*2,rz*2,city?'#687276':'#82867d');
  for(const {a,b,w,d,park,shade,seed,roots} of blocks){
    if(!visible(a-.3,b-.3,w+.6,d+.6))continue;
    rect(a-.13,b-.13,w+.26,d+.26,'#474c49',1.7);
    rect(a,b,w,d,'#e6d8b9',1.56);
    rect(a+.22,b+.22,w-.44,d-.44,city?'#bfb8a8':'#c7bca6',1.4);
    rect(a+walk,b+walk,w-walk*2,d-walk*2,park?'#89a74d':shade,.66);
    if(park){
      rect(a+walk,b+d/2-.79,w-walk*2,1.58,'#dcbe88');
      rect(a+w/2-.79,b+walk,1.58,d-walk*2,'#dcbe88');
    }
    if(fine){
      for(let x=a+1.65;x<a+w-1;x+=1.59)for(const z of [b+.22,b+d-walk])rect(x,z,.044,walk-.22,'#645f4d62');
      for(let z=b+1.65;z<b+d-1;z+=1.59)for(const x of [a+.22,a+w-walk])rect(x,z,walk-.22,.044,'#645f4d62');
    }
    for(const [x,z] of roots){
      rect(x-.68,z-.68,1.36,1.36,'#666355',.15);
      rect(x-.52,z-.52,1.04,1.04,'#715938',.13);
    }
  }
  for(const {x,z,u,v,seed} of junctions){
    if(!visible(x-pitchX,z-pitchZ,2*pitchX,2*pitchZ))continue;
    const random=rng(seed);
    g.save();g.translate(x,z);
    for(let i=0;i<4;i++){
      if(i)g.rotate(half);
      const width=i%2?v:u,start=i%2?u:v;
      const end=i%2?(Math.abs(x-(i===1?pitchX:-pitchX))>=rx-.01?pitchX:pitchX/2)
                    :(Math.abs(z+(i===0?pitchZ:-pitchZ))>=rz-.01?pitchZ:pitchZ/2);
      const p=start+3.64;
      if(city)for(const dx of [-.17,.08])rect(dx,p,.095,end-p,'#e8b859e0');
      else for(let q=p;q<end;q+=3.3)rect(-.066,q,.132,Math.min(1.73,end-q),'#fff4c4be');
      if(ppm>2){
        for(const dx of [-width+.42,width-.52])rect(dx,p,.1,end-p,'#efeaca88');
        for(let q=.54-width;q<width-.54;q+=.71)
          rect(q,start+1,.34,1.35+random()*.16,random()<.17?'#fff6cf55':'#fff3d3bc');
        rect(.38-width,start+3.1,width-.66,.172,'#fff7d5b3');
        rect(width-.94,start+3.91,.56,.33,'#494e49');
      }
      if(!fine)continue;
      // Ruts, a patched trench and potholes wear into the lane markings.
      for(const offset of [-1.98,-.82,.82,1.98])
        rect(offset-.15,start+.1,.33,end-start-.1,'#4241390c');
      if((seed+i)%3===0){
        const q=width*.34,r=start+5.1;
        rect(q-.79,r,1.68,1.39,'#36372e38',.44);
        rect(q-.75,r+.07,1.53,1.25,'#454a492a',.39);
        rect(q-.49,r+.79,1.25,.74,'#3c403531',.24);
      }
      if(i===1||i===2)rect(-width+.32,start+8,1.86,.55,'#514a3b25',.04);
      for(let j=0;j<45;j++){
        const q=(random()-.5)*width*1.8,r=random()*(end-.24);
        rect(q,r,.035+random()*.163,.045+random()*.141,j%2?'#3e302230':'#ffeeb829');
      }
      let q=(random()-.5)*width*1.1,r=start+2+random()*4;
      g.beginPath();g.moveTo(q,r);
      for(let j=0;j<7;j++){q+=random()*.72-.36;r+=random()*.52;g.lineTo(q,r)}
      g.strokeStyle='#37383384';g.lineWidth=.054;g.stroke();
      for(let j=0;j<7;j++)rect(width-.6-random(),start+6+random()*1.32,.26,.16,j%3?'#916e409c':'#ffefcaac');
    }
    g.restore();
  }
  g.restore();
}
