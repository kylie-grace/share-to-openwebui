import { bravePath } from './browser-path.mjs';
import { chromium } from 'playwright-core';
import { readFile,writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'..');process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const extension=path.join(root,'dist/share-to-openwebui');
const browser=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{
 executablePath:bravePath(),headless:true,ignoreDefaultArgs:['--disable-extensions'],
 args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run']
});
const id='abfkpgcgdhbjgbbpllblaajaokehlgjf';
const driver=await browser.newPage();await driver.goto(`chrome-extension://${id}/options.html`);
await driver.evaluate(()=>chrome.runtime.sendMessage({type:'STATUS'}));
const worker=browser.serviceWorkers().find(w=>new URL(w.url()).host===id);
const original=await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings),results=[];
const send=(type,payload={})=>driver.evaluate(({type,payload})=>chrome.runtime.sendMessage({type,...payload}),{type,payload});
const settings=patch=>driver.evaluate(async patch=>{const {settings}=await chrome.storage.local.get('settings');await chrome.storage.local.set({settings:{...settings,...patch}});},patch);
const capture={title:'Synthetic lifecycle test',url:'https://example.test/',kind:'selection',scope:'Synthetic selection',markdown:'SYNTHETIC_CAPTURE_NEVER_STORE_42'};
async function until(fn){for(let i=0;i<100;i++){const result=await fn();if(result)return result;await new Promise(resolve=>setTimeout(resolve,250));}throw new Error('Lifecycle check timed out');}
const failed=()=>until(async()=>{const {job}=await send('STATUS');return job?.state==='failed'?job:false;});
const pass=test=>{results.push({test,passed:true});console.log('PASS',test);};
try{
 const a=await driver.evaluate(async capture=>Promise.all([chrome.runtime.sendMessage({type:'SHARE',capture,instructions:'Synthetic test'}),chrome.runtime.sendMessage({type:'SHARE',capture,instructions:'Synthetic test'})]),capture);
 assert.equal(a.filter(x=>x.ok).length,1);assert.equal(a.filter(x=>!x.ok).length,1);assert.match(a.find(x=>!x.ok).error,/already in progress/);
 await until(async()=>{const {job}=await send('STATUS');if(job?.state==='failed')throw new Error(job.error);return job?.state==='done';});pass('Concurrent real-server submissions accept one job and reject the duplicate');
 await send('DISMISS');await settings({apiKey:'sk-synthetic-invalid-key'});await send('SHARE',{capture});
 const invalid=await failed();assert.match(invalid.error,/Authentication failed/);assert.ok(!invalid.chatId);pass('Actual invalid API key fails before chat creation');
 assert.equal(await worker.evaluate(()=>chrome.action.getBadgeText({})),'!');pass('Failure badge reflects asynchronous submission failure');
 await send('DISMISS');await settings({apiKey:original.apiKey,model:'share-synthetic-unavailable-model'});await send('SHARE',{capture});
 const model=await failed();assert.match(model.error,/configured model is unavailable/);assert.ok(!model.chatId);pass('Extension rejects unavailable model before creating a chat');
 await send('DISMISS');await settings({model:original.model});await browser.setOffline(true);await send('SHARE',{capture});const offline=await failed();assert.match(offline.error,/connection failed/);assert.ok(!offline.chatId);await browser.setOffline(false);pass('Interrupted/offline extension connection fails clearly with no automatic replay');
 await send('DISMISS');
 // Simulate a server-owned in-flight job while changing the configured server.
 // This is metadata-only state; no mocked Open WebUI endpoint or response is used.
 await driver.evaluate(async()=>chrome.storage.session.set({job:{id:'synthetic-job',state:'generating',serverUrl:'https://example.test',chatId:'synthetic-chat',startedAt:Date.now()}}));
 const changed=(await send('STATUS')).job;assert.equal(changed.state,'failed');assert.match(changed.error,/Server settings changed/);pass('Changing servers does not strand the submission lock or restart generation');
 await send('DISMISS');
 // A rejected convenience-tab call must not mark server-accepted generation failed.
 await settings({openAfterShare:true});
 await worker.evaluate(()=>{globalThis.originalCreateTab=chrome.tabs.create;chrome.tabs.create=async()=>{throw new Error('Synthetic tab creation failure');};});
 await send('SHARE',{capture,instructions:'Synthetic regression check. Reply with one short sentence.'});
 await until(async()=>{const {job}=await send('STATUS');if(job?.state==='failed')throw new Error(job.error);return job?.state==='done';});
 await worker.evaluate(()=>{chrome.tabs.create=globalThis.originalCreateTab;delete globalThis.originalCreateTab;});
 await settings({openAfterShare:original.openAfterShare});await send('DISMISS');
 pass('Failed convenience-tab opening does not interrupt real server generation');
 const stored=await driver.evaluate(async()=>JSON.stringify({local:await chrome.storage.local.get(null),session:await chrome.storage.session.get(null)}));assert.ok(!stored.includes(capture.markdown));pass('Failure paths do not persist captured content');
 await writeFile(path.join(root,'test-results/lifecycle.json'),JSON.stringify({results},null,2));
}finally{await browser.setOffline(false);await driver.evaluate(settings=>chrome.storage.local.set({settings}),original);await browser.close();}
