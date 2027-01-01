import {BOOM,STICK,TOOTH_Y,TOOTH_Z} from './digger-parts.js';
import {BUCKET_KG} from './soil.js';
export {diggerModels} from './digger-parts.js';

export const TRACK_YAW=-1.2;
const offset=.344,shoulder=[1.85,.96];
const pitch=(a,b)=>Math.atan2(a[0]-b[0],b[1]-a[1]);
// Positions in the vertical plane of the arm are [elevation, forward].
function pin([y,z],angle,h,r){
 const c=Math.cos(angle),s=Math.sin(angle);
 return [y+c*h-s*r,z+s*h+c*r];
}

export function createDigger(x,z){
 const parts=[];
 function part(name,w=0,d=0){
  const p={type:'dig'+name,variant:0,x,z,lift:0,yaw:0,pitch:0,pivot:0,scale:1,depth:z,footprint:[w,d,0]};
  parts.push(p);
  return p;
 }
 const tracks=part('Tracks',2.06,2.69),cab=part('Cab');
 tracks.yaw=TRACK_YAW;
 cab.depth=z+.01;
 const boom=part('Boom',.58,2.28),stick=part('Stick',.52,1.75);
 const bucket=part('Bucket',.952,.91),load=part('Load');
 const lifts=[-1,1].map(side=>({side,barrel:part('Lift'),rod:part('Ram')}));
 const reach=[part('Reach'),part('Slide')],curlRam=[part('Curl'),part('Link')];
 function pose({yaw,radius,height,curl,kg=0}){
  // The cab shares a bearing with the offset boom. Aim the tooth at
  // the tapped point, then solve backwards from the wrist to the elbow.
  const az=yaw-Math.asin(offset/radius),s=Math.sin(az),c=Math.cos(az);
  const tooth=[height,Math.sqrt(radius*radius-offset*offset)];
  const tilt=-1.05+1.72*curl;
  const wrist=pin(tooth,tilt,-TOOTH_Y,-TOOTH_Z);
  const gap=Math.hypot(wrist[0]-shoulder[0],wrist[1]-shoulder[1]);
  const cosine=(gap*gap+BOOM*BOOM-STICK*STICK)/(2*BOOM*gap);
  const rise=pitch(shoulder,wrist)-Math.acos(Math.min(1,Math.max(-1,cosine)));
  const elbow=pin(shoulder,rise,0,BOOM),drop=pitch(elbow,wrist);
  function set(p,[y,r],angle,order,side=0){
   p.x=x+r*s+(offset+side)*c;
   p.z=z+r*c-(offset+side)*s;
   p.lift=y;p.yaw=az;p.pitch=angle;
   p.depth=z+order;
  }
  // Keep the tracks planted. The software view paints a rearward arm
  // behind the cab, including when the boom folds back over the roof.
  cab.yaw=az;
  const front=c>s?1:-1,outer=c>0?1:-1;
  set(boom,shoulder,rise,front);
  set(stick,elbow,drop,2*outer);
  set(bucket,wrist,tilt,3*outer);
  set(load,pin(wrist,tilt,-.394,-.272),tilt,3*outer+.01);
  load.scale=Math.cbrt(kg/BUCKET_KG);
  boom.footprint[2]=(elbow[1]-shoulder[1])/2;
  stick.footprint[2]=(wrist[1]-elbow[1])/2;
  bucket.footprint[2]=(tooth[1]-wrist[1])/2;
  // The chrome rods slide into fixed-size sleeves. Both ends stay
  // pinned to their own casting even while the bucket is rotating.
  function ram(barrel,rod,a,b,order,side=0){
   const angle=pitch(a,b);
   set(rod,b,angle,order,side);
   set(barrel,a,angle,order+.001,side);
  }
  for(const {side,barrel,rod} of lifts)
   ram(barrel,rod,[1.45,1.81],pin(shoulder,rise,.533,2.72),front+.15*(c-side*s),.351*side);
  ram(...reach,pin(shoulder,rise,.97,2.22),pin(elbow,drop,0,-.59),front+.21);
  ram(...curlRam,pin(elbow,drop,.391,2.119),pin(wrist,tilt,-.074,.481),2*outer+.21);
 }
 pose({yaw:TRACK_YAW,radius:4.6,height:.18,curl:.27,kg:0});
 return {parts,pose};
}
