// Camp's own loading bay: the one place a crew always parks beside the log
// rack, and where a truck leaves for places too far to draw.
const {PI}=Math;
export const yard={x:1,z:-17.5,yaw:PI/2};
export const rack={x:.6,z:-22.3,yaw:0};
export const ends={out:{x:32,z:8,yaw:0}};
// The stacks and the pickup, as half widths and half depths.
export const bulk={camp:[3.3,1.1],woods:[1.53,1.1],pickup:[1,2.5]};
// How far behind the pickup's middle logs wait in the woods.
export const BEHIND=6.5;
