import { readFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { publicFiles, publicFileBytes } from './public-files.mjs';
const root=path.resolve(import.meta.dirname,'..'),pkg=JSON.parse(await readFile(path.join(root,'package.json')));
const base=`share-to-openwebui-${pkg.version}`,sums=await readFile(path.join(root,'releases/SHA256SUMS.txt'),'utf8');
for(const suffix of ['','-source','-store']){
  const name=base+suffix+'.zip',bytes=await readFile(path.join(root,'releases',name));
  assert.ok(sums.includes(`${createHash('sha256').update(bytes).digest('hex')}  ${name}`),'Checksum matches');
  const files=unzipSync(bytes),names=Object.keys(files);
  assert.ok(names.every(name=>!/(?:^|\/)(?:\.internal|\.git|private|cache|temp|test-results|node_modules)\//.test(name)),'No private/development data in archive');
  if(suffix==='-source'){
    assert.equal(names.length,publicFiles(root).length);
    for(const file of publicFiles(root))assert.deepEqual(Buffer.from(files[`share-to-openwebui-source/${file}`]),publicFileBytes(root,file),`Canonical source: ${file}`);
  }else{
    const prefix=suffix==='-store'?'':'share-to-openwebui/',manifest=JSON.parse(Buffer.from(files[prefix+'manifest.json']));
    assert.equal(manifest.version,pkg.version);assert.equal(manifest.manifest_version,3);
    assert.ok(manifest.description.length<=132,'Store-compatible description length');
    for(const file of ['popup.html','options.html','help.html','background.js','capture.js','popup.js','options.js','help.js','style.css','icons/mark.svg','icons/16.png','icons/32.png','icons/48.png','icons/128.png','LICENSE','INSTALL.md','PRIVACY.md','THIRD-PARTY-NOTICES.txt'])assert.ok(files[prefix+file],`Runtime asset: ${file}`);
    assert.equal(names.length,19,'Only intended runtime files');
    if(suffix==='-store'){
      const unpacked=unzipSync(await readFile(path.join(root,'releases',base+'.zip')));
      for(const name of names)assert.deepEqual(Buffer.from(files[name]),Buffer.from(unpacked['share-to-openwebui/'+name]),`Store/unpacked runtime parity: ${name}`);
    }
  }
  console.log(`Verified ${name}: ${names.length} files, ${bytes.length} bytes`);
}
