// Only convert at the display boundary. World positions, speeds and mass
// keep their original precision for routing, collisions and soil transfers.
const foot=.3048,mile=5280*foot,pound=.45359237;
const whole=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
export const feet=metres=>metres/foot;
export const miles=metres=>whole.format(metres/mile)+' mi';
export const feetLeft=metres=>whole.format(Math.ceil(feet(metres)))+' ft left';
export const depthLabel=metres=>feet(metres).toFixed(2)+' ft';
export const mph=kph=>Math.round(kph*1000/mile);
export const speedLabel=mps=>mph(Math.abs(mps)*3.6)+' mph';
export const pounds=kg=>whole.format(kg/pound)+' lb';
export function bladeLoad(tonnes){
 const tons=tonnes*1000/pound/2000;
 if(tons<1)return pounds(tonnes*1000);
 const amount=tons.toFixed(1);
 return amount==='1.0'?'1 ton':amount+' tons';
}

// Choose an actual round US distance, then size the bar to that distance.
const bars=[
 ...[50,25,20,10,5,2,1,.5].map(n=>({label:n+' mi',length:n*mile})),
 ...[2000,1000,500,250,100,50,25,20,10,5,2,1,.5,.25].map(n=>({label:(n<1?n:whole.format(n))+' ft',length:n*foot}))
];
export function scaleBar(zoom,width){
 const max=Math.min(width*.21,94);
 const bar=bars.find(b=>b.length*zoom<=max)??bars.at(-1);
 return {label:bar.label,width:bar.length*zoom};
}
