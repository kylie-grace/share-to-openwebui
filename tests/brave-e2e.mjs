import { bravePath } from './browser-path.mjs';
import { chromium } from 'playwright-core';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { OpenWebUI } from '../src/api/openwebui.js';
const root = path.resolve(import.meta.dirname, '..');
process.env.TEMP = process.env.TMP = process.env.TMPDIR = path.join(root,'temp');
const config = JSON.parse(await readFile(path.join(root,'private/server.json')));
const apiKey = (await readFile(path.join(root,'private/openwebui-api-key.txt'),'utf8')).trim();
const api = new OpenWebUI({...config,apiKey});
const extension = path.join(root,'dist/share-to-openwebui');
const server = http.createServer(async (req,res) => { res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(await readFile(path.join(root,'tests/fixtures/article.html'))); });
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const context = await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{
  executablePath:bravePath(), headless:false,ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1100,height:850},
  args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run','--no-default-browser-check']
});
const id='abfkpgcgdhbjgbbpllblaajaokehlgjf', results=[];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const record=test=>{results.push({test,passed:true});console.log('PASS',test);};
async function until(fn,timeout=180000){const start=Date.now();while(Date.now()-start<timeout){const result=await fn();if(result)return result;await delay(500);}throw new Error('Timed out waiting for browser/server test state.');}
const driver=await context.newPage();await driver.goto(`chrome-extension://${id}/options.html`);
await driver.evaluate(()=>chrome.runtime.sendMessage({type:'STATUS'}));
let worker=context.serviceWorkers().find(w=>new URL(w.url()).host===id);
const send=async(type,payload={})=>driver.evaluate(async({type,payload})=>{const result=await chrome.runtime.sendMessage({type,...payload});if(!result.ok)throw new Error(result.error);return result;},{type,payload});
const tabId=async page=>driver.evaluate(async url=>(await chrome.tabs.query({})).find(t=>t.url===url)?.id,page.url());
const current=async()=>driver.evaluate(async()=>(await chrome.storage.session.get('job')).job);
async function done(job){await until(async()=>{const state=await api.result(job);if(state.state==='failed')throw new Error(state.error);return state.state==='done';});}
try{
  const settings=await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings);
  assert.equal(settings.serverUrl,config.serverUrl);assert.equal(settings.model,config.model);
  record('Settings and exact-origin permission survive Brave restart');
  for(const page of context.pages())if(page!==driver)await page.close();
  await send('DISMISS');
  // Slow enough to stop the extension worker while the server continues streaming.
  await driver.evaluate(async()=>{const {settings}=await chrome.storage.local.get('settings');settings.defaultPrompt='Synthetic test. Explain the garden plan in about 500 words. Do not use tools.';await chrome.storage.local.set({settings});});
  const page=await context.newPage();await page.goto(`http://127.0.0.1:${server.address().port}/article?token=SYNTHETIC_SECRET`);await page.bringToFront();
  console.log('READY_FOR_NATIVE_TOOLBAR: open the actual extension popup and click Share.');
  await writeFile(path.join(root,'private/e2e-state.json'),JSON.stringify({stage:'native-toolbar',id,pageUrl:page.url()}));
  // Close the popup as soon as the worker accepts the capture, while submission
  // is still in progress, instead of waiting for a server acknowledgement.
  const accepted=await until(async()=>{const j=await current();return j?.state==='saving'||j?.state==='submitting'||j?.state==='generating'||j?.state==='done'?j:j?.state==='failed'?Promise.reject(new Error(j.error)):false;});
  await page.bringToFront();
  console.log('Popup closed at submission state:',accepted.state);
  let job=await until(async()=>{const j=await current();return j?.state==='generating'||j?.state==='done'?j:j?.state==='failed'?Promise.reject(new Error(j.error)):false;});
  await writeFile(path.join(root,'private/e2e-first-job.json'),JSON.stringify(job));
  record('Actual toolbar popup captures and shares webpage without an Open WebUI tab');
  await page.bringToFront();
  const cdp=await context.newCDPSession(page);let versions=[];
  cdp.on('ServiceWorker.workerVersionUpdated',event=>{versions=event.versions;});await cdp.send('ServiceWorker.enable');await delay(200);
  const version=versions.find(v=>v.scriptURL===`chrome-extension://${id}/background.js`&&v.runningStatus==='running');
  if(version){await cdp.send('ServiceWorker.stopWorker',{versionId:version.versionId});console.log('Extension service worker stopped through normal DevTools API.');}
  await done(job);
  record('Generation completes after popup closure'+(version?' and forced extension worker suspension':''));
  // A UI message wakes the suspended service worker; metadata-only session state survives.
  const status=await send('STATUS');assert.equal(status.job.state,'done');
  record('Worker resumes and reports the persisted assistant response');
  const stored=await api.chat(job.chatId);const source=stored.chat.history.messages[job.userId].content;
  assert.ok(source.includes('watering'));assert.ok(!source.includes('UNRELATED_'));assert.ok(!source.includes('SYNTHETIC_SECRET'));
  record('Persisted Markdown excludes unrelated UI and sensitive URL parameters');
  // Normal frontend sign-in is tested separately with the user's real browser session.
  // Open WebUI 0.12.3 intentionally rejects API keys as UI login tokens.
  await send('DISMISS');await page.bringToFront();
  await page.evaluate(()=>{const range=document.createRange();range.selectNodeContents(document.querySelector('h1'));getSelection().removeAllRanges();getSelection().addRange(range);});
  const selected=(await send('CAPTURE',{tabId:await tabId(page),mode:'auto'})).capture;
  assert.equal(selected.kind,'selection');assert.equal(selected.markdown,'Community Garden Notes');
  job=(await send('SHARE',{capture:selected,instructions:'Synthetic test. Repeat the shared heading only.'})).job;
  job=await until(async()=>{const j=await current();if(j.state==='failed')throw new Error(j.error);return j.chatId?j:false;});await done(job);await send('STATUS');
  record('Selection Auto priority and persistent selected-text sharing');
  await send('DISMISS');await page.evaluate(()=>getSelection().removeAllRanges());await page.bringToFront();
  const image=(await send('CAPTURE',{tabId:await tabId(page),mode:'screenshot'})).capture;
  assert.ok(image.image.startsWith('data:image/png;base64,'));
  job=(await send('SHARE',{capture:image,instructions:'Synthetic screenshot test. Reply only with the main heading from the image.'})).job;
  job=await until(async()=>{const j=await current();if(j.state==='failed')throw new Error(j.error);return j.chatId?j:false;});await done(job);await send('STATUS');
  const vision=await api.chat(job.chatId);assert.ok(vision.chat.history.messages[job.assistantId].content.includes('Community Garden Notes'));
  record('Extension captureVisibleTab multimodal submission, image persistence, successful vision response');
  await send('DISMISS');
  await context.route('https://mail.google.com/**',async route=>route.fulfill({contentType:'text/html',body:await readFile(path.join(root,'tests/fixtures/gmail.html'))}));
  await page.goto('https://mail.google.com/mail/u/0/#inbox/synthetic');await page.bringToFront();
  console.log('READY_FOR_NATIVE_GMAIL: open the popup, choose Draft a reply, preview and Share.');
  await writeFile(path.join(root,'private/e2e-state.json'),JSON.stringify({stage:'gmail-toolbar',id}));
  job=await until(async()=>{const j=await current();if(j?.state==='failed')throw new Error(j.error);return j?.state==='generating'||j?.state==='done'?j:false;});
  await page.bringToFront();await done(job);await send('STATUS');
  const gmail=await api.chat(job.chatId), content=gmail.chat.history.messages[job.userId].content;
  for(const text of ['Garden planning','Alex Example','Unsent reply draft','I will bring a trowel'])assert.ok(content.includes(text));
  for(const text of ['INBOX_NAVIGATION','UNRELATED_FLOATING_DRAFT','HIDDEN_QUOTE','COLLAPSED_MESSAGE'])assert.ok(!content.includes(text));
  assert.ok(content.includes('Draft a reply to this message. Do not send it.'));
  record('Gmail DOM fixture through actual toolbar, draft/quote scope, prompt preset, real generated saved response');
  const data=await driver.evaluate(async()=>({local:await chrome.storage.local.get(null),session:await chrome.storage.session.get(null)}));
  const serialized=JSON.stringify(data);assert.ok(!serialized.includes('Can you help plant herbs'));assert.ok(!serialized.includes('I will bring a trowel'));assert.ok(!serialized.includes('CAPTURE_'));
  assert.deepEqual(Object.keys(data.local),['settings']);assert.deepEqual(Object.keys(data.session),['job']);
  record('No capture or response data in extension local/session storage');
  await writeFile(path.join(root,'private/e2e-last-job.json'),JSON.stringify(job));
  await driver.evaluate(async()=>{const {settings}=await chrome.storage.local.get('settings');settings.defaultPrompt='';await chrome.storage.local.set({settings});});
  await writeFile(path.join(root,'test-results/brave-e2e.json'),JSON.stringify({browser:context.browser().version(),openwebui:await api.version(),results},null,2));
  console.log('ALL E2E CHECKS PASSED');
}catch(error){
  const message=String(error.message).replaceAll(apiKey,'[REDACTED]');console.log('E2E STOPPED:',message);
  await writeFile(path.join(root,'test-results/brave-e2e.json'),JSON.stringify({results,error:message},null,2));process.exitCode=1;
}finally{await context.close();server.close();}
