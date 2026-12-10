import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, cp, readdir } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';

const root=path.resolve(import.meta.dirname,'..');
async function fixture() {
  await mkdir(path.join(root,'temp'),{recursive:true});
  const directory=await mkdtemp(path.join(root,'temp/public-export-'));
  await mkdir(path.join(directory,'scripts'));
  for(const name of ['export-public.mjs','public-files.mjs','audit-public.mjs'])await cp(path.join(root,'scripts',name),path.join(directory,'scripts',name));
  await writeFile(path.join(directory,'package.json'),'{"version":"0.0.0","type":"module"}\n');
  await writeFile(path.join(directory,'README.md'),'# Synthetic export fixture\n');
  await writeFile(path.join(directory,'.gitignore'),'private/\nreleases/\n');
  await mkdir(path.join(directory,'.internal'));
  await writeFile(path.join(directory,'.internal/notes.md'),'SYNTHETIC_INTERNAL_NOT_FOR_EXPORT\n');
  const git=(...args)=>execFileSync('git',args,{cwd:directory,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  git('init','--initial-branch=main');
  git('config','user.name','Synthetic private developer');
  git('config','user.email','developer@example.invalid');
  git('add','.');
  git('-c','commit.gpgsign=false','commit','-m','Synthetic private history');
  return {directory,git};
}

test('public export has fresh Codex history and no internal notes, private files or inherited remotes',async()=>{
  const {directory,git}=await fixture();
  git('remote','add','origin','https://forge.example.invalid/private/source.git');
  await mkdir(path.join(directory,'private'));
  await writeFile(path.join(directory,'private/notes.txt'),'SYNTHETIC_IGNORED_NOT_FOR_EXPORT');
  execFileSync(process.execPath,['scripts/export-public.mjs'],{cwd:directory,stdio:'pipe'});
  const [name]=await readdir(path.join(directory,'releases'));
  const target=path.join(directory,'releases',name);
  const publicGit=(...args)=>execFileSync('git',args,{cwd:target,encoding:'utf8'}).trim();
  assert.equal(publicGit('rev-list','--count','--all'),'1');
  assert.equal(publicGit('remote','-v'),'');
  assert.equal(publicGit('tag'),'');
  assert.equal(publicGit('show','-s','--format=%an <%ae>%n%cn <%ce>'),'Codex <267193182+codex@users.noreply.github.com>\nCodex <267193182+codex@users.noreply.github.com>');
  assert.equal(publicGit('config','user.email'),'267193182+codex@users.noreply.github.com');
  assert.ok(!publicGit('ls-files').includes('.internal/'));
  assert.ok(!publicGit('ls-files').includes('private/'));
  assert.equal(await readFile(path.join(target,'README.md'),'utf8'),'# Synthetic export fixture\n');
});

test('public audit checks a key even without server config and detects secrets concealed by working-copy edits',async()=>{
  const {directory,git}=await fixture();
  await mkdir(path.join(directory,'private'));
  const syntheticKey='SYNTHETIC_PRIVATE_KEY_MARKER_123456789';
  await writeFile(path.join(directory,'private/openwebui-api-key.txt'),syntheticKey);
  await writeFile(path.join(directory,'README.md'),syntheticKey);
  git('add','README.md');git('-c','commit.gpgsign=false','commit','-m','Synthetic secret fixture');
  await writeFile(path.join(directory,'README.md'),'# Clean-looking working copy\n');
  const result=spawnSync(process.execPath,['scripts/audit-public.mjs'],{cwd:directory,encoding:'utf8'});
  assert.equal(result.status,1);
  assert.match(result.stderr,/matches ignored private configuration/);
  assert.ok(!result.stderr.includes(syntheticKey),'Do not echo secrets in audit results');
});
