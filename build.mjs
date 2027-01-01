import {pathToFileURL} from 'node:url';
import {build,transform} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';

// Keep the playable artifact portable. No server, module loader or asset folder.
export async function renderHTML() {
  const [shell, css, license, physicsLicense, solidLicense, bundle] = await Promise.all([
    readFile('src/shell.html', 'utf8'),
    readFile('style.css', 'utf8'),
    readFile('node_modules/three/LICENSE', 'utf8'),
    readFile('node_modules/planck/LICENSE.txt', 'utf8'),
    readFile('node_modules/@dimforge/rapier3d-simd-compat/LICENSE', 'utf8'),
    build({
      entryPoints: ['src/main.js'], bundle: true, format: 'iife',
      minify: true, lineLimit: 4096, write: false, legalComments: 'inline',
      target: ['safari16', 'chrome106'], metafile: true
    })
  ]);
  if (bundle.outputFiles.length !== 1 || Object.values(bundle.metafile.outputs).some(o => o.imports.length)) {
    throw Error('Expected one script without external imports');
  }
  const script = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const style=await transform(css,{loader:'css',minifyWhitespace:true,target:['safari16','chrome106']});
  return shell
    .replace('<!-- styles -->', () => '<style>\n' + style.code + '</style>')
    .replace('<!-- game -->', () => '<!-- Three.js\n' + license + '\nPlanck.js\n' + physicsLicense + '\nRapier\n' + solidLicense + '-->\n<script>\n' + script + '</script>');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await writeFile('index.html', await renderHTML());
}
