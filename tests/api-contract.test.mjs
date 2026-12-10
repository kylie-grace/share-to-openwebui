import test from 'node:test';
import assert from 'node:assert/strict';
import { OpenWebUI } from '../src/api/openwebui.js';
const settings = {serverUrl:'https://openwebui.example.org',apiKey:'synthetic-test-key'};
test('background acknowledgement accepts version variants and rejects malformed IDs', async () => {
  for (const [reply, expected] of [
    [{status:true,task_ids:['task']},['task']], [{status:true,run_ids:['run']},['run']],
    [{status:true,task_ids:[],run_ids:['run']},['run']], [{status:true,task_id:'single'},['single']],
    [{status:true,task_ids:'not-an-array'},null], [{status:true,task_ids:[null]},null],
    [{status:true,task_ids:[]},null], [{status:false,task_ids:['task']},null]
  ]) {
    const api=new OpenWebUI(settings);api.chat=async()=>({chat:{history:{messages:{user:{id:'user',content:'Synthetic content'}}}}});
    api.request=async()=>reply;
    if(expected)assert.deepEqual(await api.generate({chatId:'chat',userId:'user',assistantId:'assistant',model:'demo'}),expected);
    else await assert.rejects(api.generate({chatId:'chat',userId:'user',assistantId:'assistant',model:'demo'}),/did not acknowledge/);
  }
});
test('stored completion needs usable content and server errors stay private',async()=>{
  const api=new OpenWebUI(settings);
  for(const [message,state] of [[{done:true,content:'Saved reply'},'done'],[{done:true,output:[{type:'message'}]},'done'],
    [{done:true,content:{bad:'shape'}},'failed'],[{done:false,content:'Still streaming'},'generating'],[{done:true,error:'PRIVATE_SERVER_BODY'},'failed']]){
    api.chat=async()=>({chat:{history:{messages:{assistant:message}}}});
    const result=await api.result({chatId:'chat',assistantId:'assistant'});assert.equal(result.state,state);assert.ok(!JSON.stringify(result).includes('PRIVATE_SERVER_BODY'));
  }
});
test('model discovery ignores malformed entries without losing valid custom IDs',async()=>{
  const api=new OpenWebUI(settings);api.request=async()=>({data:[null,{}, {id:12}, {id:''}, {id:'custom-model',name:'Custom model',info:{meta:{capabilities:{vision:true}}}}]});
  assert.deepEqual(await api.models(),[{id:'custom-model',name:'Custom model',vision:true,fileContext:null}]);
});

test('document upload uses multipart, waits for processing and rejects failed extraction',async()=>{
  const api=new OpenWebUI(settings), calls=[];
  const file={name:'synthetic.txt',data:'data:text/plain;base64,'+btoa('Synthetic fixture')};
  let status='completed';
  api.request=async(path,options)=>{calls.push({path,options});return path.includes('process/status')?{status}:{id:'synthetic-file',meta:{content_type:'text/plain'}};};
  const uploaded=await api.upload(file);
  assert.equal(uploaded.id,'synthetic-file');assert.equal(uploaded.context,'full');
  assert.ok(calls[0].options.form instanceof FormData);assert.equal(calls[0].options.body,undefined);
  assert.equal(await calls[0].options.form.get('file').text(),'Synthetic fixture');
  assert.match(calls[1].path,/synthetic-file\/process\/status$/);
  status='failed';await assert.rejects(api.upload(file),/could not process/);
  await assert.rejects(api.upload(file,Date.now()-1),/timed out/);
});

test('generation includes persisted documents and images while keeping tools disabled',async()=>{
  const api=new OpenWebUI(settings), doc={type:'file',id:'synthetic-file',context:'full'}, image={type:'image',url:'data:image/png;base64,SYNTHETIC'};
  api.chat=async()=>({chat:{history:{messages:{user:{id:'user',content:'Synthetic source',files:[doc,image]}}}}});
  let request;api.request=async(path,options)=>{request=options.body;return{status:true,task_ids:['synthetic-task']};};
  await api.generate({chatId:'chat',userId:'user',assistantId:'assistant',model:'demo'});
  assert.deepEqual(request.files,[doc]);assert.deepEqual(request.messages[0].content,[{type:'text',text:'Synthetic source'},{type:'image_url',image_url:{url:image.url}}]);
  assert.deepEqual(request.tools,[]);assert.deepEqual(request.tool_ids,[]);assert.deepEqual(request.tool_servers,[]);
});
