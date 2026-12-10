import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { publicFiles, publicFileBytes, requireCleanSource } from './public-files.mjs';
const root=path.resolve(import.meta.dirname,'..');
requireCleanSource(root);
execFileSync(process.execPath,[path.join(root,'scripts/audit-public.mjs')],{cwd:root,stdio:'inherit'});
const pkg=JSON.parse(await readFile(path.join(root,'package.json')));
const revision=execFileSync('git',['rev-parse','--short=12','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const name=`public-source-${pkg.version}-${revision}`,target=path.join(root,'releases',name);
if(path.relative(root,target)!==path.join('releases',name))throw new Error('Unsafe export target');
await mkdir(target,{recursive:true});
if((await readdir(target)).length)throw new Error('Public export already exists. Keep it for downstream updates or choose a new version; it will not be overwritten.');
for(const file of publicFiles(root)){
  const destination=path.join(target,file);await mkdir(path.dirname(destination),{recursive:true});await writeFile(destination,publicFileBytes(root,file));
}
// Fresh history, no inherited remotes, credentials, personal author email or local notes.
execFileSync('git',['init','--initial-branch=main'],{cwd:target,stdio:'pipe'});
execFileSync('git',['add','.'],{cwd:target,stdio:'pipe'});
// Keep agent work attributed to Codex in the downstream repository as requested.
// Set repository-local identity as well so subsequent exports/updates cannot
// silently inherit the machine owner's global Git identity.
execFileSync('git',['config','user.name','Codex'],{cwd:target,stdio:'pipe'});
execFileSync('git',['config','user.email','267193182+codex@users.noreply.github.com'],{cwd:target,stdio:'pipe'});
execFileSync('git',['-c','commit.gpgsign=false','commit','-m',`Prepare Share to Open WebUI ${pkg.version}`],{cwd:target,stdio:'pipe'});
console.log(`Created releases/${name} with fresh history and no remotes. Nothing was published.`);
