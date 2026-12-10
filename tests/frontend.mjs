import { bravePath } from './browser-path.mjs';
import { chromium } from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'temp');
const config=JSON.parse(await readFile(path.join(root,'private/server.json')));
const job=JSON.parse(await readFile(path.join(root,'private/probe-job.json')));
const context=await chromium.launchPersistentContext(path.join(root,'private/frontend-profile'),{executablePath:bravePath(),headless:false,args:[`--disk-cache-dir=${path.join(root,'cache/frontend')}`]});
try{
 const page=await context.newPage();await page.goto(`${config.serverUrl}/c/${job.chatId}`);await page.bringToFront();
 console.log('READY_FOR_NORMAL_WEBUI_SIGNIN: please sign in manually in this isolated Brave window.');
 await page.waitForFunction(()=>document.body.innerText.includes('SHARE_TEST_OK'),null,{timeout:300000});
 const result={normalFrontendRendered:true,syntheticAssistantReplyVisible:true,directChatPath:new URL(page.url()).pathname.startsWith('/c/')};
 await page.screenshot({path:path.join(root,'test-results/openwebui-ui.png')});await writeFile(path.join(root,'test-results/frontend.json'),JSON.stringify(result,null,2));console.log(result);
}finally{await context.close();}
