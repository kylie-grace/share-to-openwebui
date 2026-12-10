// Real Open WebUI and installed Brave worker. Only synthetic files are uploaded.
import {chromium} from 'playwright-core';
import {bravePath} from './browser-path.mjs';
import {OpenWebUI} from '../src/api/openwebui.js';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'..'),id='abfkpgcgdhbjgbbpllblaajaokehlgjf';
process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const config=JSON.parse(await readFile(path.join(root,'private/server.json'))),apiKey=(await readFile(path.join(root,'private/openwebui-api-key.txt'),'utf8')).trim(),api=new OpenWebUI({...config,apiKey});
const context=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{executablePath:bravePath(),headless:true,ignoreDefaultArgs:['--disable-extensions'],args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run']});
const driver=await context.newPage();await driver.goto(`chrome-extension://${id}/options.html`);
const original=await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings),results=[];
const send=(type,payload={})=>driver.evaluate(({type,payload})=>chrome.runtime.sendMessage({type,...payload}),{type,payload});
const pass=name=>{results.push(name);console.log('PASS',name);};
async function until(fn){const end=Date.now()+180000;while(Date.now()<end){const value=await fn();if(value)return value;await new Promise(resolve=>setTimeout(resolve,300));}throw new Error('Upload integration timed out');}
const capture={title:'Synthetic document and image',url:'https://example.test/',kind:'selection',scope:'Synthetic fixture',markdown:'A synthetic garden document and a synthetic UI image are selected.'};
function pdf(){
 const stream='BT /F1 18 Tf 50 700 Td (The synthetic garden code is PDF-FERN-735.) Tj ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
 let content='%PDF-1.4\n',offsets=[0];for(const [index,object]of objects.entries()){offsets.push(Buffer.byteLength(content));content+=`${index+1} 0 obj\n${object}\nendobj\n`;}
 const xref=Buffer.byteLength(content);content+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset=>String(offset).padStart(10,'0')+' 00000 n ').join('\n')}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;return Buffer.from(content);
}
const version=JSON.parse(await readFile(path.join(root,'package.json'))).version;
const files=[{name:'synthetic-garden.pdf',data:'data:application/pdf;base64,'+pdf().toString('base64')},{name:'synthetic-interface.png',data:'data:image/png;base64,'+(await readFile(path.join(root,`docs/images/v${version}/popup-light.png`))).toString('base64')}];
try{
 await send('DISMISS');await driver.evaluate(async()=>{const {settings}=await chrome.storage.local.get('settings');await chrome.storage.local.set({settings:{...settings,openAfterShare:false}});});
 let reply=await send('SHARE',{capture,files:[{name:'unsupported.exe',data:'data:application/octet-stream;base64,QQ=='}]});assert.equal(reply.ok,false);assert.match(reply.error,/Use PDF/);pass('Unsupported local attachment rejected before submission');
 reply=await send('SHARE',{capture,model:'synthetic-unavailable-override',files});assert.ok(reply.ok);
 let job=await until(async()=>{const {job}=await send('STATUS');return job?.state==='failed'?job:false;});assert.ok(!job.chatId);assert.match(job.error,/model is unavailable/);await send('DISMISS');pass('Unavailable per-share override fails before upload or chat creation');
 assert.ok((await send('SHARE',{capture,model:config.model,files,instructions:'Synthetic check. Read the attached PDF and return its garden code. Also confirm that an image was attached. Do not use tools.'})).ok);
 job=await until(async()=>{const {job}=await send('STATUS');if(job?.state==='failed')throw new Error(job.error);return job?.state==='done'?job:false;});
 const saved=await api.chat(job.chatId),user=saved.chat.history.messages[job.userId],answer=saved.chat.history.messages[job.assistantId].content;
 assert.equal(user.files.length,2);assert.ok(user.files.some(file=>file.type==='file'&&file.name==='synthetic-garden.pdf'&&file.id));assert.ok(user.files.some(file=>file.type==='image'&&file.name==='synthetic-interface.png'));assert.match(answer,/PDF-FERN-735/i);
 await writeFile(path.join(root,'private/extras-pdf-job.json'),JSON.stringify(job));await send('DISMISS');pass('Actual server extracts a PDF and saves its code in the model response alongside the selected image');
 const models=await api.models(),textOnly=models.find(model=>model.vision===false),noFiles=models.find(model=>model.fileContext===false);
 for(const [model,selected,pattern]of [[textOnly,files,/vision disabled/],[noFiles,[files[0]],/file context disabled/]])if(model){
  assert.ok((await send('SHARE',{capture,model:model.id,files:selected})).ok);job=await until(async()=>{const {job}=await send('STATUS');return job?.state==='failed'?job:false;});assert.ok(!job.chatId);assert.match(job.error,pattern);await send('DISMISS');pass(pattern.source+' rejected using actual advertised model capabilities');
 }
 assert.equal((await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings)).model,original.model);
 const stored=await driver.evaluate(async()=>JSON.stringify({local:await chrome.storage.local.get(null),session:await chrome.storage.session.get(null)}));assert.ok(!stored.includes('PDF-FERN-735'));assert.ok(!stored.includes('data:application/pdf'));pass('Saved default and content-free extension storage preserved across successful and failed file submissions');
 await writeFile(path.join(root,'test-results/uploads-e2e.json'),JSON.stringify({browser:context.browser().version(),openwebui:await api.version(),results,capabilityChecks:{visionDisabled:!!textOnly,fileContextDisabled:!!noFiles}},null,2));
}finally{await driver.evaluate(settings=>chrome.storage.local.set({settings}),original);await context.close();}
