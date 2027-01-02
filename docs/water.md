# Water

A standalone test, not wired into the game yet. Build it with `node trials/water/build.mjs`, then open `water-test.html`. Add `?stats` for frame times and save size. `tests/water.test.js` covers the rules below.

## Three levels of detail

1. **In view: `src/water.js`.** Shallow water on the same 0.25 m nodes as the dirt. It reads one height array in metres and never changes it. Call `disturbed()` after dirt moves. Only 2 m blocks near water are worked on. Water is moved, never made or lost, and leaves only through the exits you name.
2. **Out of view: `src/water-away.js`.** The same solver runs until the place settles, then it sleeps. A sleeping place costs nothing, because its exits carry known shares of what comes in. It wakes when its dirt or its inflow changes. Slow, steady filling is skipped ahead at its measured rate.
3. **Between places: `src/river-network.js`.** Each reach of river is a line of 500 m stretches that fill and drain by depth. Low fields and reservoirs are basins with a lip. A change upstream arrives late and spread out.

An untouched place is not simulated at all while away. On a visit its river is drawn from the flow reaching it at that moment.

## Save

`src/water-save.js` writes `water/<tx>,<tz>` on the tiles described in [world-save.md](world-save.md). A tile is a `Uint16Array` of 8,192 values, 16 KB: depths in millimetres, then speeds packed two to a value. A tile is kept only if water there differs from the original river by more than 6 cm. The test also keeps the network in one small record, `river/state`.

## Iron Ridge

`src/ridge-water.js` runs the same solver on the worksite's own soil. It reads `soil.layers`, writes nothing back, and follows `soil.revision`. `src/water-render.js` draws it for both renderers.

- **Source (placeholder, not decided):** an old mine drain feeds a creek at about 1,600 US gallons a minute. It leaves by a pipe. Dirt over the exit pipe closes it. The drain never stops for anything the crew can build.
- **Lay of the land (placeholder):** `lie` gives the ground a slight natural shape that only the water reads, from 5 inches below level in a hollow to a foot above it round the outside. Water held back fills the hollow, spreads, and finds the low way round to the lower creek. With the pipe closed it fills the whole bowl and runs off over the low east side. It is not in the soil or the save, and it is too slight to see.
- **Size:** the water grid is 100 ft across, wider than the 66 ft the crew's soil covers, so land outside the circle behaves like land. Water that leaves that square counts as run off (`soaked` in the code and saves).
- **Books:** `audit()` gives what came in, stands here, went down the pipe and ran off. They must agree to a litre (`tests/ridge-water.test.js`).
- **Bed:** the creek bed belongs to the original map. It is added to `cut` after loading and taken off before saving, so untouched ground stores nothing and older saves gain the creek.
- **Clock:** water uses the site's clock, on or off screen, with or without a job. A slow phone spends at most 6 ms a frame on it and owes the rest. Once the levels stop changing it sleeps until dirt moves.
- **Saves:** `water/<tx>,<tz>` tiles for depth and speed, and `thing/iron-ridge-water` for the totals.

## Any worksite

`src/site-water.js` makes the same kind of water for a worksite anywhere on the map (`createSiteWater({x,z})`). The window is 201 nodes, 50 m, round the 20 m of soil.

- **Land:** `land.js`, with the crew's digging and filling on top. The water that the map draws there is already standing in it.
- **Untouched:** nothing is worked out and nothing is saved until dirt moves where water is, or next to it.
- **Rivers:** held at the map's level where they cross the window's edge, so they find their own flow. Held back, they keep coming, less and less above a metre of rise. Cut off, they drain away downstream. Lakes and sea hold their level at the edge. Dry edges let water run off.
- **Accuracy:** an undisturbed river stays within a centimetre on average. Some shallow nodes along the banks sit a few centimetres off.
- **Saves:** `water/<tx>,<tz>@<site>` tiles, kept where water is 2 cm from the map's, and `thing/site-water@<site>`. Each window keeps its own.
- **Drawing:** the main map must leave a hole `span` metres square at the site, and the water's heights are from the land at its middle (`datum`).

## Not modelled

Dirt does not wash away, water does not soak in or dry up inside the site, and nothing floats or is pushed by the current. Dirt put underwater stays where it lands.
- **Held flow:** parts of a river whose level and flow stay the same are left to run as they are, and only what changes is worked out (`lull` in `src/water.js`). Nothing is lost: what crosses a held part is still added up.

## Beyond a worksite

`src/waters.js` runs all of it. Digs within 80 m of each other share one window of 0.25 m nodes, so a ditch dug from several spots runs as one.

When a change reaches the edge of that window, a wide one is made round it: 320 m across on 1 m nodes. The finer window is cut out of it. What crosses between them is worked out at every step, and what one loses the other gains (`trade` in `src/site-water.js`), so a river held back rises upstream and runs dry downstream without a step. All of them go forward together and go to sleep together. Beyond the wide window the river is the map's own.
