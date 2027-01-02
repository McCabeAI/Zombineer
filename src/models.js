// Every model that stands on the map, by the type its place gives it. The view
// draws them, and map-solids.js measures them.
import {orchard} from './orchard.mjs';
import {paddock} from './paddock.mjs';
import {market} from './rural-store.mjs';
import {fallow} from './rural-field.mjs';
import * as homes from './homes.js';
import * as farm from './farm.js';
import * as works from './waterworks.js';
import * as grove from './grove.js';
import {extras} from './scenery.js';
export const drawn={orchard,paddock,market,fallow,...homes,...farm,...works,...grove,...extras};
