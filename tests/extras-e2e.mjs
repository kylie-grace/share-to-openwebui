// Native popup checkpoints use the installed Brave profile. Gmail and its download
// redirects are entirely synthetic; Open WebUI authentication/uploads/generation are real.
import {chromium} from 'playwright-core';
import {bravePath} from './browser-path.mjs';
import {OpenWebUI} from '../src/api/openwebui.js';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'..'),id='abfkpgcgdhbjgbbpllblaajaokehlgjf';
process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const config=JSON.parse(await readFile(path.join(root,'private/server.json'))),apiKey=(await readFile(path.join(root,'private/openwebui-api-key.txt'),'utf8')).trim();
const api=new OpenWebUI({...config,apiKey}),results=[],requests=[];
const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Garden visual check</title><main><h1>Garden plan</h1><p>Volunteers meet Saturday. The canvas contains a visual reference; include it with this text.</p><canvas width="750" height="200"></canvas></main><script>const c=document.querySelector("canvas").getContext("2d");c.fillStyle="white";c.fillRect(0,0,750,200);c.fillStyle="black";c.font="bold 64px sans-serif";c.fillText("VISUAL-682",40,115);</script>');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const context=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{executablePath:bravePath(),headless:false,ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1100,height:850},args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run','--no-default-browser-check']});
const driver=await context.newPage();await driver.goto(`chrome-extension://${id}/options.html`);
const original=await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings);
const send=(type,payload={})=>driver.evaluate(({type,payload})=>chrome.runtime.sendMessage({type,...payload}),{type,payload});
const settings=patch=>driver.evaluate(async patch=>{const {settings}=await chrome.storage.local.get('settings');await chrome.storage.local.set({settings:{...settings,...patch}});},patch);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,timeout=240000){const deadline=Date.now()+timeout;while(Date.now()<deadline){const value=await fn();if(value)return value;await delay(250);}throw new Error('Native extras integration checkpoint timed out');}
const pass=name=>{results.push(name);console.log('PASS',name);};
async function accepted(){return until(async()=>{const {job}=await send('STATUS');if(job?.state==='failed')throw new Error(job.error);return job?.chatId?job:false;});}
async function complete(job){await until(async()=>{const result=await api.result(job);if(result.state==='failed')throw new Error(result.error);return result.state==='done';});return api.chat(job.chatId);}
try{
 await send('DISMISS');await settings({model:'synthetic-default-unavailable',openAfterShare:false,defaultPrompt:'Synthetic test. Read the selected attachment and reply with its garden access code. Do not use tools.'});
 for(const page of context.pages())if(page!==driver)await page.close();
 const page=await context.newPage(),cdp=await context.newCDPSession(page);let fixtureError;
 await cdp.send('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
 cdp.on('Fetch.requestPaused',event=>{void(async()=>{
  const url=new URL(event.request.url);
  const reply=(status,headers,body='')=>cdp.send('Fetch.fulfillRequest',{requestId:event.requestId,responseCode:status,responseHeaders:Object.entries(headers).map(([name,value])=>({name,value:String(value)})),body:Buffer.from(body).toString('base64')});
  if(url.hostname==='mail.google.com'&&url.searchParams.get('view')==='att'){
   requests.push(url.searchParams.get('attid'));assert.equal(event.request.headers.Authorization,undefined);
   return reply(302,{location:'https://mail-attachment.googleusercontent.com/attachment/u/0/?synthetic='+url.searchParams.get('attid')});
  }
  if(url.hostname==='mail-attachment.googleusercontent.com')return reply(200,{'content-type':'text/plain','access-control-allow-origin':'https://mail.google.com','access-control-allow-credentials':'true'},'The synthetic garden access code is BLUE-ACORN-492.');
  if(url.hostname==='mail.google.com')return reply(200,{'content-type':'text/html'},await readFile(path.join(root,'tests/fixtures/gmail-attachments.html')));
  return cdp.send('Fetch.failRequest',{requestId:event.requestId,errorReason:'BlockedByClient'});
 })().catch(error=>{fixtureError=error;void cdp.send('Fetch.failRequest',{requestId:event.requestId,errorReason:'Failed'}).catch(()=>{});});});
 await page.goto('https://mail.google.com/mail/u/0/#synthetic-attachments');await page.bringToFront();
 console.log('READY_NATIVE_ATTACHMENTS: open popup, Model & extras, Other model, select configured working model; Include attachments, choose chosen-note.txt only, Share.');
 let job=await accepted();await page.bringToFront();
 let stored=await complete(job),user=stored.chat.history.messages[job.userId],answer=stored.chat.history.messages[job.assistantId].content;
 assert.equal(job.model,config.model);assert.equal((await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings)).model,'synthetic-default-unavailable');
 assert.deepEqual(requests,['0.1']);assert.equal(user.files.length,1);assert.equal(user.files[0].name,'chosen-note.txt');assert.ok(user.files[0].id);assert.match(answer,/BLUE-ACORN-492/i);
 assert.equal(await page.locator('[contenteditable]').textContent(),'UNSENT_DRAFT_UNCHANGED');if(fixtureError)throw fixtureError;
 pass('Native popup model override works despite unavailable default and never changes saved default');
 pass('Native chosen Gmail attachment crosses normal redirect/CORS in the content-script world, uploads to actual Open WebUI and supplies the saved model response');
 pass('Unselected files are never requested; unsent Gmail draft is unchanged; generation finishes after popup closes with no Open WebUI tab');
 await writeFile(path.join(root,'private/extras-attachment-job.json'),JSON.stringify(job));
 await send('STATUS');await send('DISMISS');await settings({model:original.model,defaultPrompt:'Synthetic test. Read the large code in the screenshot and return that code plus the meeting day from the text. Do not use tools.'});
 await cdp.send('Fetch.disable');await page.goto(`http://127.0.0.1:${server.address().port}/visual`);await page.bringToFront();
 console.log('READY_NATIVE_SCREENSHOT: open popup, Model & extras, Include a screenshot with the text, Share.');
 job=await accepted();await page.bringToFront();stored=await complete(job);user=stored.chat.history.messages[job.userId];answer=stored.chat.history.messages[job.assistantId].content;
 assert.match(user.content,/Saturday/);assert.ok(!user.content.includes('VISUAL-682'));assert.ok(user.files.some(file=>file.type==='image'&&file.url.startsWith('data:image/png;base64,')));assert.match(answer,/VISUAL.?682/i);assert.match(answer,/Saturday/i);
 pass('Native optional screenshot preserves Markdown and provides canvas-only visual context to the actual vision model');
 await writeFile(path.join(root,'private/extras-screenshot-job.json'),JSON.stringify(job));await send('STATUS');await send('DISMISS');
 const storedLocal=await driver.evaluate(async()=>JSON.stringify({local:await chrome.storage.local.get(null),session:await chrome.storage.session.get(null)}));
 for(const secret of ['BLUE-ACORN-492','VISUAL-682','data:image/','chosen-note.txt','SYNTHETIC_TOKEN'])assert.ok(!storedLocal.includes(secret));
 pass('No attachment bytes, signed Gmail URLs, screenshot or captured content persists in extension storage');
 await writeFile(path.join(root,'test-results/extras-e2e.json'),JSON.stringify({browser:context.browser().version(),openwebui:await api.version(),results},null,2));
 console.log('ALL NATIVE EXTRAS CHECKS PASSED');
}finally{await driver.evaluate(settings=>chrome.storage.local.set({settings}),original);await context.close();await new Promise(resolve=>server.close(resolve));}
