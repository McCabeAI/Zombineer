// node trials/water/build.mjs → water-test.html, one file that works offline.
import {build,transform} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
const here=new URL('.',import.meta.url).pathname,[shell,css,license]=await Promise.all([
 readFile(here+'shell.html','utf8'),readFile(here+'style.css','utf8'),readFile(here+'../../node_modules/three/LICENSE','utf8')]);
const out=await build({entryPoints:[here+'main.js'],bundle:true,format:'iife',minify:true,lineLimit:4096,write:false,legalComments:'inline',target:['safari16','chrome106']});
const style=await transform(css,{loader:'css',minifyWhitespace:true});
await writeFile(here+'../../water-test.html',shell
 .replace('<!-- styles -->',()=>'<style>\n'+style.code+'</style>')
 .replace('<!-- game -->',()=>'<!-- Three.js\n'+license+'-->\n<script>\n'+out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>'));
