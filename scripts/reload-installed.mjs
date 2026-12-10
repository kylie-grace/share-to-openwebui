// Development convenience: equivalent to Reload on the installed extension card.
// No loading flags, profile edits, permission changes or server requests.
import { chromium } from 'playwright-core';
import { bravePath } from '../tests/browser-path.mjs';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
const root=path.resolve(import.meta.dirname,'..');
for(const name of ['temp','cache/brave'])await mkdir(path.join(root,name),{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const context=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{
  executablePath:bravePath(),headless:true,ignoreDefaultArgs:['--disable-extensions'],args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run']
});
try{
  const url='chrome-extension://abfkpgcgdhbjgbbpllblaajaokehlgjf/options.html';
  const old=await context.newPage();await old.goto(url);
  const closed=old.waitForEvent('close');await old.evaluate(()=>setTimeout(()=>chrome.runtime.reload(),0));await closed;
  const page=await context.newPage();await page.goto(url);await page.evaluate(()=>chrome.runtime.sendMessage({type:'STATUS'}));
  console.log('Reloaded installed extension',await page.evaluate(()=>chrome.runtime.getManifest().version));
}finally{await context.close();}
