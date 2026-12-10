import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { build } from 'esbuild';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SUCCESS_DISPLAY_MS, successExpired } from '../src/status.js';
const bundle=(await build({entryPoints:[fileURLToPath(new URL('../src/background.js',import.meta.url))],bundle:true,write:false,format:'iife',platform:'browser'})).outputFiles[0].text;
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function worker(seed,options={}){
 let now=100000,badge='✓',messageHandler,alarmHandler;
 const data=seed?{job:structuredClone(seed)}:{},alarms=new Map(),creations=new Map();
 class Clock extends Date { static now(){return now;} }
 const chrome={
  storage:{local:{setAccessLevel:async()=>{},get:async()=>options.settings?{settings:options.settings}:{}},session:{setAccessLevel:async()=>{},get:async()=>structuredClone(data),set:async values=>Object.assign(data,structuredClone(values)),remove:async key=>{delete data[key];}}},
  action:{setBadgeText:async value=>{badge=value.text;},setBadgeBackgroundColor:async()=>{},setTitle:async()=>{}},
  alarms:{get:async name=>alarms.has(name)?{scheduledTime:alarms.get(name).when}:undefined,create:async(name,value)=>{alarms.set(name,value);creations.set(name,(creations.get(name)||0)+1);},clear:async name=>alarms.delete(name),onAlarm:{addListener:fn=>{alarmHandler=fn;}}},
  runtime:{id:'synthetic-extension',getURL:path=>'chrome-extension://synthetic-extension/'+path,onMessage:{addListener:fn=>{messageHandler=fn;}},onInstalled:{addListener:()=>{}}},
  contextMenus:{onClicked:{addListener:()=>{}}}
 };
 vm.runInNewContext(bundle,{chrome,Date:Clock,URL,crypto:webcrypto,AbortSignal,console,atob,fetch:options.fetch});await settle();
 return {data,alarms,creations,badge:()=>badge,setTime:value=>{now=value;},alarm:async()=>{alarmHandler({name:'clear-success'});await settle();},send:request=>new Promise(resolve=>messageHandler(request,{id:chrome.runtime.id,url:chrome.runtime.getURL('popup.html')},resolve))};
}
test('success expiry is 30 seconds after confirmed completion, never for active or failed work',()=>{
 assert.equal(SUCCESS_DISPLAY_MS,30000);
 assert.equal(successExpired({state:'done',completedAt:100},30099),false);assert.equal(successExpired({state:'done',completedAt:100},30100),true);
 for(const state of ['saving','submitting','generating','failed'])assert.equal(successExpired({state,completedAt:100},999999),false);
});
test('worker alarm removes successful metadata and badge without a popup; polling does not extend expiry',async()=>{
 const w=await worker({id:'success',state:'done',completedAt:100000});assert.equal(w.alarms.get('clear-success').when,130000);
 w.setTime(120000);assert.equal((await w.send({type:'STATUS'})).job.completedAt,100000);assert.equal(w.alarms.get('clear-success').when,130000);assert.equal(w.creations.get('clear-success'),1);
 w.setTime(130000);await w.alarm();assert.equal(w.data.job,undefined);assert.equal(w.badge(),'');assert.equal((await w.send({type:'STATUS'})).job,undefined);
});
test('worker restart clears overdue success and gives older status records one expiry timestamp',async()=>{
 const expired=await worker({id:'old',state:'done',completedAt:1});assert.equal(expired.data.job,undefined);assert.equal(expired.badge(),'');
 const legacy=await worker({id:'legacy',state:'done'});assert.equal(legacy.data.job.completedAt,100000);legacy.setTime(129999);await legacy.send({type:'STATUS'});assert.equal(legacy.data.job.completedAt,100000);
});
test('stale expiry never clears a newer failure and failures remain until dismissed',async()=>{
 const w=await worker({id:'success',state:'done',completedAt:100000});w.data.job={id:'newer',state:'failed',error:'Synthetic failure'};w.setTime(200000);
 await w.alarm();assert.equal(w.data.job.id,'newer');assert.equal((await w.send({type:'STATUS'})).job.state,'failed');
 await w.send({type:'DISMISS'});assert.equal(w.data.job,undefined);assert.equal(w.badge(),'');
});

test('known disabled vision or file context rejects attachments before upload and chat creation',async()=>{
 for(const [capability,name,pattern]of [['vision','synthetic.png',/vision disabled/],['file_context','synthetic.txt',/file context disabled/]]){
  const requests=[],settings={serverUrl:'https://openwebui.example.org',apiKey:'synthetic-key',model:'demo'};
  const w=await worker(null,{settings,fetch:async url=>{requests.push(url);return new Response(JSON.stringify({data:[{id:'demo',info:{meta:{capabilities:{[capability]:false}}}}]}),{headers:{'content-type':'application/json'}});}});
  const reply=await w.send({type:'SHARE',capture:{markdown:'Synthetic source',title:'Fixture'},files:[{name,data:'data:application/octet-stream;base64,QQ=='}]});assert.ok(reply.ok);
  for(let i=0;i<20&&w.data.job.state!=='failed';i++)await settle();
  assert.equal(w.data.job.state,'failed');assert.match(w.data.job.error,pattern);assert.ok(!w.data.job.chatId);
  assert.deepEqual(requests,['https://openwebui.example.org/api/models']);assert.equal(settings.model,'demo');
 }
});

test('worker refuses recapture during file/source saving before touching the source tab',async()=>{
 const w=await worker(null);
 for(const state of ['saving','submitting']){
  w.data.job={id:'active-file-share',state};
  const reply=await w.send({type:'CAPTURE',tabId:1,mode:'markdown'});
  assert.equal(reply.ok,false);assert.match(reply.error,/saved before refreshing capture/);assert.equal(w.data.job.id,'active-file-share');
 }
});
