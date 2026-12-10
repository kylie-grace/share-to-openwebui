// Requires the normal installed/configured Brave test profile. At the checkpoint,
// open the pinned popup and click Expand thread. All Gmail content is intercepted
// synthetic DOM; the share then uses the actual configured Open WebUI server.
import { chromium } from 'playwright-core';
import { bravePath } from './browser-path.mjs';
import { OpenWebUI } from '../src/api/openwebui.js';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'..'),id='abfkpgcgdhbjgbbpllblaajaokehlgjf';
process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const config=JSON.parse(await readFile(path.join(root,'private/server.json'))),apiKey=(await readFile(path.join(root,'private/openwebui-api-key.txt'),'utf8')).trim();
const api=new OpenWebUI({...config,apiKey}),results=[];
const browser=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{executablePath:bravePath(),headless:false,ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1100,height:850},args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run','--no-default-browser-check']});
const driver=await browser.newPage();await driver.goto(`chrome-extension://${id}/options.html`);
const original=await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings);
const send=(type,payload={})=>driver.evaluate(({type,payload})=>chrome.runtime.sendMessage({type,...payload}),{type,payload});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,timeout=180000){const deadline=Date.now()+timeout;while(Date.now()<deadline){const value=await fn();if(value)return value;await delay(200);}throw new Error('Gmail/status integration checkpoint timed out');}
const pass=name=>{results.push(name);console.log('PASS',name);};
try{
 await driver.evaluate(async()=>{const {settings}=await chrome.storage.local.get('settings');await chrome.storage.local.set({settings:{...settings,openAfterShare:false}});});
 await send('DISMISS');
 for(const page of browser.pages())if(page!==driver)await page.close();
 await browser.route('https://mail.google.com/**',async route=>route.fulfill({contentType:'text/html',body:await readFile(path.join(root,'tests/fixtures/gmail-expansion.html'))}));
 const page=await browser.newPage();await page.goto('https://mail.google.com/mail/u/0/#synthetic-long-thread');await page.bringToFront();
 console.log('READY_FOR_NATIVE_EXPAND: open the pinned extension popup and click Expand thread.');
 await until(()=>page.evaluate(()=>fixture.expandClicks===1&&[...document.querySelectorAll('.a3s')].every(body=>!body.hidden)));
 // Let the popup confirm the settled expansion and refresh its own preview first.
 await delay(900);
 const tabId=await driver.evaluate(async url=>(await chrome.tabs.query({})).find(tab=>tab.url===url)?.id,page.url());
 const capture=(await send('CAPTURE',{tabId,mode:'markdown'})).capture;
 assert.equal(capture.messageCount,80);assert.ok(capture.markdown.includes('MESSAGE-80-SYNTHETIC'));
 assert.equal(await page.locator('#draft').textContent(),'UNSENT_SYNTHETIC_DRAFT');assert.equal(await page.evaluate(()=>fixture.dangerClicks),0);
 pass('Native installed popup expands all 80 fixture messages through the real extension, preserving the draft');
 await page.bringToFront();
 assert.ok((await send('SHARE',{capture,instructions:'Synthetic integration check. Reply with one short sentence confirming the garden thread was received. Do not use tools.'})).ok);
 const job=await until(async()=>{const reply=await send('STATUS'),job=reply.job;if(job?.state==='failed')throw new Error(job.error);return job?.state==='done'?job:false;});
 const saved=await api.chat(job.chatId),source=saved.chat.history.messages[job.userId].content;
 assert.ok(source.includes('MESSAGE-80-SYNTHETIC'));assert.ok(!source.replaceAll('\\_','_').includes('HIDDEN_QUOTE'));
 assert.ok(Number.isFinite(job.completedAt));
 let worker=browser.serviceWorkers().find(worker=>worker.url()===`chrome-extension://${id}/background.js`);
 assert.equal(await worker.evaluate(()=>chrome.action.getBadgeText({})),'✓');
 const alarm=await worker.evaluate(()=>chrome.alarms.get('clear-success'));assert.equal(alarm.scheduledTime,job.completedAt+30000);
 pass('Expanded capture produces a persisted real-server response and schedules success expiry at 30 seconds');
 await writeFile(path.join(root,'private/gmail-status-job.json'),JSON.stringify(job));
 const cdp=await browser.newCDPSession(page);let versions=[],stoppedAt=0,alarmWake=false;
 cdp.on('ServiceWorker.workerVersionUpdated',event=>{
   versions=event.versions;
   if(stoppedAt&&Date.now()>stoppedAt+500&&event.versions.some(version=>version.scriptURL===`chrome-extension://${id}/background.js`&&version.runningStatus==='running'))alarmWake=true;
 });
 await cdp.send('ServiceWorker.enable');await delay(150);
 const version=versions.find(version=>version.scriptURL===`chrome-extension://${id}/background.js`&&version.runningStatus==='running');assert.ok(version,'Extension worker available to suspend');
 await driver.close();stoppedAt=Date.now();await cdp.send('ServiceWorker.stopWorker',{versionId:version.versionId});
 console.log('WAITING_FOR_BACKGROUND_AUTO_CLEAR: popup and options closed; worker stopped; no STATUS polling.');
 await until(()=>alarmWake,45000);
 worker=await until(()=>browser.serviceWorkers().find(worker=>worker.url()===`chrome-extension://${id}/background.js`),10000);
 await until(async()=>await worker.evaluate(async()=>!(await chrome.storage.session.get('job')).job&&await chrome.action.getBadgeText({})===''),10000);
 pass('Browser alarm wakes suspended worker and clears badge/status without popup, options or STATUS polling');
 const evidence={browser:browser.browser().version(),results,alarmWakeObserved:true,expiryDelayMs:Date.now()-job.completedAt};
 await writeFile(path.join(root,'test-results/gmail-status-e2e.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
}finally{
 const restore=await browser.newPage();await restore.goto(`chrome-extension://${id}/options.html`);await restore.evaluate(settings=>chrome.storage.local.set({settings}),original);await browser.close();
}
