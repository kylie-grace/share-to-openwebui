import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,cp} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
test('real package command produces identical runtime, source and store ZIPs across host time zones',async()=>{
 await mkdir(path.join(root,'temp'),{recursive:true});
 const directory=await mkdtemp(path.join(root,'temp/package-timezone-'));
 await mkdir(path.join(directory,'scripts'));
 for(const file of ['package.mjs','public-files.mjs'])await cp(path.join(root,'scripts',file),path.join(directory,'scripts',file));
 // Resolve only the already installed development dependency, without another
 // install or writes outside the ignored test fixture.
 await writeFile(path.join(directory,'package.json'),JSON.stringify({version:'0.0.0',type:'module'}));
 await writeFile(path.join(directory,'.gitignore'),'dist/\nreleases/\n');
 const git=(...args)=>execFileSync('git',args,{cwd:directory,stdio:'pipe'});
 git('init','--initial-branch=main');git('add','.');
 git('-c','user.name=Synthetic fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false','commit','-m','Synthetic packaging fixture');
 await mkdir(path.join(directory,'dist/share-to-openwebui'),{recursive:true});
 await writeFile(path.join(directory,'dist/share-to-openwebui/manifest.json'),'{"version":"0.0.0","manifest_version":3}\n');
 const names=['share-to-openwebui-0.0.0.zip','share-to-openwebui-0.0.0-source.zip','share-to-openwebui-0.0.0-store.zip','SHA256SUMS.txt'];
 let expected;
 for(const TZ of ['UTC','America/New_York','Asia/Kolkata']){
  execFileSync(process.execPath,['scripts/package.mjs'],{cwd:directory,env:{...process.env,TZ},stdio:'pipe'});
  const archives=await Promise.all(names.map(name=>readFile(path.join(directory,'releases',name))));
  if(expected)for(let i=0;i<names.length;i++)assert.ok(archives[i].equals(expected[i]),`${names[i]} matches in ${TZ}`);
  expected=archives;
 }
});
