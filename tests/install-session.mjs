import { bravePath } from './browser-path.mjs';
import { chromium } from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');process.env.TEMP=process.env.TMP=process.env.TMPDIR=path.join(root,'temp');
const context=await chromium.launchPersistentContext(path.join(root,'private/brave-profile'),{
 executablePath:bravePath(),headless:false,
 ignoreDefaultArgs:['--disable-extensions'],
 viewport:{width:1100,height:850},args:[`--disk-cache-dir=${path.join(root,'cache/brave')}`,'--no-first-run','--no-default-browser-check']
});
const manager=await context.newPage();await manager.goto('brave://extensions/');await manager.bringToFront();
console.log('READY_FOR_NORMAL_INSTALL: use Developer mode → Load unpacked → '+path.join(root,'dist/share-to-openwebui'));
const worker=context.serviceWorkers().find(w=>w.url().includes('abfkpgcgdhbjgbbpllblaajaokehlgjf'))||await context.waitForEvent('serviceworker',{predicate:w=>w.url().includes('abfkpgcgdhbjgbbpllblaajaokehlgjf'),timeout:600000});
console.log('Installed extension worker found.');
const id=new URL(worker.url()).host;const options=await context.newPage();await options.goto(`chrome-extension://${id}/options.html`);
const config=JSON.parse(await readFile(path.join(root,'private/server.json'))),key=(await readFile(path.join(root,'private/openwebui-api-key.txt'),'utf8')).trim();
await options.locator('#server').fill(config.serverUrl);await options.locator('#key').fill(key);await options.locator('#connect').click();
console.log('Waiting for normal server permission if required.');
await options.waitForFunction(()=>document.querySelector('#connection').textContent.includes('models'),null,{timeout:180000});
await options.locator('#model').selectOption(config.model);await options.locator('#default-prompt').fill('');await options.locator('button[type=submit]').click();
await options.waitForFunction(()=>document.querySelector('#status-text').textContent.startsWith('Settings saved'));
await writeFile(path.join(root,'test-results/native-install.json'),JSON.stringify({normalLoadUnpacked:true,serverConfigured:true,usesCommandLineLoadExtension:false,browser:context.browser().version()},null,2));
console.log('NORMAL INSTALL AND SETTINGS PASSED');
await context.close();
