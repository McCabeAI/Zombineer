// Where people ride in and on vehicles. side and along are metres from the
// middle of the vehicle, door is which side of the cab they use, and logs is
// the most cargo that leaves a place in the bed free. Anything that carries
// people can add a line here. People in a bed climb over the tailgate.
export const PERSON_KG=80;
export const seats={pickup:{payload:700,floor:1.25,tailgate:-3.06,places:[
 {cab:true,side:.42,along:.45,door:1},{cab:true,side:-.42,along:.45,door:-1},
 {side:.47,along:-.62,logs:2},{side:.47,along:-1.72,logs:2},{side:-.47,along:-.62,logs:0},{side:-.47,along:-1.72,logs:0}]}};
// Nobody climbs over somebody sitting nearer the tailgate.
export const hemmed=(type,i,taken)=>{const {places}=seats[type],p=places[i];return !p.cab&&taken.some(j=>!places[j].cab&&places[j].side===p.side&&places[j].along<p.along)};
// Places free for one more person, in the order people take them.
export function freeSeats(type,{taken=[],logs=0,kg=0}={}){
 const {payload,places}=seats[type];
 if(kg+(taken.length+1)*PERSON_KG>payload)return [];
 return places.map((p,i)=>({...p,i})).filter(p=>!taken.includes(p.i)&&!hemmed(type,p.i,taken)&&(p.cab||logs<=p.logs));
}
