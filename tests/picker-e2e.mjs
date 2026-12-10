// Native downloaded-file chooser check in the installed Brave popup. No Gmail
// account is contacted; the selected local file and server conversation are synthetic.
import {chromium} from 'playwright-core';import {bravePath} from './browser-path.mjs';
import {OpenWebUI} from '../src/api/openwebui.js';import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'..'),id='abfkpgcgdhbjgbbpllblaajaokehlgjf';
process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const config=JSON.parse(await readFile(path.join(root,'private/server.json'))),apiKey=(await readFile(path.join(root,'private/openwebui-api-key.txt'),'utf8')).trim(),api=new OpenWebUI({...config,apiKey});
await writeFile(path.join(root,'temp/synthetic-picker-note.txt'),'The synthetic downloaded-file code is PICKER-MOSS-864.');
const context=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{executablePath:bravePath(),headless:false,ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1100,height:850},args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run','--no-default-browser-check']});
const driver=await context.newPage();await driver.goto(`chrome-extension://${id}/options.html`);
const original=await driver.evaluate(async()=>(await chrome.storage.local.get('settings')).settings);
const send=type=>driver.evaluate(type=>chrome.runtime.sendMessage({type}),type);
try{
 await send('STATUS');await send('DISMISS');await driver.evaluate(async()=>{const {settings}=await chrome.storage.local.get('settings');await chrome.storage.local.set({settings:{...settings,openAfterShare:false,defaultPrompt:'Synthetic test. Read the selected downloaded file and return its code. Do not use tools.'}});});
 for(const page of context.pages())if(page!==driver)await page.close();
 await context.route('https://mail.google.com/**',async route=>route.fulfill({contentType:'text/html',body:await readFile(path.join(root,'tests/fixtures/gmail-attachments.html'))}));
 const page=await context.newPage();await page.goto('https://mail.google.com/mail/u/0/#synthetic-file-picker');await page.bringToFront();
 console.log('READY_NATIVE_FILE_PICKER: open popup, Model & extras, Include attachments, Choose downloaded files; select temp/synthetic-picker-note.txt without selecting Gmail cards, then Share.');
 let job;const deadline=Date.now()+600000;
 while(Date.now()<deadline){const {job:current}=await send('STATUS');if(current?.state==='failed')throw new Error(current.error);if(current?.state==='done'){job=current;break;}if(current?.chatId)await page.bringToFront();await new Promise(resolve=>setTimeout(resolve,300));}
 assert.ok(job,'Native file-picker checkpoint completed');const saved=await api.chat(job.chatId),user=saved.chat.history.messages[job.userId],answer=saved.chat.history.messages[job.assistantId].content;
 assert.equal(user.files.length,1);assert.equal(user.files[0].name,'synthetic-picker-note.txt');assert.match(answer,/PICKER-MOSS-864/i);
 const result={nativeBraveFileDialog:true,popupSurvivesFileDialog:true,selectedLocalFileUploaded:true,unselectedGmailFilesNotIncluded:true,actualModelReadFile:true,persistentResponse:true};
 await writeFile(path.join(root,'private/extras-picker-job.json'),JSON.stringify(job));await writeFile(path.join(root,'test-results/picker-e2e.json'),JSON.stringify(result,null,2));console.log(result);await send('DISMISS');
}finally{await driver.evaluate(settings=>chrome.storage.local.set({settings}),original);await context.close();}
