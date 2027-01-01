# Phone physics test

A standalone page, separate from the game. It runs the same machine trials in Rapier and Bounce, then grows a crowd until the phone drops below about 30 frames a second. Results and the engine choice are in [docs/physics-engine.md](../../docs/physics-engine.md).

```sh
npm install
npm run vendor                  # puts the libraries in vendor/
node compare.mjs rapier         # the trials without drawing
node compare.mjs bounce
npx esbuild --servedir=.        # open the page; add ?quick for a short run
```

- `engines.js`: one interface over both engines
- `world.js`: ground, digging, the tracked machine and the trials
- `crowd.js`: solid walkers (full physics bodies) and light walkers (a simple grid)
- `view.js`, `main.js`, `index.html`: drawing, timing and the page
