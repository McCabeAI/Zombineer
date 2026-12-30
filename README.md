# Zombineer

Step 1 is a playable camera and environment study. The camp and rural town share a continuous river valley. Choose **Town** to see the general store, two barns with empty pens, damaged orchards and abandoned fields. There is no population, progression, building placement, combat or saved game in this layer.

## Play offline

Download [index.html](./index.html) using the **Download raw file** button on GitHub. Open the downloaded file in a desktop browser. GitHub's file viewer shows the source. The game includes Three.js, its license, the styles and all scenery in this one file. It runs offline without a server, an account in the game or other downloads.

## Rebuild

Use Node 22 or later. Edit the modules in `src/`, the page in `src/shell.html` or `style.css`. From the repository root run

```sh
npm ci
npm run build
npm test
```

Commit the regenerated `index.html` alongside any source changes. The tests compare the checked-in file with a fresh build.

## Controls

Drag to pan. Pinch to zoom about the two-finger midpoint. A double tap zooms toward a specific point. Mouse drag, scroll, arrow keys and plus/minus work on desktop. Camp, Valley and Town move the camera to three views. The corresponding shortcuts are 1, 2 and 3. Tapping the same destination again resets its framing.

## How the world works

- `src/valley.js` owns the landmarks, paths, bank equations and deterministic 32 m vegetation chunks. The camera can leave the authored area in any direction. Eviction removes cached scenery, never the seed. A future mutable town needs a separate persistent store for player changes.
- The field and orchard layouts stay fixed as the camera moves. Add `?growth=6` or `?growth=9` to the page URL to compare the same terrain with different produce. These are seeded scenery previews. There is no running clock or harvest mechanic.
- `src/kit.js` bakes procedural solids into indexed Three.js geometry. The homes, farm, waterworks and grove modules own the models. Local +Y points up and +Z faces the camera.
- `src/world.js` streams visible chunks and batches repeated models in a Three.js orthographic scene. `src/surface.js` shades the ground, river and trails. Three levels of mesh detail limit work at regional scale.
- `src/bake.js` projects the same models into a depth buffer on browsers without accelerated WebGL 2. `src/canvas.js` caches the projected artwork while rotors and smoke move independently. This path can differ in shading, occlusion and water detail.
- `src/camera.js` owns input and the ground projection shared by both render paths. `?stats` shows local diagnostics. Use `?canvas&stats` or `?gpu&stats` to compare rendering paths where available.

## Review

The automated tests cover mesh validity, dry placement of camp props, chunk eviction, focal zoom and regional framing. Browser checks included 390 × 844 and 844 × 390 viewports, a desktop viewport, drag, zoom, camera shortcuts, and returning after travel. The test browser had slow software graphics and uneven frame pacing on long moves. Physical iPhone performance and the feel of native multi-touch are still open.
