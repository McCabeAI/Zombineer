import {build} from 'esbuild';
import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await build({entryPoints:['src/main.js'],bundle:true,minify:true,target:['safari16','chrome106'],outfile:'dist/world.js'});
for(const file of ['index.html','style.css'])await copyFile(file,'dist/'+file);
await copyFile('node_modules/three/LICENSE','dist/three-license.txt');
