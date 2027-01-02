// How fast people get about, in metres a second: an easy jog, so the walk to a
// car doesn't drag. Everyone moves at these, wherever they are. One with a log
// takes longer; see tree-crew.js.
export const WALK=2.8,PATH=3.1;
// Radians of a stride per metre, so feet land where the ground is.
export const STRIDE=3.4;
// With weight on the shoulder nobody jogs. Somebody walks at about 3 mph with
// nothing much, under 2 with 130 pounds and barely 1 with 200. This is that
// pace as a share of WALK. A provisional curve, close to army load trials.
export const CARRY=kg=>Math.max(.35,1.3*(1-kg/160))/WALK;
