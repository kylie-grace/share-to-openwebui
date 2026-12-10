import { mkdir, readFile, writeFile, cp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import { zlibSync } from 'fflate';
import { privacyUpdated, privacySections } from '../src/privacy.js';
import { projectLinks } from '../src/publication.js';
const root = path.resolve(import.meta.dirname, '..');
process.env.TEMP = process.env.TMP = process.env.TMPDIR = path.join(root, 'temp');
await mkdir(process.env.TEMP, { recursive: true });
const dist = path.resolve(root, 'dist/share-to-openwebui');
if (path.relative(root, dist) !== path.join('dist', 'share-to-openwebui')) throw new Error('Unsafe build target');
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(path.join(root, 'extension'), dist, { recursive: true });
const { build } = await import('esbuild');
await build({ entryPoints: ['background','popup','options','help'].map(name => path.join(root, `src/${name}.js`)), outdir: dist,
  bundle: true, format: 'esm', target: 'chrome120', platform: 'browser', minify: true, legalComments: 'eof', drop: ['console'] });
await build({ entryPoints: [path.join(root, 'src/extractors/capture.js')], outfile: path.join(dist, 'capture.js'),
  bundle: true, format: 'iife', target: 'chrome120', platform: 'browser', minify: true, legalComments: 'eof', drop: ['console'] });

// Original geometric icon generated locally. No downloaded branding or image tool required.
function crc(bytes) { let c = 0xffffffff; for (const byte of bytes) { c ^= byte; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (c ^ 0xffffffff) >>> 0; }
function chunk(type, bytes) { const typeBytes = Buffer.from(type); const result = Buffer.alloc(bytes.length + 12); result.writeUInt32BE(bytes.length); typeBytes.copy(result, 4); Buffer.from(bytes).copy(result, 8); result.writeUInt32BE(crc(Buffer.concat([typeBytes, Buffer.from(bytes)])), bytes.length + 8); return result; }
function icon(size) {
  const rows = Buffer.alloc(size * (1 + size * 4));
  const segments = [[64,80,64,29],[40,53,64,29],[64,29,88,53],[32,75,32,101],[32,101,96,101],[96,101,96,75]];
  function distance(x,y,[ax,ay,bx,by]) {
    const t=Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2)));
    return Math.hypot(x-ax-t*(bx-ax),y-ay-t*(by-ay));
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let red=0,green=0,blue=0,alpha=0;
    for(let sy=0;sy<4;sy++)for(let sx=0;sx<4;sx++){
      const inset = size === 128 ? 0.8 : 1;
      const px=((x+(sx+.5)/4)*128/size-64)/inset+64,py=((y+(sy+.5)/4)*128/size-64)/inset+64;
      const qx=Math.abs(px-64)-32,qy=Math.abs(py-64)-32;
      if(Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)>28)continue;
      const arrow=segments.some(segment=>distance(px,py,segment)<=4.5);
      red+=arrow?250:41;green+=arrow?250:41;blue+=arrow?250:45;alpha++;
    }
    const at = y * (1 + size * 4) + 1 + x * 4;
    rows.set(alpha?[Math.round(red/alpha),Math.round(green/alpha),Math.round(blue/alpha),Math.round(alpha*255/16)]:[0,0,0,0],at);
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(size); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', zlibSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
await mkdir(path.join(dist, 'icons'), { recursive: true });
for (const size of [16,32,48,128]) await writeFile(path.join(dist, `icons/${size}.png`), icon(size));
await cp(path.join(root, 'LICENSE'), path.join(dist, 'LICENSE'));
await cp(path.join(root, 'docs/INSTALL.md'), path.join(dist, 'INSTALL.md'));
const privacy = `# Privacy policy\n\nShare to Open WebUI · Updated ${privacyUpdated}\n\n` + privacySections.map(section => `## ${section.title}\n\n${section.paragraphs.join('\n\n')}`).join('\n\n') + '\n';
await writeFile(path.join(root, 'docs/PRIVACY.md'), privacy);
await writeFile(path.join(dist, 'PRIVACY.md'), privacy);
const links = projectLinks();
if (links) {
  const manifest = JSON.parse(await readFile(path.join(dist, 'manifest.json'))); manifest.homepage_url = links.repository;
  await writeFile(path.join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}

// Include notices for Defuddle's full browser bundle and all installed production
// dependencies, including optional Node-only packages (a conservative superset).
const lock = JSON.parse(await readFile(path.join(root, 'package-lock.json')));
let notices = 'Third-party notices\n\nThe browser runtime uses Defuddle/full (MIT), including its bundled Markdown and math converters.\nNo source code is copied from the other projects reviewed in docs/DECISIONS.md.\n\n';
for (const [location, info] of Object.entries(lock.packages)) {
  if (!location || info.dev) continue;
  const directory = path.join(root, location);
  const files = await readdir(directory);
  const license = files.find(name => /^(license|licence|copying)(\.|$)/i.test(name));
  notices += `\n--- ${location.replace(/^node_modules\//, '')} ${info.version} (${info.license || 'see license'}) ---\n`;
  if (license) notices += await readFile(path.join(directory, license), 'utf8');
}
await writeFile(path.join(root, 'THIRD-PARTY-NOTICES.txt'), notices);
await writeFile(path.join(dist, 'THIRD-PARTY-NOTICES.txt'), notices);
// Keep release bytes identical across Windows worktrees and canonical Git exports.
async function normalizeText(directory) {
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const file=path.join(directory,entry.name);
    if(entry.isDirectory())await normalizeText(file);
    else if(/\.(?:html|css|json|svg|js|md|txt)$/.test(entry.name)||entry.name==='LICENSE'){
      await writeFile(file,(await readFile(file,'utf8')).replace(/\r\n?/g,'\n'));
    }
  }
}
await normalizeText(dist);
console.log('Built dist/share-to-openwebui');
