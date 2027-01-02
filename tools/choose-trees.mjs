// Saves choose()'s answer, the trees the crew may cut, in src/crew-trees.js.
import {writeFileSync} from 'node:fs';
import {choose} from '../src/tree-crew.js';
import {sites} from '../src/camp-ways.js';
const rows=choose().map(p=>' '+JSON.stringify([p.x,p.z,p.heading,p.side,['camp',...sites].map(k=>Number.isFinite(p.far[k])?p.far[k]:null)]));
writeFileSync(new URL('../src/crew-trees.js',import.meta.url),`// The answer choose() in tree-crew.js gives for the woods by Camp, as\n// [x, z, heading, side, [seconds to the rack, then to each place the pickup parks]].\n// Made by tools/choose-trees.mjs; see tests/tree-crew.test.js.\nexport const fellable=[\n${rows.join(',\n')}\n];\n`);
console.log(rows.length,'trees');
