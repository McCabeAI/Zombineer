# 3D physics engine: Rapier

Chosen 2027-01-01 from a side-by-side test. Kevin's iPhone still has to confirm the speed.

Package: `@dimforge/rapier3d-simd-compat` 0.21.0 (Apache-2.0). The other candidate was `@perplexdotgg/bounce` 1.10.0 (MIT).

Both engines ran the same ground, machine and crowd code from [experiments/phone-physics](../experiments/phone-physics). Times are from a cloud server in Node, so compare them with each other and not with a phone.

| | Rapier | Bounce |
| --- | --- | --- |
| Climb a 7 ft pile | Yes | Yes |
| Stuck in a 6 ft ditch, full throttle | Yes | Yes |
| Tip over an edge | Yes | Tips, then falls through the ground |
| Five stacked cars stay put for 11 seconds | Yes, no movement | Shifts up to 4 ft |
| 20 dozer shells dropped at ditch edges | 0 fall through | 17 fall through |
| Same run twice gives the same result | Yes | No |
| Four machines' worth of trials, per step | 0.4 ms | 2.2 ms |
| 400 solid walkers, per step | 2.5 ms | 51 ms |
| Rebuild one dug 16 m tile | about 0.5 ms | 3.7 ms |
| File size (compressed) | 4.6 MB (1.6 MB) | 0.3 MB (0.07 MB) |
| Page security setting it needs | `wasm-unsafe-eval` | `unsafe-eval`, which is broader |

Other problems found in Bounce 1.10.0:

- A body made of several parts gets its balance point from a plain average of the parts, without weighing them. That would be wrong for machines players build.
- The closest-hit ray can return a farther body, and rays give no slope on height maps.
- There is no setting to keep a body upright. The test stands walkers up before each step.

`engines.js` works around the last two. The test machine uses parts of equal volume so the first does not affect the comparison.

## What is not proven

- Speed, heat and memory on a real iPhone.
- Speed beside the full town. The test draws stand-ins, 170 trees and plain ground.
- Identical results between different devices. Only repeat runs on one computer were checked.
