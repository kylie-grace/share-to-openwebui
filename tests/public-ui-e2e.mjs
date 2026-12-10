// Installed Brave and real extension APIs. The toolbar Help checkpoint is native;
// first-run checks temporarily clear settings in the isolated profile, then restore.
import {chromium} from 'playwright-core';import {bravePath} from './browser-path.mjs';
import {readFile,writeFile} from 'node:fs/promises';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';
import {projectLinks} from '../src/publication.js';
const root=path.resolve(import.meta.dirname,'..'),id='abfkpgcgdhbjgbbpllblaajaokehlgjf';
process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const server=http.createServer(async(req,res)=>{res.writeHead(200,{'Content-Type':'text/html'});res.end(await readFile(path.join(root,'tests/fixtures/article.html')));});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const context=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{executablePath:bravePath(),headless:false,ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1100,height:850},args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run','--no-default-browser-check']});
const driver=await context.newPage();await driver.goto(`chrome-extension://${id}/options.html`);
const original=await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings),results=[];
const pass=name=>{results.push(name);console.log('PASS',name);};
async function until(fn,timeout=300000){const end=Date.now()+timeout;while(Date.now()<end){const value=await fn();if(value)return value;await new Promise(resolve=>setTimeout(resolve,200));}throw new Error('Native public UI checkpoint timed out');}
try{
 const status=await driver.evaluate(()=>chrome.runtime.sendMessage({type:'STATUS'}));assert.ok(!['saving','submitting','generating'].includes(status.job?.state),'No share in flight');
 await driver.evaluate(()=>chrome.runtime.sendMessage({type:'DISMISS'}));
 for(const page of context.pages())if(page!==driver)await page.close();
 const source=await context.newPage();await source.goto(`http://127.0.0.1:${server.address().port}/garden`);await source.bringToFront();
 console.log('READY_NATIVE_HELP: open the pinned extension popup and click the question-mark Help link.');
 const help=await until(()=>context.pages().find(page=>page.url()===`chrome-extension://${id}/help.html`));
 await help.locator('#privacy-policy h3').first().waitFor();const manifestVersion=await help.evaluate(()=>chrome.runtime.getManifest().version);
 assert.equal(await help.locator('#version').textContent(),'Version '+manifestVersion);
 const links=projectLinks();if(links){assert.ok(await help.locator('#project-links').isVisible());assert.equal(await help.locator('#source-link').getAttribute('href'),links.repository);}else assert.ok(await help.locator('#project-links').isHidden());
 assert.ok((await help.locator('#privacy-policy').textContent()).includes('external AI providers'));pass('Native installed toolbar opens bundled Help with correct version and full privacy policy');
 const worker=context.serviceWorkers().find(worker=>worker.url()===`chrome-extension://${id}/background.js`);let captures=0;
 await worker.evaluate(()=>{globalThis.originalCaptureAPI=chrome.scripting.executeScript;globalThis.publicUICaptureCalls=0;chrome.scripting.executeScript=async(...args)=>{globalThis.publicUICaptureCalls++;return globalThis.originalCaptureAPI(...args);};});
 await driver.evaluate(()=>chrome.storage.local.remove('settings'));await driver.reload();
 const welcome=await context.newPage();await welcome.goto(`chrome-extension://${id}/popup.html`);await welcome.locator('#setup').waitFor({state:'visible'});
 assert.ok(await welcome.locator('#capture-controls').isHidden());captures=await worker.evaluate(()=>globalThis.publicUICaptureCalls);assert.equal(captures,0);pass('Actual unconfigured extension shows first-run setup without injecting into a tab');
 await welcome.locator('#setup-open').click();await driver.waitForFunction(()=>document.querySelector('#server').value==='');pass('First-run setup opens the actual connection options');
 await context.setOffline(true);await help.reload();await help.locator('#privacy-policy h3').first().waitFor();assert.equal(await help.locator('#version').textContent(),'Version '+manifestVersion);await context.setOffline(false);pass('Bundled Help and privacy still load with the browser offline');
 await help.locator('#open-settings').click();assert.ok(await driver.locator('#server').isVisible());
 await worker.evaluate(()=>{chrome.scripting.executeScript=globalThis.originalCaptureAPI;delete globalThis.originalCaptureAPI;delete globalThis.publicUICaptureCalls;});
 await writeFile(path.join(root,'test-results/public-ui-e2e.json'),JSON.stringify({browser:context.browser().version(),extension:manifestVersion,results},null,2));
}finally{await context.setOffline(false);await driver.evaluate(settings=>chrome.storage.local.set({settings}),original);await context.close();await new Promise(resolve=>server.close(resolve));}
