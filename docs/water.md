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

- **Source (placeholder, not decided):** an old mine drain feeds a creek at about 950 US gallons a minute. It leaves by a pipe. Water that spills over the site soaks into the grass where the bare earth ends. Dirt over the exit pipe closes it, and water standing 2.5 ft above the original ground stops the drain.
- **Books:** `audit()` gives what came in, stands here, went down the pipe and soaked away. They must agree to a litre (`tests/ridge-water.test.js`).
- **Bed:** the creek bed belongs to the original map. It is added to `cut` after loading and taken off before saving, so untouched ground stores nothing and older saves gain the creek.
- **Clock:** water uses the site's clock, on or off screen, with or without a job. A slow phone spends at most 6 ms a frame on it and owes the rest. Once the levels stop changing it sleeps until dirt moves.
- **Saves:** `water/<tx>,<tz>` tiles for depth and speed, and `thing/iron-ridge-water` for the totals.

Other rivers are still painted on flat land and need a real bed and slope first.

## Not modelled

Dirt does not wash away, water does not soak in or dry up inside the site, and nothing floats or is pushed by the current. Dirt put underwater stays where it lands.
