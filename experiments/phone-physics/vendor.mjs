// Puts the three libraries beside the page as plain files, so the page loads nothing from elsewhere.
import {build} from 'esbuild';
import {stat} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
for(const [name,entry] of [['rapier','@dimforge/rapier3d-simd-compat'],['bounce','@perplexdotgg/bounce'],['three','three']]){
 const outfile='vendor/'+name+'.js';
 await build({stdin:{contents:`export * from '${entry}'`,resolveDir:'.'},bundle:true,format:'esm',minify:true,outfile,legalComments:'inline',target:['safari16.4']});
 console.log(name,((await stat(outfile)).size/1e6).toFixed(2)+' MB,',(gzipSync(readFileSync(outfile)).length/1e6).toFixed(2)+' MB compressed');
}
