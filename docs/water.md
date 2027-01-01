# Water

A standalone test, not wired into the game yet. Build it with `node trials/water/build.mjs`, then open `water-test.html`. Add `?stats` for frame times and save size. `tests/water.test.js` covers the rules below.

## Three levels of detail

1. **In view: `src/water.js`.** Shallow water on the same 0.25 m nodes as the dirt. It reads one height array in metres and never changes it. Call `disturbed()` after dirt moves. Only 2 m blocks near water are worked on. Water is moved, never made or lost, and leaves only through the exits you name.
2. **Out of view: `src/water-away.js`.** The same solver runs until the place settles, then it sleeps. A sleeping place costs nothing, because its exits carry known shares of what comes in. It wakes when its dirt or its inflow changes. Slow, steady filling is skipped ahead at its measured rate.
3. **Between places: `src/river-network.js`.** Each reach of river is a line of 500 m stretches that fill and drain by depth. Low fields and reservoirs are basins with a lip. A change upstream arrives late and spread out.

An untouched place is not simulated at all while away. On a visit its river is drawn from the flow reaching it at that moment.

## Save

`src/water-save.js` writes `water/<tx>,<tz>` on the tiles described in [world-save.md](world-save.md). A tile is a `Uint16Array` of 8,192 values, 16 KB: depths in millimetres, then speeds packed two to a value. A tile is kept only if water there differs from the original river by more than 6 cm. The test also keeps the network in one small record, `river/state`.

## Joining the real ground

- Pass the live surface height (original + fill - cut) as `ground`, and call `disturbed()` when `soil.revision` changes.
- The game's rivers are painted on flat land today. They need a real bed and a slope before water can run in them.
- The network needs the real river's reaches. In the test only the 2 and 43 mile distances resemble the map; widths, slopes, flows, the farm and the mill are made up.

## Not modelled

Dirt does not wash away, water does not soak in or dry up, and nothing floats or is pushed by the current. Dirt put underwater stays where it lands.
