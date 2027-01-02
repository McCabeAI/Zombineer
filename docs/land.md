# The land

`src/land.js` gives the natural height of any spot on the map in metres: `land(x, z)`. It is worked out from the same masks that paint the map, so it is never saved. What the player digs or piles comes on top of it.

- **Levels:** the sea is zero. The river falls from 96 m in the north to the sea, level through each lake (`waterLevel`).
- **Hills** are worn flat along roads. Towns, yards and buildings stand on level pads.
- **Changed ground:** `lay.js` adds the cut and fill from the world save, or from a worksite that is open. Use `lay(world, x, z)` for the ground as it is now, `changeAt` for the difference alone and `footing` for where a foot or wheel rests, which on a bridge is the deck.
- **Decks:** `decks.js` gives the height of the road on a bridge or the dam. Whatever drives or walks there stands on that.
- **Steep roads:** the pass at (-31200, -15800) is cut and banked so it climbs 8% at most (`notch` in `land.js`).
- **Worksites** keep dirt as a difference from the natural height, so the digging code is the same on a slope and on the flat. `groundAt(x, z)` gives the lie of the land round a site.

## Worksites anywhere

`src/sites.js` looks after every dig. Iron Ridge keeps its own worksite with the machines that stand there. Any other drawing is a *project*: one or more *stations*, each a 20 m worksite, worked through one after another by the same people. The town's list, the editor and the main loop talk to `crew`, whichever site has the job.

- A station is as far as people reach from one place. `survey()` cuts a drawing into stations.
- `waysFor()` finds where somebody can walk in from. Ground with no way in can't be worked.
- `src/digger-trips.js` decides where the excavator can stand, how long its drive is and how it crawls from spot to spot. It is chosen only when the drive and the work together beat shovels. It is in the way of every other dig.

## Hauling dirt away

- A hole with no room beside it for the dirt is loaded into the dump truck, so that the excavator can still dig all of it. `rigFor` in `src/sites.js` tries piles beside the dig first and the truck after that. Nobody digs by hand where the excavator fits.
- `src/hauler.js` is the one dump truck away from Iron Ridge. `lay()` picks a place to stand for every spot the excavator digs from, and up to four heaps, and proves each drive before the job is offered. At work it finds its drives again from where it really is, with the heaps as they have grown.
- Two people take a machine each. One person alone folds the arm, climbs out, drives the load away and comes back. `src/staffing.js` counts that time.
- Where the excavator can't work, `sites.kept` holds the reason (`camp`, `stand`, `dirt` or `truck`) and its minutes, and the editor says both.
- The truck drives itself in from the edge of the view before somebody walks over to it. The pickup's bed and the bulldozer don't move dirt away from Iron Ridge.
- `tests/hauler.test.js` runs whole jobs, with a check that nothing overlaps.

## Clearing trees

- A dig drawn over wild trees starts with a clearing station, `{clear:{trees,by,stacks,rig,minutes,adds}}`, ahead of the digging ones. `src/sites.js` (`withClearing`) works out which trees are in the way of the hole, the piles, the machines and the way in, and only those come down.
- With the bulldozer able to come, it pushes the trees over (`by:'dozer'`) and the excavator comes in afterwards. Without it, the excavator comes first and pushes them over with its arm (`by:'arm'`, see `src/rover.js`), then starts to dig. Where no machine is coming, people chop them (`by:'axes'`).
- `src/clearing.js` runs the job: push or chop, carry, stack. A tree is one thing to deal with: once down it is one log, with no stump or hole left, and the log goes on a stack outside the dig. `src/wood.js` keeps which trees are gone and where the logs are.
- `src/dozer-trips.js` is the bulldozer away from Iron Ridge: where it is and how long its drive takes. While it is away, Iron Ridge has none (`home.lent`).
- Planning can ask "what if these trees were gone" with `suppose()` in `src/wood.js`. Nothing is taken down by looking.
- The times (`TIME` in `src/clearing.js`) and the 4 mph drive are stand-ins. Rocks are not cleared, and trees at Camp stay with the tree crew.
- `checks/clear.mjs` runs random digs in the woods: `SEED=3 N=2 node checks/clear.mjs`, with `DOZER=0` for the excavator's arm, `TOOLS=shovels` for axes and `RELOAD=300` to close the game partway.

## Drawing

- `src/ground-mesh.js` draws the land in sheets, finer up close. `src/dug-render.js` draws changed ground over it in 16 m tiles and opens a hole in the sheet below.
- `src/hillshade.js` lights the slopes in the flat map used for very wide views. `src/dug-map.js` draws digs and floods on it.

## Water

See [water.md](water.md), "Any worksite" and "Beyond a worksite".
