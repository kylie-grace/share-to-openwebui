// Production HTML/CSS/bundles in real Brave, with synthetic browser APIs and
// intercepted server data. This tests UI state; real API tests remain separate.
import { chromium } from 'playwright-core';
import { bravePath } from './browser-path.mjs';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { projectLinks } from '../src/publication.js';
const root = path.resolve(import.meta.dirname, '..');
const version = JSON.parse(await readFile(path.join(root, 'package.json'))).version;
const imageDirectory = path.join(root, 'docs/images', `v${version}`);
await mkdir(imageDirectory, { recursive: true });
for (const dir of ['temp', 'test-results', 'private/ui-profile', 'cache/ui']) await mkdir(path.join(root, dir), { recursive: true });
process.env.TEMP = process.env.TMP = process.env.TMPDIR = path.join(root, 'temp');
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname.slice(1);
  if (name === 'store-demo.html') { res.setHeader('Content-Type','text/html; charset=utf-8'); res.end(await readFile(path.join(root,'tests/fixtures/store-demo.html'))); return; }
  if (!/^(popup|options|help)\.(html|js)$|^style\.css$|^icons\/mark\.svg$/.test(name)) { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-Type', name.endsWith('.html') ? 'text/html; charset=utf-8' : name.endsWith('.css') ? 'text/css' : name.endsWith('.svg') ? 'image/svg+xml' : 'application/javascript');
  res.end(await readFile(path.join(root, 'dist/share-to-openwebui', name)));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const context = await chromium.launchPersistentContext(path.join(root, 'private/ui-profile'), {
  executablePath: bravePath(), headless: true, viewport: { width: 390, height: 600 }, colorScheme: 'light',
  args: [`--disk-cache-dir=${path.join(root, 'cache/ui')}`, '--no-first-run']
});
const errors = [], results = [];
context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
await context.addInitScript(({version}) => {
  const defaults = {serverUrl:'https://openwebui.example.org',apiKey:'synthetic-demo-key',model:'Your default model',defaultPrompt:'',openAfterShare:false,autoScreenshot:false,presets:[
    {name:'Draft a reply',prompt:'Draft a reply to this message. Do not send it.'}, {name:'Summarize',prompt:'Summarize the important points and next steps.'},
    {name:'Explain this',prompt:'Explain this clearly.'}, {name:'Review this',prompt:'Review this and identify issues and improvements.'}, {name:'Improve my draft',prompt:'Improve my unsent draft while preserving my meaning and voice.'}]};
  const state = window.demo = { settings: location.search.includes('unconfigured')?{...defaults,serverUrl:'',apiKey:'',model:''}:defaults, job: location.search.includes('pending')?{state:'saving',model:defaults.model}:null, captureCalls:0, captureError:'', captureDelay:0, shareError:'', modelsError:'', modelsCalls:0, expansionError:'', expandCalls:0, expanded:false, granted:true, removed:[] };
  Object.defineProperty(window, 'chrome', { value: {
    storage:{local:{get:async()=>({settings:state.settings}),set:async value=>{state.settings=value.settings;},remove:async()=>{state.settings=undefined;}}},
    permissions:{request:async()=>state.granted,getAll:async()=>({origins:[defaults.serverUrl+'/*']}),remove:async value=>{state.removed.push(value);return true;}},
    tabs:{query:async()=>[{id:1,title:'Garden planning — Gmail',url:'https://mail.google.com/mail/u/0/#synthetic'}]},
    runtime:{getManifest:()=>({version}),openOptionsPage:async()=>{state.openedSettings=true;},sendMessage:async request=>{
      if(request.type==='STATUS')return{ok:true,job:state.job};
      if(request.type==='DISMISS'){state.job=null;return{ok:true};}
      if(request.type==='MODELS'){
        state.modelsCalls++;await new Promise(resolve=>setTimeout(resolve,250));
        if(state.modelsError)return{ok:false,error:state.modelsError};
        return{ok:true,models:[{id:'Your default model',name:'Your default model',vision:false},{id:'Vision model',name:'Vision model',vision:true}]};
      }
      if(request.type==='EXPAND_GMAIL'){
        state.expandCalls++;await new Promise(resolve=>setTimeout(resolve,250));
        if(state.expansionError)return{ok:false,error:state.expansionError};state.expanded=true;return{ok:true,expansion:{messageCount:80}};
      }
      if(request.type==='CAPTURE'){
        state.captureCalls++;
        state.lastCapture=request;
        const failure=state.captureError, delay=state.captureDelay;
        await new Promise(resolve=>setTimeout(resolve,delay));
        if(failure)return{ok:false,error:failure};
        return{ok:true,capture:{title:request.mode==='selection'?'Selected text':'Garden planning — Gmail',kind:request.mode==='selection'?'selection':'gmail',messageCount:state.expanded?80:2,url:'https://mail.google.com/mail/u/0/',scope:'Displayed expanded thread and inline reply draft.',image:request.includeScreenshot?'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDmEAAAAASUVORK5CYII=':undefined,attachmentScope:'synthetic-scope',attachments:[{key:'synthetic-note',name:'garden-notes.txt',message:1,type:'text/plain'},{key:'synthetic-drive',name:'reference.pdf',message:2,reason:'Choose a downloaded copy of this Drive file.'}],markdown:'# Garden planning\n\n## Alex Example → Sam Example\nMonday, 9:30 AM\n\nCan you help with the community garden on Saturday? We will prepare the beds and plant herbs.\n\n## Unsent reply draft\nI can bring a trowel and arrive at nine.'}};
      }
      if(request.type==='SHARE'){
        state.lastShare=request;
        if(state.shareError)return{ok:false,error:state.shareError};
        state.job={state:'generating',chatId:'synthetic-demo-chat',serverUrl:defaults.serverUrl};return{ok:true,job:state.job};
      }
    }}
  }, configurable:true });
}, {version});
await context.route('https://openwebui.example.org/**', async route => {
  await new Promise(resolve => setTimeout(resolve, 350));
  const version = new URL(route.request().url()).pathname.endsWith('/version');
  await route.fulfill({contentType:'application/json',body:JSON.stringify(version?{version:'0.12.3'}:{data:[{id:'Your default model',name:'Your default model'},{id:'Vision model',name:'Vision model',capabilities:{vision:true}}]})});
});
try {
  const page = await context.newPage(), base = `http://127.0.0.1:${server.address().port}`;
  await page.goto(base+'/popup.html'); await page.locator('#share').waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.querySelector('#share').disabled);
  await page.getByRole('button',{name:'Draft a reply',exact:true}).click();
  assert.equal(await page.locator('#instructions').inputValue(),'Draft a reply to this message. Do not send it.');
  const shareBox=await page.locator('#share').boundingBox(); assert.ok(shareBox.y+shareBox.height<=600,'Share is visible without scrolling');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390,'No popup horizontal overflow');
  await page.screenshot({path:path.join(imageDirectory,'popup-light.png')});
  await page.emulateMedia({colorScheme:'dark'}); await page.screenshot({path:path.join(imageDirectory,'popup-dark.png')});
  await page.emulateMedia({colorScheme:'light'});
  assert.ok(await page.locator('#share-options').isHidden());assert.equal(await page.evaluate(()=>demo.modelsCalls),0);
  await page.locator('#toggle-options').click();assert.ok(await page.locator('#share-options').isVisible());assert.ok(await page.locator('#other-model').isHidden());assert.ok(await page.locator('#attachment-panel').isHidden());
  const extrasBox=await page.locator('#include-attachments').boundingBox(),dockBox=await page.locator('#share').boundingBox();assert.ok(extrasBox.y+extrasBox.height<=dockBox.y,'Newly revealed options scroll above the sticky Share button');
  await page.selectOption('#model-mode','other');assert.ok(await page.locator('#share').isDisabled());
  await page.waitForFunction(()=>document.querySelector('#share-model').options.length===3);
  await page.selectOption('#share-model','Vision model');assert.ok(await page.locator('#share').isEnabled());assert.equal(await page.evaluate(()=>demo.settings.model),'Your default model');
  results.push('Collapsed extras, lazy model discovery, per-share override and unchanged saved default');
  await page.locator('#include-screenshot').check();await page.waitForFunction(()=>document.querySelector('#preview-label').textContent.includes('text + screenshot'));
  assert.ok(await page.locator('#image').getAttribute('src'));assert.equal(await page.evaluate(()=>demo.lastCapture.includeScreenshot),true);
  await page.locator('#include-screenshot').uncheck();await page.waitForFunction(()=>!document.querySelector('#share').disabled);assert.equal(await page.locator('#image').getAttribute('src'),null);
  results.push('Optional screenshot supplements text and is removed cleanly when unchecked');
  await page.locator('#include-attachments').check();assert.ok(await page.locator('#attachment-panel').isVisible());assert.equal(await page.locator('#gmail-attachments input:checked').count(),0);
  await page.getByRole('checkbox',{name:'Include garden-notes.txt',exact:true}).check();assert.ok(await page.getByRole('checkbox',{name:'Include reference.pdf',exact:true}).isDisabled());
  await page.locator('#file-input').setInputFiles({name:'downloaded-note.txt',mimeType:'text/plain',buffer:Buffer.from('SYNTHETIC_PICKED_FILE')});
  await page.waitForFunction(()=>document.querySelector('#local-files').textContent.includes('downloaded-note.txt'));
  await page.locator('#include-attachments').uncheck();assert.equal(await page.locator('#local-files').textContent(),'');assert.equal(await page.locator('#gmail-attachments input:checked').count(),0);
  await page.locator('#include-attachments').check();await page.getByRole('checkbox',{name:'Include garden-notes.txt',exact:true}).check();
  await page.locator('#share-options').screenshot({path:path.join(imageDirectory,'share-options.png')});
  await page.locator('#file-input').setInputFiles({name:'downloaded-note.txt',mimeType:'text/plain',buffer:Buffer.from('SYNTHETIC_PICKED_FILE')});await page.waitForFunction(()=>document.querySelector('#local-files').textContent.includes('downloaded-note.txt'));
  await page.locator('#share').click();await page.waitForFunction(()=>!!demo.lastShare);
  const submitted=await page.evaluate(()=>demo.lastShare);assert.equal(submitted.model,'Vision model');assert.deepEqual(submitted.gmailAttachments.keys,['synthetic-note']);assert.equal(submitted.files[0].name,'downloaded-note.txt');assert.equal(Buffer.from(submitted.files[0].data.split(',')[1],'base64').toString(),'SYNTHETIC_PICKED_FILE');
  assert.equal(await page.evaluate(()=>demo.settings.model),'Your default model');assert.equal(await page.locator('#local-files').textContent(),'');
  await page.evaluate(()=>{demo.job=null;});await page.waitForFunction(()=>document.querySelector('#status').hidden);await page.selectOption('#model-mode','default');await page.locator('#preview-panel > summary').click();await page.locator('#recapture').click();await page.waitForFunction(()=>!document.querySelector('#share').disabled);
  await page.locator('#toggle-options').click();
  results.push('Attachment opt-in reveals unchecked checklist, downloaded-file picker, clearing and explicit selected-only submission');
  await page.locator('#expand-thread').click();assert.ok(await page.locator('#share').isDisabled());assert.ok(await page.locator('#mode').isDisabled());assert.ok(await page.locator('#expand-thread').isDisabled());
  await page.waitForFunction(()=>document.querySelector('#thread-note').textContent==='80 expanded messages');
  assert.equal(await page.locator('#mode').inputValue(),'markdown');assert.equal(await page.evaluate(()=>demo.expandCalls),1);assert.ok(await page.locator('#share').isEnabled());
  await page.evaluate(()=>{demo.expansionError='Gmail’s Expand all control was not found.';});await page.locator('#expand-thread').click();
  await page.waitForFunction(()=>document.querySelector('#status-text').textContent.includes('Expand all control'));assert.ok(await page.locator('#share').isDisabled());
  await page.evaluate(()=>{demo.expansionError='';});await page.locator('#expand-thread').click();await page.waitForFunction(()=>!document.querySelector('#share').disabled);
  results.push('Explicit thread expansion locks Share until recapture; selects whole-thread mode; failure prevents stale sharing');
  await page.getByRole('button',{name:'Settings',exact:true}).click();assert.ok(await page.evaluate(()=>demo.openedSettings));
  results.push('Popup layout, preset selection, settings button, light/dark screenshots');
  await page.evaluate(()=>{demo.captureError='No selected text. Select some text and try again.';demo.job={state:'done',chatId:'old-chat',serverUrl:'https://openwebui.example.org'};});
  await page.selectOption('#mode','selection'); await page.waitForTimeout(2300);
  assert.ok(await page.locator('#gmail-tools').isHidden());
  assert.match(await page.locator('#status-text').textContent(),/No selected text/);assert.ok(await page.locator('#conversation').isHidden());assert.ok(await page.locator('#share').isDisabled());
  results.push('Capture error survives job polling and hides unrelated conversation');
  await page.evaluate(()=>{demo.captureError='';demo.captureDelay=450;});
  await page.selectOption('#mode','markdown');
  await page.evaluate(()=>{demo.captureDelay=10;}); await page.selectOption('#mode','selection');
  await page.waitForTimeout(600); assert.equal(await page.locator('#page-title').textContent(),'Selected text');assert.ok(await page.locator('#share').isEnabled());
  await page.evaluate(()=>{demo.shareError='Authentication failed. Check your API key.';}); await page.locator('#share').click();
  await page.waitForTimeout(2200);assert.match(await page.locator('#status-text').textContent(),/Authentication failed/);assert.ok(await page.locator('#share').isEnabled());
  await page.evaluate(()=>{demo.shareError='';});await page.locator('#share').click();
  await page.waitForFunction(()=>document.querySelector('#status-text').textContent.includes('generating'));assert.ok(await page.locator('#share').isDisabled());
  assert.equal(await page.locator('#preview').textContent(),'');
  await page.evaluate(()=>{demo.job=null;});await page.waitForFunction(()=>document.querySelector('#status').hidden);assert.ok(await page.locator('#conversation').isHidden());
  results.push('Capture race keeps latest mode; failed submission is recoverable; accepted capture cleared');
  await page.goto(base+'/popup.html?pending');await page.waitForFunction(()=>document.querySelector('#status-text').textContent.includes('Sending capture'));
  assert.equal(await page.evaluate(()=>demo.captureCalls),0);assert.ok(await page.locator('#mode').isDisabled());assert.ok(await page.locator('#recapture').isDisabled());
  await page.evaluate(()=>{demo.job={state:'generating',model:demo.settings.model};});await page.waitForFunction(()=>demo.captureCalls===1);
  assert.ok(await page.locator('#mode').isEnabled());assert.ok(await page.locator('#share').isDisabled());
  results.push('Reopened popup defers capture while source/files are saving, then captures after server acknowledgement without enabling another Share');
  await page.goto(base+'/popup.html?unconfigured');await page.locator('#setup').waitFor({state:'visible'});
  assert.ok(await page.locator('#capture-controls').isHidden());assert.ok(await page.locator('.share-dock').isHidden());assert.equal(await page.evaluate(()=>demo.captureCalls),0);
  await page.getByRole('button',{name:'Set up connection',exact:true}).focus();await page.keyboard.press('Enter');assert.ok(await page.evaluate(()=>demo.openedSettings));
  await page.setViewportSize({width:390,height:360});await page.screenshot({path:path.join(imageDirectory,'first-run.png')});
  results.push('First-run setup is keyboard-accessible, hides advanced controls and performs no page capture');
  const helpRequests=[];const observeHelp=request=>helpRequests.push(request.url());context.on('request',observeHelp);
  const helpOpened=context.waitForEvent('page');await page.getByRole('link',{name:'Help',exact:true}).click();const help=await helpOpened;
  await help.locator('#privacy-policy h3').first().waitFor();assert.equal(await help.locator('#version').textContent(),'Version '+version);
  await help.setViewportSize({width:900,height:900});await help.screenshot({path:path.join(imageDirectory,'help.png')});
  assert.ok(await help.locator('#privacy-policy').textContent().then(text=>text.includes('external AI providers')&&text.includes('HTTP exposes')));
  const links=projectLinks();
  if(links){
    assert.ok(await help.locator('#project-links').isVisible());
    for(const [id,url] of [['source-link',links.repository],['issues-link',links.issues],['releases-link',links.releases]])assert.equal(await help.locator('#'+id).getAttribute('href'),url);
  }else{
    assert.ok(await help.locator('#project-links').isHidden());assert.equal(await help.locator('a[href*="github.com"]').count(),0,'No invented public repository link');
  }
  await help.getByRole('button',{name:'Open settings',exact:true}).click();assert.ok(await help.evaluate(()=>demo.openedSettings));
  assert.ok(helpRequests.every(url=>new URL(url).hostname==='127.0.0.1'),'Help makes no server/third-party requests');context.off('request',observeHelp);await help.close();
  results.push('Bundled Help/version/privacy opens from popup, opens Settings and shows only approved project links without making external requests');
  await page.setViewportSize({width:900,height:900});await page.goto(base+'/options.html');await page.waitForFunction(()=>document.querySelector('#server').value);
  await page.locator('#connect').click();assert.ok(await page.locator('#server').isDisabled());assert.ok(await page.locator('#save').isDisabled());
  await page.waitForFunction(()=>document.querySelector('#connection').textContent.includes('2 models'));
  await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#status-text').textContent.startsWith('Settings saved'));
  await page.locator('#show-key').click();assert.equal(await page.locator('#key').getAttribute('type'),'text');await page.locator('#show-key').click();
  await page.locator('#key').fill('different-synthetic-key');await page.locator('#save').click();
  assert.match(await page.locator('#status-text').textContent(),/Connect and refresh/);
  await page.locator('#key').fill('synthetic-demo-key');await page.locator('#connect').click();
  await page.waitForFunction(()=>!document.querySelector('#connect').disabled);
  await page.locator('#default-prompt').fill('Summarize the important points and next steps.');await page.locator('#save').click();
  await page.waitForFunction(()=>document.querySelector('#status-text').textContent.startsWith('Settings saved'));
  await page.screenshot({path:path.join(imageDirectory,'settings.png'),fullPage:true});
  await page.setViewportSize({width:1280,height:800});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(imageDirectory,'store-settings.png')});
  await page.setViewportSize({width:900,height:900});
  results.push('Connection freezes credentials/save, dynamic models, key visibility, changed key requires verification');
  await page.evaluate(()=>{demo.granted=false;});await page.locator('#server').fill('https://another.example.org');await page.locator('#connect').click();
  await page.waitForFunction(()=>document.querySelector('#status-text').textContent.includes('declined'));assert.equal(await page.locator('#server').isDisabled(),false);
  await page.setViewportSize({width:420,height:850});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),420,'No narrow settings horizontal overflow');
  await page.locator('#revoke').click();await page.waitForFunction(()=>document.querySelector('#server').value==='');assert.equal(await page.locator('#key').inputValue(),'');
  results.push('Declined permission, narrow settings, forget credentials');
  await page.setViewportSize({width:1280,height:800});await page.goto(base+'/store-demo.html');
  const demoFrame=page.frameLocator('iframe');await demoFrame.locator('#share').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#share')?.disabled===false);
  await demoFrame.getByRole('button',{name:'Summarize',exact:true}).click();await page.screenshot({path:path.join(imageDirectory,'store-popup.png')});
  await demoFrame.locator('#toggle-options').click();await demoFrame.locator('#model-mode').selectOption('other');await demoFrame.locator('#include-attachments').check();await demoFrame.getByRole('checkbox',{name:'Include garden-notes.txt',exact:true}).check();
  await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#share-model').options.length===3);await demoFrame.locator('#share-model').selectOption('Vision model');await page.screenshot({path:path.join(imageDirectory,'store-extras.png')});
  await page.setViewportSize({width:440,height:280});await page.setContent('<style>body{margin:0}</style>'+await readFile(path.join(imageDirectory,'store-tile.svg'),'utf8'));await page.screenshot({path:path.join(imageDirectory,'store-tile.png')});
  await writeFile(path.join(imageDirectory,'store-icon.png'),await readFile(path.join(root,'dist/share-to-openwebui/icons/128.png')));
  assert.deepEqual(errors,[],'No uncaught UI errors');
  await writeFile(path.join(root,'test-results/ui.json'),JSON.stringify({browser:await context.browser().version(),results},null,2));
  console.log(JSON.stringify({passed:results.length,results},null,2));
} finally { await context.close(); await new Promise(resolve=>server.close(resolve)); }
