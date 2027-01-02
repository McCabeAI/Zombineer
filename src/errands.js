// Simple jobs around Camp, as places to stand and things to do there. All
// stand-ins: they show who goes where, not how water, food or repairs will
// work in the end.
const well={x:7.8,z:7},tank={x:-.55,z:1},garden={x:-3,z:-8.6},bonnet={x:3.2,z:-17.5};
const at=(...list)=>list.map(([x,z])=>({x,z}));
export const errands={
 water:[{kind:'draw',places:at([6.2,5.9],[9.2,5.9],[6.2,7.9],[8.1,8.8],[10.5,7]),face:well,seconds:5,pose:'reach'},
  {kind:'pour',places:at([.45,-1],[-1.05,-1.5],[1.95,-.5],[-.75,3.4]),face:tank,seconds:4,pose:'reach'}],
 garden:[{kind:'row',places:at([-2.9,-12],[-1.4,-11.5],[-5.4,-6],[1.6,-7],[-.4,-11.5],[-7.6,-10]),face:garden,seconds:14,pose:'dig'},
  {kind:'row',places:at([-4.4,-5.5],[-.4,-11.5],[-2.4,-5],[1.6,-7],[-2.9,-12],[-7.6,-10]),face:garden,seconds:14,pose:'dig'}],
 fix:[{kind:'mend',places:at([4.3,-17.5],[4.3,-16.6],[2.7,-19.1],[2.7,-15.8]),face:bonnet,seconds:5,pose:'reach'}]};
