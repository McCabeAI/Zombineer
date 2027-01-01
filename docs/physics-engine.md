# 3D physics engine: Rapier

Chosen 2027-01-01 from a side-by-side test, then confirmed the same day on an iPhone 17 Pro.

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

## On an iPhone 17 Pro

Run by Kevin on 2027-01-01, iOS 27.2.1, inside the Claude app. The screen topped out at 60 frames a second. "Work" is the time our code took per frame, out of about 16.7 ms. It leaves out the graphics chip's own time.

| Test | Rapier | Bounce |
| --- | --- | --- |
| Machine trials | All passed, 60 fps | Stack and ground trials failed, 60 fps |
| 400 solid zombies | 60 fps, 5.4 ms work | 50 fps, 15.7 ms work |
| 700 solid zombies | 60 fps, 5.2 ms work | 12 fps, 77 ms work |
| 1,500 solid zombies, the most tested | 60 fps, 6.8 ms work | Not reached |

Light zombies, with Rapier running the machine: 6,000, the most tested, at 60 fps with 4.0 ms work.

Heat test, 100 solid and 700 light zombies for 5 minutes: 60 fps in every minute, with no slowdown.

The proposed bar for staying in the browser was 30 fps with 200 solid zombies, and with 1,000 light ones in a separate run. This phone passed both without reaching its limit.

## What is not proven

- Older or cheaper phones. The iPhone 17 Pro is a fast phone, so this says little about them.
- Sessions longer than 5 minutes, heavier crowds over time, and memory use.
- Speed with the full town and final characters. The test draws stand-ins, 170 trees and plain ground.
- Identical results between different devices. Only repeat runs on one computer were checked.
