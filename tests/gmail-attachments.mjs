import {chromium} from 'playwright-core';import {bravePath} from './browser-path.mjs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
const root=path.resolve(import.meta.dirname,'..');for(const dir of ['temp','private/attachments-profile','cache/attachments','test-results'])await mkdir(path.join(root,dir),{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const context=await chromium.launchPersistentContext(path.join(root,'private/attachments-profile'),{executablePath:bravePath(),headless:true,args:[`--disk-cache-dir=${path.join(root,'cache/attachments')}`,'--no-first-run']});
const results=[],requests=[];let cors=true,html=false,oversize=false;
const pass=name=>{results.push(name);console.log('PASS',name);};
try{
 const page=await context.newPage();
 const cdp=await context.newCDPSession(page);let fixtureError;
 await cdp.send('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
 // Direct CDP interception also covers redirected requests; Playwright route()
 // only handles the first URL of a redirect chain. No request reaches Gmail.
 cdp.on('Fetch.requestPaused',event=>{void (async()=>{
  const url=new URL(event.request.url);
  const reply=(status,headers,body='')=>cdp.send('Fetch.fulfillRequest',{requestId:event.requestId,responseCode:status,responseHeaders:Object.entries(headers).map(([name,value])=>({name,value:String(value)})),body:Buffer.from(body).toString('base64')});
  if(url.hostname==='mail.google.com'&&url.searchParams.get('view')==='att'){
   requests.push(url.searchParams.get('attid'));assert.equal(event.request.headers.Authorization,undefined);
   return reply(302,{location:'https://mail-attachment.googleusercontent.com/attachment/u/0/?synthetic='+url.searchParams.get('attid')});
  }
  if(url.hostname==='mail-attachment.googleusercontent.com')return reply(200,{'content-type':html?'text/html':'text/plain',...(cors?{'access-control-allow-origin':'https://mail.google.com','access-control-allow-credentials':'true'}:{}),...(oversize?{'content-length':'1000000'}:{})},html?'<html>Login page must never be attached</html>':'SYNTHETIC_ATTACHMENT_MARKER_492');
  if(url.hostname==='mail.google.com')return reply(200,{'content-type':'text/html'},await readFile(path.join(root,'tests/fixtures/gmail-attachments.html')));
  return cdp.send('Fetch.failRequest',{requestId:event.requestId,errorReason:'BlockedByClient'});
 })().catch(error=>{fixtureError=error;void cdp.send('Fetch.failRequest',{requestId:event.requestId,errorReason:'Failed'}).catch(()=>{});});});
 const open=async()=>{await page.goto('about:blank');await page.goto('https://mail.google.com/mail/u/0/#synthetic-attachments');await page.addScriptTag({path:path.join(root,'dist/share-to-openwebui/capture.js')});return page.evaluate(()=>shareToOpenWebUICapture('markdown'));};
 let capture=await open();
 assert.deepEqual(capture.attachments.map(file=>file.name),['chosen-note.txt','unselected.pdf','shared-drive.pdf','external.txt']);
 assert.equal(requests.length,0);assert.ok(!JSON.stringify(capture).includes('SYNTHETIC_TOKEN'));assert.ok(!JSON.stringify(capture.attachments).includes('https:'));
 assert.ok(capture.attachments.find(file=>file.name==='shared-drive.pdf').reason);assert.ok(capture.attachments.find(file=>file.name==='external.txt').reason);
 pass('Metadata lists only expanded message attachment cards, excludes embedded/draft/collapsed cards and exposes no download URLs');
 const read=()=>page.evaluate(({scope,keys})=>shareToOpenWebUIReadGmailAttachments(scope,keys),{scope:capture.attachmentScope,keys:[capture.attachments[0].key]});
 const files=await read();assert.equal(files.length,1);assert.equal(files[0].name,'chosen-note.txt');assert.ok(Buffer.from(files[0].data.split(',')[1],'base64').toString().includes('SYNTHETIC_ATTACHMENT_MARKER_492'));assert.deepEqual(requests,['0.1']);
 assert.equal(await page.locator('[contenteditable]').textContent(),'UNSENT_DRAFT_UNCHANGED');pass('Only selected file is downloaded through the normal Gmail redirect/CORS path; draft stays unchanged');
 const stale=capture;capture=await page.evaluate(()=>shareToOpenWebUICapture('markdown'));
 await assert.rejects(page.evaluate(({scope,key})=>shareToOpenWebUIReadGmailAttachments(scope,[key]),{scope:stale.attachmentScope,key:stale.attachments[0].key}),/list changed/);pass('Recapture invalidates stale attachment references');
 cors=false;await assert.rejects(read(),/blocked or timed out/);cors=true;html=true;await assert.rejects(read(),/did not return the attachment/);html=false;pass('Browser CORS denial and HTML sign-in responses fail safely with a downloaded-file fallback');
 oversize=true;await assert.rejects(page.evaluate(({scope,key})=>shareToOpenWebUIReadGmailAttachments(scope,[key],4),{scope:capture.attachmentScope,key:capture.attachments[0].key}),/10 MB/);oversize=false;
 await page.evaluate(()=>{location.hash='different-thread';});await assert.rejects(read(),/list changed/);pass('Byte bounds and changed-thread detection refuse unsafe or stale reads');
 if(fixtureError)throw fixtureError;
 await writeFile(path.join(root,'test-results/gmail-attachments.json'),JSON.stringify({browser:context.browser().version(),results},null,2));
}finally{await context.close();}
