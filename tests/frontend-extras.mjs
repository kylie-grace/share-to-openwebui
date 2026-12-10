// Uses an existing normal UI sign-in in the isolated frontend profile, never an
// API key as a browser login token. No secrets or account text is printed.
import {chromium} from 'playwright-core';
import {bravePath} from './browser-path.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const config=JSON.parse(await readFile(path.join(root,'private/server.json'))),results=[];
const context=await chromium.launchPersistentContext(path.join(root,'private/frontend-profile'),{executablePath:bravePath(),headless:true,args:[`--disk-cache-dir=${path.join(root,'cache/frontend')}`,'--no-first-run']});
try{
 const page=await context.newPage();
 for(const [name,marker,file]of [['attachment','BLUE-ACORN-492','chosen-note.txt'],['screenshot','VISUAL-682',null],['pdf','PDF-FERN-735','synthetic-garden.pdf']]){
  const job=JSON.parse(await readFile(path.join(root,`private/extras-${name}-job.json`)));
  await page.goto(`${config.serverUrl}/c/${job.chatId}`);
  await page.waitForFunction(({marker,file})=>document.body.innerText.includes(marker)&&(!file||document.body.innerText.includes(file)),{marker,file},{timeout:20000});
  results.push({conversation:name,normalFrontendRendered:true,responseVisible:true,fileCardVisible:!!file});
 }
 await writeFile(path.join(root,'test-results/frontend-extras.json'),JSON.stringify({results},null,2));console.log(JSON.stringify({results},null,2));
}finally{await context.close();}
