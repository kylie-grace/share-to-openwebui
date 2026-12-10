import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { publicFiles, publicFileBytes } from './public-files.mjs';
const root=path.resolve(import.meta.dirname,'..'), failures=[];
const rules=[
  ['private network address', /\b(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['credential-shaped token', /\bsk-[A-Za-z0-9_-]{32,}/],
  ['GitHub credential', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/],
  ['local project path', /[A-Z]:[\\/]ShareToOpenWebUI|Users[\\/][^\\/\s]+[\\/]DMC/i]
];
// Compare exact ignored configuration values without printing them or requiring
// private configuration on a public checkout/CI runner.
const secrets=[];
try {
  const config=JSON.parse(await readFile(path.join(root,'private/server.json')));
  secrets.push(new URL(config.serverUrl).hostname);
  if(typeof config.model==='string' && config.model.length>=6)secrets.push(config.model);
} catch { /* Optional local safety check. */ }
try {
  const key=(await readFile(path.join(root,'private/openwebui-api-key.txt'),'utf8')).trim();
  if(key.length>=12)secrets.push(key);
} catch { /* Optional local safety check. */ }
const files=publicFiles(root);
for(const file of files){
  if(/\.(png|zip|ico)$/i.test(file))continue;
  const workingText=await readFile(path.join(root,file),'utf8');
  // Check both the working copy and the canonical bytes used in source ZIPs.
  // A clean-looking local edit must not conceal a value still present in HEAD.
  let committedText='';
  try {committedText=publicFileBytes(root,file).toString('utf8');}catch { /* Newly added file has no HEAD blob yet. */ }
  const text=workingText+'\n'+committedText;
  for(const [name,pattern] of rules)if(pattern.test(text))failures.push(`${file}: ${name}`);
  if(secrets.some(value=>value && text.includes(value)))failures.push(`${file}: matches ignored private configuration`);
  if(file.endsWith('.md')){
    for(const match of workingText.matchAll(/\]\(([^\s)]+)(?:\s+"[^"]*")?\)/g)){
      const target=match[1].split('#')[0];
      if(!target || /^(?:[a-z]+:|\/)/i.test(target))continue;
      try{await access(path.resolve(root,path.dirname(file),decodeURIComponent(target)));}catch{failures.push(`${file}: broken local documentation link`);}
    }
  }
}
if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}
else console.log(`Public-source audit passed (${files.length} tracked files; local notes excluded). Review screenshots separately.`);
