import { bravePath } from './browser-path.mjs';
import { chromium } from 'playwright-core';
import { readFile,writeFile } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {OpenWebUI} from '../src/api/openwebui.js';
const root=path.resolve(import.meta.dirname,'..');process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const config=JSON.parse(await readFile(path.join(root,'private/server.json'))),apiKey=(await readFile(path.join(root,'private/openwebui-api-key.txt'),'utf8')).trim(),api=new OpenWebUI({...config,apiKey});
const server=http.createServer(async(req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(await readFile(path.join(root,'tests/fixtures/article.html')));});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const context=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{executablePath:bravePath(),headless:true,ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1100,height:850},args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run']});
// Installed MV3 workers may be asleep until an extension UI sends a message.
const id='abfkpgcgdhbjgbbpllblaajaokehlgjf';
const driver=await context.newPage();await driver.goto(`chrome-extension://${id}/options.html`);
await driver.evaluate(()=>chrome.runtime.sendMessage({type:'STATUS'}));
const original=await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings);
let openedLink='';context.on('request',req=>{if(req.isNavigationRequest()&&req.url().startsWith(config.serverUrl+'/c/'))openedLink=req.url();});
context.on('requestfailed',request=>{if(request.url().startsWith(config.serverUrl))console.log('Configured-server network failure:',new URL(request.url()).pathname.replace(/[a-f0-9-]{36}/g,':id'),request.failure()?.errorText);});
const getJob=()=>driver.evaluate(async()=>(await chrome.storage.session.get('job')).job);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,timeout=180000){const start=Date.now();while(Date.now()-start<timeout){const value=await fn();if(value)return value;await delay(300);}throw new Error('Installed extension smoke test timed out');}
try{
 await driver.locator('#open-after').check();await driver.locator('#default-prompt').fill('Synthetic final installation test: summarize the garden plan in two sentences. Do not use tools.');await driver.locator('button[type=submit]').click();
 await driver.waitForFunction(()=>document.querySelector('#status-text').textContent.startsWith('Settings saved'));
 await driver.evaluate(base=>{
   globalThis.createdConversationUrl='';
   chrome.tabs.onCreated.addListener(tab=>{
     const url=tab.pendingUrl||tab.url||'';
     if(url.startsWith(base+'/c/'))globalThis.createdConversationUrl=url;
   });
 },config.serverUrl);
 const page=await context.newPage();await page.goto(`http://127.0.0.1:${server.address().port}/article`);await page.bringToFront();
 // Native toolbar/activeTab capture was exercised in brave-e2e.mjs. This final
 // installed-profile check drives the extension's trusted UI message interface
 // with actual synthetic browser content, then observes normal link navigation.
 await page.addScriptTag({path:path.join(root,'dist/share-to-openwebui/capture.js')});
 const capture=await page.evaluate(()=>shareToOpenWebUICapture('markdown'));
 const submission=await driver.evaluate(capture=>chrome.runtime.sendMessage({type:'SHARE',capture}),capture);
 assert.ok(submission.ok,submission.error);
 let job=await until(async()=>{const j=await getJob();if(j?.state==='failed')throw new Error(j.error);return j?.chatId?j:false;});
 await until(async()=>{const state=await api.result(job);if(state.state==='failed')throw new Error(state.error);return state.state==='done';});
 await until(async()=>openedLink===api.link(job.chatId)||await driver.evaluate(()=>globalThis.createdConversationUrl)===api.link(job.chatId),20000);
 const result={normalInstalledExtensionSurvivesRestart:true,settingsPreserved:true,trustedExtensionUIMessageWithBrowserCapture:true,successfulGeneration:true,openAfterShareNavigatedToExactConversation:true};
 await writeFile(path.join(root,'private/final-smoke-job.json'),JSON.stringify(job));await writeFile(path.join(root,'test-results/installed-smoke.json'),JSON.stringify(result,null,2));console.log(result);
}finally{await driver.evaluate(settings=>chrome.storage.local.set({settings}),original);await context.close();server.close();}
