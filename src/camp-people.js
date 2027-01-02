import {RATES} from './town.js';

// Camp's people, in the words the town's list uses. See tree-crew.js.
export const campPeople=c=>({get logs(){return c.logs},get most(){return c.most},get held(){return c.held},
 muster(ids){c.keep(RATES.full);c.muster(ids)},staff(ids){for(const id of ids)c.task(id,'wood')},errand:c.task,leave:id=>c.task(id,'out'),
 arrive:c.arrive,spend:c.spend,equip:c.equip,advance:c.advance,busyElsewhere:id=>!c.begun(id)});
