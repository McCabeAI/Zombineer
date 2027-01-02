# Zombineer

[Play the published Step 1 build](https://mccabeai.github.io/Zombineer/)

Start at a bend in the river. Tap **Region** to see the road to the coast. Tap a named place to visit it or double-tap open terrain to inspect the ground. Compare the open lots in **Briar**, the curved shopping street and residential lanes in **Millbank**, and the skyline in **Eastport**. Zoom out to see the edges of the neighborhoods. Public roads connect to other roads, including at the edge of each settlement. Short private paths still lead to individual homes and farm buildings. Ordinary towns have no guard towers.

This build tests scenery, scale and camera controls. The regional route is about 75 miles long. The map estimates three days on foot at 3.1 mph for eight hours a day, or four hours by truck at about 19 mph.

## Terrain editor

At Camp, choose **Terrain editor** to shape the ground. It works on the spot you are looking at, anywhere on the map. There are three tools. **Raise** brings ground up, **Lower** takes it down and **Smooth** evens it out. Pick a height or depth and drag one finger over the ground (at Iron Ridge, between the dashed rings). Use them in any order and on top of each other: every stroke goes into one plan. **Erase** trims a mark and the curved arrow undoes the last stroke. Pan with two fingers, pinch to zoom and tap the crosshair to recenter.

**Smooth** works both ways. Drag from one height to another and the crew takes down what is too high and fills what is too low, so the ground runs evenly between the two. It reads the heights you have already marked, so you can raise some ground and smooth it in the same plan. The arrow shows the height at each end.

Raised ground is solid blue on the plan and lowered ground is gold. The card shows the weight, the time and the tools before anything happens, and nothing moves until you tap **Start work**. No dirt is made. Dirt you lower goes into what you raise first, then loose piles are used, then the crew digs at the green **Dirt from here** spot, which you can move. Loose dirt leans at about 35 degrees. A raise of up to 2 feet may slope away at the sides like that. Taller ones stand steep, so they are packed firm and take longer. The bulldozer packs dirt by driving over each layer, and the excavator presses it with the bucket. With only shovels or bare hands, people stamp down each load as they go.

Away from Iron Ridge, people dig and carry with shovels, and ride there in the pickup when it can reach the spot. A drawing larger than they can reach from one place is cut into pieces and worked from one end to the other. The excavator is driven over when the drive and the digging together beat shovels and it has room to stand and swing. When the dirt doesn't fit beside the hole, the dump truck comes too and hauls it off, so the excavator digs all of it. The bulldozer comes to clear trees. If the excavator can't work there, the card says what keeps it away and how much time digging by hand adds. Hills, banks and river beds are real ground there too: see [the land](docs/land.md) and [the water](docs/water.md).

At Iron Ridge, drag the green handle well outside the dashed ring and a dump truck joins the job. When you raise ground it brings dirt from the heap across the mine road. When you lower ground it takes the dirt there, and it also does this when there is no room for a pile. The card lists the truck and its loads and adds the trips to the time. The heap shrinks and grows by exactly what the truck carries.

The crew tries the job on a copy of the ground first, once with each machine, and takes the quicker one. One person does the whole job. The bulldozer usually wins on raises of 1 or 2 feet, on holes to fill and on smoothed ground, and it finishes those alone. It pushes full loads in from a wide, shallow strip, packs each layer by driving over it, then sweeps spilled dirt back into the strip. On bigger steep shapes the operator walks to the excavator at the end to trim the edges. Narrow banks of 3 feet and nearly anything 5 feet high are quicker with the excavator alone. Long jobs warn you before you start.

Drag the green **Move pile** handle to choose another spot. After **New job**, mark the next cut and drag its handle onto the first mound until it says **Stack here**. Check the combined weight and footprint. Leave room for the pile to spread clear of the cut.

The estimate includes the weight, carrying distance and time to prepare the equipment. **All tools** lets the crew compare the excavator, shovels and hands. To test a shortage, choose **Shovels** or **No tools**. The two workers make smaller trips by hand. One operator handles the excavator. The trial uses provisional work rates and a separate equipment supply from the regional vehicle settings.

The speed button cycles through 4×, 12×, 48× and 1× playback. **Pause** holds the job. **Stop** finishes the current load. A large job may need several smaller cuts so each pile has room. The crew checks for loose soil that slides back into the cut. A new job keeps the previous terrain, and lowering an existing pile moves its soil before cutting the ground below.

The worksite is part of the game. The crew keeps digging while you look around the rest of the map, and the cuts and piles stay after you close and reopen it. They also show on the map at **Region → Mine**. Closing the game pauses the work, and it picks up from the last finished load. **Reset** asks first, then deletes every dig and pile there. Marks you have not started are lost when you leave. Saves live in this browser. Safari can clear them if you don't open the game for about a week.

## Work

Tap **Work** to see everything that needs doing, in the order it matters to you. Drag a job up or down to change its place. New ground work goes on top.

- People without a job take the next job on the list that needs someone. The list decides which jobs get people, and skill decides who goes, so a mechanic ends up on the pickup. Once every job has what it asks for, spare people all help.
- A job nobody is free for stays on the list and waits. It never pulls anybody off other work.
- **+** sends one more person and **−** sends one away. If nobody is free, **+** takes somebody from the lowest job that can spare one, and the list shows who left which job. **Undo** puts it back. A job that loses its last person to **+** waits at the bottom, and returns to its old place once somebody is free. One you empty with **−** comes off the list until you add it again.
- Jobs that keep a store full, like wood, have levels: three people at 20% full, one at 80%. Tap the job to change them. A full store lets everyone go until it drops to the high level.
- People finish the log or bucket in hand before they switch.
- The nearer of two people who would do about as well goes. When a job needs fewer, whoever is still on the way turns back first. **+** leaves a one-off job that is at least 80% done to finish, if another job can give somebody up.
- People going to Iron Ridge ride in the pickup when it is mended. Whichever of wood and the dig is higher on the list has first call on it. If the wood crew has it, the diggers wait, the crew brings it home and the diggers unload it. At Iron Ridge it drives in along the mine road and parks by the dig, and people get out one at a time. The last of them to go takes it home.
- If the ground is changed so that the parked pickup has no way out, it stays where it is, the game says it can’t get out, and its people walk home. The crew looks again when the ground changes. Once there is a way, "Bring the pickup home" is a job on the list.
- A job with the dump truck needs somebody to walk over and drive it, and the others fill it from the heap. The "Test: mend the pickup now" button on the Work screen is for testing only.

`src/roster.js` holds the matching rules and nothing else. `src/town.js` holds the people, the jobs and the list, `src/work-list.js` is the screen, `src/ridge-pickup.js` runs the pickup at Iron Ridge, and `src/work-board.js` joins them to the crews. The six people, their skills, the water, garden and pickup jobs, how fast stores run down and the trip to Iron Ridge are placeholders.

## Cutting wood

People on the wood job walk to the closest trees they can get a log out of, fell them and bring the logs back to the rack at Camp. A log counts only once it is at Camp.

Nobody sets off until the whole of what they are about to do is clear of everyone else, falling trees, the pickup, trunks and the stacks. They go around, or wait. `tests/crew-solid-check.js` reads what is drawn through whole jobs and fails if any two solid things share a space. The trees they may cut are listed in `src/crew-trees.js`, which a test compares with `choose()` in `src/tree-crew.js`.

The crew always uses the quickest way it has the tools for, travel included (`src/crew-choice.js`). Without a truck they carry each log home. With one, they work as a team around it. See below. A log weighs about 130 pounds from a middling tree and more from a big one (`CARRY` in `src/pace.js`), so carrying one is slow. Trees near the rack still go home by hand, log by log, and those more than about 50 feet off go by pickup. The pickup follows the Eastport route planner and driving motion at safe cruise. They use the pickup once somebody has mended it.

The pickup parks by whichever group of trees suits the job, at one of three spots in `src/camp-ways.js` with room to back in. People cut what is closest to it and load what is waiting before starting another tree. When the trees there run out it moves on and they go with it. Two can ride in the cab and the rest in the bed, as far as space and weight allow (`src/seats.js`). They climb over the tailgate, and nobody sits where a log lies. Back at Camp one person can hand logs down while another stacks them.

None of that is a fixed script. Each time somebody is free they price what they could do next in seconds and take the cheapest: cut another tree, load a waiting log, ride, walk, carry a log along, or move the pickup. `best`, `onFoot` and `riders` in `src/crew-choice.js` know nothing about trees, so other jobs and vehicles can use them.

Go anywhere else on the map and the work carries on. **See it**, inside the job, takes you to the people doing it. Everything is saved in this browser. Work pauses while the game is closed or in the background. Load and work rates are placeholders in `PACE` in `src/tree-crew.js`.

Any number of people from 1 to 12 can do the job, and `crew.staff(ids)` changes who they are at any moment. Newcomers come out of the cottage. Anybody called away finishes the tree or log in hand, walks back and is free. With nobody left, the goal, the logs and the truck stay as they are.

## Iron Ridge bulldozer

The crew drives the bulldozer when a job needs it. To do something by hand, tap **Drive bulldozer** in the terrain editor. It is unavailable while the crew is using it. Tap the survivor, the bulldozer, then the ground. On the flat it handles exactly like the **Dozer test** at the port. It rides the ground you dug: it tilts, slows on a pile and can get stuck in a pit that is deep and wide enough. A 7 foot cut about 14 feet wide will usually hold it. **Back up**, **Tow out**, or tap **Dig here** and cut the bank down. The bulldozer stays where you leave it after you exit or close the game. You can't dig or dump soil on the spot where it stands. Tap **Blade up** to lower it. **Blade push** levels the ground it drives over and carries the dirt ahead. **Blade cut** digs 6 inches as it goes. Dirt heaps up, spills round the ends and drops into ditches. A load slows the bulldozer and too much stops it. The blade lifts in reverse, and waits while the crew is digging.

### Wrecks with weight

This is a trial. Before you board the bulldozer, tap **Test: add wrecks** to put two wrecked cars and an overturned box truck on the worksite. **Test: clear wrecks** takes them away. The buttons are only for testing and stand in for finding wrecks on the map.

Every wreck is solid and has weight: 3,400 lb for a car and 13,000 lb for the truck. Those weights, and how hard each one drags, are trial values. The bulldozer shoves a car at close to its own speed and can only creep with the truck. Loose dirt gives under a wreck, gets squeezed aside and banks up in front of it. Past the edge of a pit a wreck tips, falls and settles by its own weight and shape, or hangs there if the pit is too small. Wrecks stay where they end up, like the ground. The crew works around them, and nothing can be dug or dumped on the spot where one lies.

## Iron Ridge excavator test

Choose **Dig test** at Camp. Tap the survivor, the excavator, the gold dig target and the mint drop target. You can tap any ground between the dashed lines instead. The operator will hold a loaded bucket until you choose a spot. Tap **Repeat** to build a bigger pile. **Stop repeat** finishes the current bucket.

Tap the mound or its weight, then tap a new site or the old cut. The bucket holds up to 1.31 cubic yards or 3,307 lb, whichever comes first. Loose soil takes up more space, so moving that first 3,307 lb pile again takes two loads of 2,866 lb and 441 lb. These are trial settings. Loose soil spreads down the sides of the pile and can slide into an adjacent hole.

The tracks stay parked at the mine. **Focus** returns to the work area. Reset or exit discards the trial terrain and restores the original vehicle setup.

## Port dozer test

Choose **Dozer test** at Camp. Tap the survivor, the bulldozer, then the gold arrows across the road. You can queue the push while the survivor boards. Watch the first burned wreck turn against the blade, catch the overturned car and press into the van. **Back up** reverses about 16 feet. Try another approach or tap anywhere in the lit area to steer. Tapping well behind the dozer orders reverse. **Stop** brakes, and **Focus** restores the camera after a drag or zoom.

For a direct tree push, reset, board, zoom out three times and tap the grass past the lone tree to the right of the dozer, below the bus. For a rock, start over and tap beyond the small stone to the left, just above the grove. Tap **Focus** to follow close up. On the gold-arrow route the wrecks can move both a stone and a tree.

The controls show speed in mph, what is pressing against the blade and the combined weight in US tons (2,000 lb each). The tracks can slip when a pile jams. A tap sets a direct push, so line up with the center of a wreck to shove it or catch the end to turn it. Wrecks, stones and fallen trunks stay where they settle even if you get out. **Reset** restores the accident and surrounding greenery. **Exit test** also removes the temporary dozer and returns to the previous view.

This trial covers 26 vehicles on the port approach. The tracks, blade, wrecks, rocks and trees share a ground-plane simulation. Rocks break free and slide or turn. A light brush can bend a tree without uprooting it. A sustained push can tear it loose and tip it away. The trunk stays solid and the leaves give way. Mass, root strength and grip are trial values. It does not change the vehicle condition sliders or the Eastport driving test. Soil displacement, vertical stacking and permanent map changes are outside this trial.

## Eastport drive test

Choose **Drive test** at Camp. Tap the survivor, the gold ring or the number above the hard hat. You can also use **Select survivor** at the bottom. Tap a car with a green check, then a destination. You can choose the destination while the survivor walks to the car. The default settings give you a taxi beside the survivor and a sedan farther north. Changing the car mix can leave Eastport without a working car.

**City view** shows the test area. Try the highway on the far right to see how the driver handles the pileup. The route planner compares estimated travel time on roads and open ground and avoids obstacles. If the destination is blocked, the driver can stop up to 33 feet away. Turns, acceleration and braking affect the trip time.

Tap **Faster** repeatedly before departure or on the move. **Slower** brings the driver back toward safe cruise. The display shows the vehicle’s top speed, the speed you ordered and your actual speed in mph. Above cruise, crash risk builds with distance and rises on turns, off road and near obstacles. A hard corner can send the tail sliding out. The driver can recover or spin out.

At **Reckless**, the driver brakes late. Try the highway at full throttle. Tap **Slower** when you see **Brake now** to give the car room to slow down before the detour. Hit a rough shoulder fast enough and the car will go airborne, roll and slide. Low-speed crashes stay upright. Once the car stops, get out to try another working car or reset the test. The next trip starts at cruise unless you ask for more speed.

**Vehicles** lists trial top speeds for each model. Damage and eligibility still determine which cars can run. Crashes last only until you reset or exit the test.

Drag to look around, then tap **Focus** to follow again. After stopping, tap another destination or **Get out**. **Reset** starts over. **Exit test** restores your view and all vehicle positions. This test covers one survivor and cars within an area of Eastport roughly 1,970 feet wide and 1,380 feet deep. It has no fuel, repairs, pushing or saved trips.

## Vehicle condition

Tap **Vehicles** and choose a type. Adjust **Destroyed**, **Fixable** and **Already functioning**. The sliders always add up to 100%. Set the two ends first and the rest will be fixable. The numbers beside each percentage show how many whole vehicles that gives you. Change several types, then tap **Apply**. Changes are saved in this browser when local storage is available. **×** discards the draft. **Reset all** followed by **Apply** restores the trial values.

**Already functioning** stops at the number of upright vehicles with intact or lightly worn bodies in that group. Each step moves one vehicle. The panel shows the maximum count and the percentage rounded to two decimals. Older settings above the limit put the excess in **Fixable**. A slider cannot stand a bike up or remove visible damage.

Turn on **Show condition on map** and zoom in to see red crosses for destroyed vehicles, yellow plus signs for repairable ones and green checks for working ones. Use **Region → Sites → Northpine Mart** to see a disabled quad. The sliders set mechanical condition for review. An intact-looking machine may still need repairs. The percentages are provisional.

The mix covers ordinary vehicles, including military vehicles outside maintained sites. Trucks include pickups, vans, freight, buses and emergency vehicles. Dump trucks count as construction equipment. Existing crash scenes, permanent wrecks and maintained fleets stay fixed. Trailer and cultivator attachments have no engine and are excluded. A change leaves vehicle locations, loads, hitches and work sites in place.

## Scenery review

On the review branch, tap **Region → Estate** to see the northern grounds. **Region → Sites → Mirror Lake** includes close views of the gate, mansion, power plant and turnoff. The perimeter towers are decorative. The turbines turn in WebGL. Combat and power distribution are outside this pass.

The new inlet runs from the north edge to Mirror Lake. Roads from Northpine and Millbank meet the shore loop, which crosses two bridges. The numbered cottages have their own docks. Select a cottage in Sites or zoom in and tap its number.

Open the standalone build on this branch for the latest changes. From camp, follow the bridge west to Riverbend Campground. A loop drive serves seven pitches. Follow the walking trails past the lodge to the old fire lookout or the riverside picnic area. This is a park lookout. The military sites have their own defensive towers.

Under **Region → Sites → Near camp**, choose **Riverbend Campground**, **Alder Brook** or **Iron Ledge**. The eastern road runs through the nearby village, past the general store. The western road passes the exposed ore. Briar and Iron Ridge stay in their original locations.

Choose **Region → Sites → Industry** to inspect Northwood Lumber in the forest northeast of Millbank. Southeast of Lowford, follow the factory road from Lowford Works to Lowford Dam. The spillway still carries the river past the idle powerhouse. Cross the dam westbound to reach the lake road. It follows the shoreline over two bridges and connects to the road through Salt Dunes.

Select **Region → Sites** to jump to the outlet mall, Briar outpost, overrun base, port or any of the twelve highway stops. Zoom in from Region for smaller map labels. The outpost is west of Briar. Follow the road from Millbank toward Eastport to reach the mall, then take the coastal highway from the city past the ruined base to the docks.

The outpost and ruined installation each have a long, narrowing approach with towers. The occupied site uses Briar as its size reference. The ruined site uses Millbank. The outlet mall has separate parking fields, angled shopfronts and a glass rotunda. Near the port, follow the old residential streets past a pub, a burnt dealership and a tow yard to the fish market, cold store and piers.

Abandoned buildings range from faded storefronts with doors standing open to gutted shells with exposed floors. The condition of a building stays the same at every zoom. The military sites show their intended condition through their architecture. Vehicles are parked, abandoned or wrecked. The rest of the world stays still during the driving test.

Choose **Region → Sites → Port Crash** to start at the back of the evacuation line. The bus has torn through both lanes. Follow the skid marks west to see where it first hit the line, or pan east along the queue to the port office. **Region → Sites → Port** takes you to the other end.

Most abandoned cars show fresh damage, from a caved-in trunk or a buckled hood to a blown tire and an exposed engine. The vehicles at Camp also need attention. Many farm and construction machines still have their loads. These are visual clues only. Repairs and salvage come later.

From **City**, follow the main road about 890 feet east. An overturned box truck lies across both lanes. At **Region → Sites → Overrun Base**, look for the blown turret by the northwest hangar and a tanker on its side near the approach road. Each wreck is a separate stationary object. Overturned cars have their own footprint and undercarriage. A burned body and a car with a dented nose show different kinds of damage.

Zoom in at **City** for taxis, buses and emergency vehicles. Follow the road east toward the military base and port. At **Town**, look between the barns and the fields for farm equipment. **Region → Sites** leads to the lumber mill, factories, fuel stops and outpost. The position and condition of each vehicle stay fixed across reloads.

### Jobs left unfinished

At **Town**, follow the farm lane west from Briar’s larger barnyard. A tractor has a flatbed loaded with hay. The lane bends toward a combine stopped between standing grain and stubble. At **Region → Sites → Oak Hollow**, look west of the barns for a tractor with its cultivator in the soil. **Slate** has an unhitched trailer. These are separate stationary models. Towing and harvesting are outside this pass.

At **Region → Mine**, look on either side of the entrance for the bulldozer, excavation and dump trucks. In **Lowford Works**, follow the loop west past the crane to see the foundation cut near the houses. The nearer farms in **Alder Brook** and **Fernwick** still have ordinary vehicles. Tractors, combines, implements, excavators, bulldozers, dump trucks and forklifts all sit at least 15 miles from Camp in this layout.

## Send a crew

At Camp, choose **Send a crew** to see how a pickup and its people park anywhere on the map. Tap any spot on the map, or tap **Woods**, **Eastport**, **Iron Ridge** or **Anywhere** to let the game pick a place. The crew drives in, parks itself, gets out, works, gets back in and drives on. When they are parked, tap the map to send them somewhere else.

This is a trial. The digging is a stand-in.

No parking spot is placed by hand. Each spot the pickup fits is priced in seconds for driving in and out, for everybody's walk and for carrying things to and from the tailgate. The cheapest spot wins, so a truck may back in when the load is heavy and tuck in at the curb on a street.

To check parking from the repository root, run `node tests/parking-check.js 5 1`. The first number is how many places to try of each kind, and the second is the random seed. The check sends a pickup to each place and looks at every moment of every drive. It runs slower than the tests, so run it by hand.

Known limits: the pickup cannot enter woods too thick for a truck or climb the steepest ground, so people walk there. A dig started where a second crew is already parked does not know about its truck. Finding a spot has not been timed on a phone.

## Play offline

Download [index.html](./index.html) using the **Download raw file** button on GitHub. Open the downloaded file in a desktop browser. GitHub's file viewer shows the source. The game includes Three.js, Planck.js and Rapier, their licenses, the styles and all scenery in this one file. It runs offline without a server, an account in the game or other downloads.

## Rebuild

Use Node 24 or later. Edit the modules in `src/`, the page in `src/shell.html` or `style.css`. From the repository root run

```sh
npm ci
npm run build
npm test
```

Commit the regenerated `index.html` alongside any source changes. The tests compare the checked-in file with a fresh build.

## Controls

Drag to pan. Pinch to zoom about the two-finger midpoint. A double tap zooms toward a specific point. Mouse drag, scroll, arrow keys and plus/minus work on desktop. Shortcuts 1 through 4 jump to Camp, Region, Town (Briar) and City (Eastport). Region also offers Mine, Millbank, Dunes and Coast. Tapping the same destination again resets its framing.

## How the world works

- `src/region.js` places settlements, the mine, roads, the river, lakes and coastline using metric coordinates internally. The site markers in `src/atlas.js` and the detailed landmarks share coordinates. Road widths and settlement symbols are exaggerated at map scale.
- `src/landmarks.js` places roadside sites against the highway centerlines. The terrain, map, camera and both renderers use those same plots. `src/retail.js`, `src/forts.js` and `src/harbor.js` define the ground plans and modular architecture.
- `src/decay.js` selects a condition from each address and builds the weathered materials and ruptured walls. `src/scenery.js` filters out loose objects after placement to preserve the underlying settlement layouts.
- `src/relief.js` and `src/canopy.js` draw the regional terrain. Locally, `src/terrain.js` paints roads, banks and the ground for both renderers. Hills are illustrated relief with rock formations at street level. There is no grade or earthmoving simulation yet.
- `src/valley.js` defines the camp and rural layout. The other villages reuse Briar’s road plan, with different planting and occupied lots. `src/streets.js` shares the local approaches with the regional roads. `src/districts.js` places homes, shops and larger buildings along those streets using rotated footprints. `src/urban.js` draws sidewalks, paths and greens around the buildings. `src/wilds.js` streams deterministic chunks about 105 feet across. Eviction removes cached scenery without changing the seed.
- The field and orchard layouts stay fixed as the camera moves. Add `?growth=6` or `?growth=9` to the page URL to compare the same terrain with different produce. These are seeded scenery previews. There is no running clock or harvest mechanic.
- `src/kit.js` bakes procedural solids into indexed Three.js geometry. The homes, farm, waterworks and grove modules own the models. Local +Y points up and +Z faces the camera.
- `src/world.js` streams visible chunks and batches repeated models in a Three.js orthographic scene. `src/surface.js` shades the ground, river and trails. Three levels of mesh detail limit work at street scale. The map uses a separate lightweight canvas.
- `src/bake.js` projects the same models into a depth buffer on browsers without accelerated WebGL 2. `src/canvas.js` caches the projected artwork while rotors and smoke move independently. This path can differ in shading, occlusion and water detail. The wide map is painted a little in every frame on a second canvas, and a smaller draft stands in while the view flies or zooms.
- `src/port-trial.js` reads the port queue and local scenery. `src/dozer.js` simulates contact at 60 steps per second, independent of rendering. `src/dozer-scenery.js` handles rock friction, root resistance and the growing contact area of a falling trunk. Both renderers draw the temporary positions without changing the original fleet or terrain.
- `src/world-save.js` stores the ground the player has changed and the jobs in progress. `src/worksite.js` runs the Iron Ridge crew on or off screen. See [the save format](docs/world-save.md).
- `src/physics.js` is the only file that talks to Rapier, the 3D physics engine. `src/crawler.js` is a tracked machine on real ground. `src/blade.js` is its blade and `src/dozer-model.js` raises and lowers it on screen. `src/ridge-dozer.js` keeps the Iron Ridge bulldozer in the saved world and `src/ridge-drive.js` is its controls. `src/wrecks.js` gives wrecks weight on real ground and `src/wreck-shapes.js` holds their outlines and masses.
- `src/raise.js` plans raised ground, finds the dirt and rehearses the bulldozer for the time estimate. `src/dozer-plan.js` picks each pass from the ground as it is, `src/operator.js` is the character at the controls and `src/glide.js` is the bulldozer without 3D physics, for work off screen and at high speed. `src/crew-walk.js` walks the operator to and from the machine.
- `src/shape.js` turns every Raise, Lower and Smooth stroke into one plan and picks who does it. `src/ramp.js` is the bulldozer operator's skill at grading a slope: pushing a pile into it, sweeping in the side ridges, skimming it even and driving up it.
- `src/solids.js` is the rule that two solid things never share a space. It gives the sizes of people, machines, trucks, rocks and heaps. Nobody may stand under the arm or falling dirt, at any height. Anything that moves asks `worksite.space` first, and waits, goes around or stops when the way is taken. `tests/solids.test.js` runs every kind of job and fails if the drawn parts overlap.
- `src/haul-truck.js` plans the truck's stop and route and runs its trips to the heap. `src/diggers.js` is any number of people with shovels or bare hands: each digs, carries, puts down and stamps firm their own loads. `src/staffing.js` says how many people a job can use and how long it takes that many. `src/teamwork.js` is two people raising ground with both machines at once: the excavator sets loads on the shape, the bulldozer spreads and packs them, and they take turns where the arm swings over.
- `src/map-solids.js` measures what stands in the way around any place on the map, from the models drawn there.
- `src/park.js` finds where a crew leaves its vehicle by pricing every spot that fits, anywhere on the map.
- `src/outing.js` runs a crew sent to work anywhere on the map: it parks, gets out, works and gets back in.
- `src/camera.js` owns input and the ground projection shared by both render paths. `?stats` shows local diagnostics. Use `?canvas&stats` or `?gpu&stats` to compare rendering paths where available.

## Review

The tests cover geometry, local and regional road ends, mixed housing, height transitions, dry placement, connected roads, bridge clearance, travel scale, chunk eviction, focal zoom, map labels and tap targets. For a manual check, compare the town and city, inspect the mine and coast, then return to the original camp. Check that the buildings and trees return in place. Performance and multi-touch feel still need a physical iPhone check.
