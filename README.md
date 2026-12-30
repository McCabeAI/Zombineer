# Zombineer

Step 1 is a playable camera and environment study. The camp, footpath and developed example town sit in the same coordinate system. The town is a scale reference. There is no population, progression, building placement, combat or saved game in this layer.

## Run locally

Use Node 22 or later. Run `npm ci`, `npm test` and `npm run build`. Serve `dist/` over HTTP, for example with `python3 -m http.server 8080 --directory dist`. Open [the local game](http://localhost:8080/). The build bundles Three.js locally and makes no runtime asset requests to external services.

## Controls

Drag to pan. Pinch to zoom about the two-finger midpoint. A double tap zooms toward a specific point. Mouse drag, scroll, arrow keys and plus/minus work on desktop. Camp, Valley and Town move the camera to three views. The corresponding shortcuts are 1, 2 and 3. Tapping the same destination again resets its framing.

## How the world works

- `src/valley.js` owns the landmarks, paths, bank equations and deterministic 32 m vegetation chunks. The camera can leave the authored area in any direction. Eviction removes cached scenery, never the seed. A future mutable town needs a separate persistent store for player changes.
- `src/kit.js` bakes procedural solids into indexed Three.js geometry. The homes, farm, waterworks and grove modules own the models. Local +Y points up and +Z faces the camera.
- `src/world.js` streams visible chunks and batches repeated models in a Three.js orthographic scene. `src/surface.js` shades the ground, river and trails. Three levels of mesh detail limit work at regional scale.
- `src/bake.js` projects the same models into a depth buffer on browsers without accelerated WebGL 2. `src/canvas.js` caches the projected artwork while rotors and smoke move independently. This path can differ in shading, occlusion and water detail.
- `src/camera.js` owns input and the ground projection shared by both render paths. `?stats` shows local diagnostics. Use `?canvas&stats` or `?gpu&stats` to compare rendering paths where available.

## Review

The automated tests cover mesh validity, dry placement of camp props, chunk eviction, focal zoom and regional framing. Browser checks included 390 × 844 and 844 × 390 viewports, a desktop viewport, drag, zoom, camera shortcuts, and returning after travel. The test browser had slow software graphics and uneven frame pacing on long moves. Physical iPhone performance and the feel of native multi-touch are still open.
