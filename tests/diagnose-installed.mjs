import { bravePath } from './browser-path.mjs';
import {chromium} from 'playwright-core';import path from 'node:path';import {readFile} from 'node:fs/promises';
const root=path.resolve(import.meta.dirname,'..');process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const config=JSON.parse(await readFile(path.join(root,'private/server.json')));
const browser=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{executablePath:bravePath(),headless:true,ignoreDefaultArgs:['--disable-extensions'],args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`]});
try{
const page=await browser.newPage();await page.goto('chrome-extension://abfkpgcgdhbjgbbpllblaajaokehlgjf/options.html');await page.evaluate(()=>chrome.runtime.sendMessage({type:'STATUS'}));
const worker=browser.serviceWorkers().find(w=>w.url().includes('abfkpgcgdhbjgbbpllblaajaokehlgjf'));
console.log('Permissions:',await page.evaluate(()=>chrome.permissions.getAll()));
const probe=async()=>{const {settings}=await chrome.storage.local.get('settings');const results={configured:!!settings,hasKey:!!settings?.apiKey,model:!!settings?.model};for(const path of ['/api/version','/api/models']){try{const r=await fetch(settings.serverUrl+path,{headers:{Authorization:'Bearer '+settings.apiKey},credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});results[path]=r.status;await r.body?.cancel();}catch(e){results[path]=e.message;}}return results;};
console.log('Page fetch:',await page.evaluate(probe));console.log('Worker fetch:',await worker.evaluate(probe));
}finally{await browser.close();}
