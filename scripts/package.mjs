import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { publicFiles, publicFileBytes, requireCleanSource } from './public-files.mjs';
import { zipSync } from 'fflate';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..');
requireCleanSource(root);
const pkg = JSON.parse(await readFile(path.join(root, 'package.json')));
// ZIP stores a wall-clock timestamp. fflate reads local Date fields, so pin
// this packaging process to UTC to make archive bytes independent of the host.
process.env.TZ = 'UTC';
const date = new Date(Number(process.env.SOURCE_DATE_EPOCH || 1796688000) * 1000);
const files = {};
async function collect(directory, prefix) {
  for (const file of (await readdir(directory, { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name))) {
    const name = `${prefix}/${file.name}`;
    if (file.isDirectory()) await collect(path.join(directory, file.name), name);
    else files[name] = [new Uint8Array(await readFile(path.join(directory, file.name))), { mtime: date }];
  }
}
await collect(path.join(root, 'dist/share-to-openwebui'), 'share-to-openwebui');
const release = path.join(root, 'releases'); await mkdir(release, { recursive: true });
const base = `share-to-openwebui-${pkg.version}`;
await writeFile(path.join(release, `${base}.zip`), zipSync(files, { level: 9 }));
// Web Store upload expects manifest.json at the archive root. This creates a
// candidate only; no dashboard account, upload, review or publication is performed.
const store = Object.fromEntries(Object.entries(files).map(([name,value]) => [name.slice('share-to-openwebui/'.length),value]));
await writeFile(path.join(release, `${base}-store.zip`), zipSync(store, { level: 9 }));
const source = {};
const tracked = publicFiles(root);
for (const file of tracked) {
  if (/^(private|cache|temp|dist|releases|upstream|node_modules|test-results)\//.test(file)) throw new Error('Private/build data tracked in source');
  source[`share-to-openwebui-source/${file}`] = [new Uint8Array(publicFileBytes(root,file)), { mtime: date }];
}
await writeFile(path.join(release, `${base}-source.zip`), zipSync(source, { level: 9 }));
const sums = [];
for (const name of [`${base}.zip`, `${base}-source.zip`, `${base}-store.zip`]) sums.push(`${createHash('sha256').update(await readFile(path.join(release, name))).digest('hex')}  ${name}`);
await writeFile(path.join(release, 'SHA256SUMS.txt'), sums.join('\n') + '\n');
console.log(`Packaged releases/${base}.zip, source ZIP and store upload candidate`);
