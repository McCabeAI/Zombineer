import {RATES} from './town.js';
import {errands} from './errands.js';
import {SITE} from './tree-crew.js';

// Camp's people, in the words the town's list uses. See tree-crew.js.
const spot=job=>errands[job]?.[0].places[0]??SITE;
export const campPeople=c=>({get logs(){return c.logs},get most(){return c.most},get held(){return c.held},
 muster(ids){c.keep(RATES.full);c.muster(ids)},staff(ids){for(const id of ids)c.task(id,'wood')},errand:c.task,leave:id=>c.task(id,'out'),
 arrive:c.arrive,giveBack:c.giveBack,reclaim:c.reclaim,lend:c.lend,spend:c.spend,equip:c.equip,advance:c.advance,
 // Whole metres, so the answer is the same however time is cut up.
 metres(id,job){const w=c.job.workers.find(w=>w.id===id);if(!w)return 0;const a=c.pose(w),b=spot(job);return Math.round(Math.hypot(a.x-b.x,a.z-b.z))},
 busyElsewhere:id=>!c.begun(id)});
