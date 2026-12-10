import { execFileSync } from 'node:child_process';
export function publicFiles(root) {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd:root, encoding:'utf8' }).split('\0').filter(Boolean).sort();
  const forbidden = /^(?:private|cache|temp|dist|releases|upstream|node_modules|test-results|publication)\//;
  if (tracked.some(file => forbidden.test(file) || /(?:^|\/)\.env(?:\.|$)|\.local\./.test(file))) throw new Error('Private/build data is tracked in source.');
  return tracked.filter(file => !file.startsWith('.internal/'));
}
export function requireCleanSource(root) {
  if(execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim())throw new Error('Commit intended source changes before packaging or exporting.');
}
export function publicFileBytes(root,file) {
  // Git's canonical bytes avoid platform-dependent working-tree line endings.
  return execFileSync('git',['cat-file','blob',`HEAD:${file}`],{cwd:root,maxBuffer:16*1024*1024,stdio:['ignore','pipe','pipe']});
}
