#!/usr/bin/env node
/**
 * The body map as one file that runs anywhere, turning slowly: page, modules and body inside it, nothing fetched.
 *   node tools/lifter3d/pack-map.mts out.html [levels.json] [hue]      levels: { part: 0..1 }, parts as in strength/muscle-parts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onDisk, served } from '../ts/js.mts';

const ROOT = new URL('../../', import.meta.url), text = (p) => String(served(onDisk(fileURLToPath(new URL(p, ROOT))))), [out, levels, hue] = process.argv.slice(2), all: Loose = {};
/** A module and everything it asks for, each import turned into a name the page's import map knows. */
function take(path) {
  if (all[path]) return; all[path] = ' ';
  all[path] = text(path).replace(/((?:\bfrom|\bimport)\s*\(?\s*)(['"])(\.{1,2}\/|\/)([^'"]+)\2/g, (_, a, q, dots, rest) => { const to = dots === '/' ? rest : posix.normalize(posix.join(posix.dirname(path), dots + rest)); take(to); return `${a}${q}app/${to}${q}`; });
}
const page = text('tools/lifter3d/body-map.html'), main = 'tools/lifter3d/map-main.js', code = page.split('<script type="module">')[1].split('</script>')[0];
all[main] = code.replace(/(from\s*)'\/([^']+)'/g, (_, a, to) => { take(to); return `${a}'app/${to}'`; }).replace('await loadBody()', "unpack(JSON.parse(window.mapBody.info), await opened(Uint8Array.from(atob(window.mapBody.bin), (c) => c.charCodeAt(0)).buffer))").replace('import { loadBody }', 'import { unpack, opened }');
const body = { info: text('src/lifter3d/body/body.json'), bin: readFileSync(new URL('src/lifter3d/body/body.bin', ROOT)).toString('base64') }, spec = { play: true, ...(levels ? { levels: JSON.parse(readFileSync(levels, 'utf8')) } : {}), ...(hue ? { hue } : {}) };
const safe = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
writeFileSync(out, `<!doctype html><html><head><meta charset="utf-8"><title>Today's muscles</title><style>html,body{margin:0;height:100%;background:#050b16;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas id="c"></canvas>
<script>window.mapSpec=${safe(spec)};window.mapBody=${safe(body)};
(async()=>{const all=await new Response(new Blob([Uint8Array.from(atob('${gzipSync(JSON.stringify(all), { level: 9 }).toString('base64')}'),(c)=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports:Object.fromEntries(Object.entries(all).map(([p,t])=>['app/'+p,URL.createObjectURL(new Blob([t],{type:'text/javascript'}))]))});document.head.append(map);
const s=document.createElement('script');s.type='module';s.textContent="import('app/${main}').catch((e)=>{console.error(e);parent.postMessage({tv:'mock',state:{failed:String(e&&e.message||e)}},'*')})";document.head.append(s);})();
</script></body></html>`);
console.log(JSON.stringify({ out, modules: Object.keys(all).length, kb: Math.round(readFileSync(out).length / 1024) }));
