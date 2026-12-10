import { bravePath } from './browser-path.mjs';
import { chromium } from 'playwright-core';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { OpenWebUI } from '../src/api/openwebui.js';
const root = path.resolve(import.meta.dirname, '..');
process.env.TEMP = process.env.TMP = process.env.TMPDIR = path.join(root, 'temp');
const config = JSON.parse(await readFile(path.join(root, 'private/server.json')));
const key = (await readFile(path.join(root, 'private/openwebui-api-key.txt'), 'utf8')).trim();
const api = new OpenWebUI({ ...config, apiKey: key }), results = [];
const record = async (test, fn) => {
  try { await fn(); results.push({ test, passed: true }); console.log('PASS', test); }
  catch (error) { results.push({ test, passed: false, error: String(error.message).replaceAll(key,'[REDACTED]') }); console.log('FAIL', test, String(error.message).replaceAll(key,'[REDACTED]')); }
};
await record('Actual server rejects invalid personal API key', async () => {
  await assert.rejects(new OpenWebUI({ serverUrl: config.serverUrl, apiKey: 'sk-synthetic-invalid-key' }).models(), /Authentication failed/);
});
await record('Unavailable server yields actionable connection error', async () => {
  await assert.rejects(new OpenWebUI({ serverUrl: 'http://127.0.0.1:1', apiKey: 'synthetic' }).models(), /connection failed/);
});
await record('Unsupported model rejected without claiming generation', async () => {
  const job = await api.create({ model: 'share-synthetic-nonexistent-model', title: 'Share test — invalid model', prompt: 'Synthetic test only.' });
  await assert.rejects(api.generate(job));
});
const browser = await chromium.launchPersistentContext(path.join(root,'private/vision-profile'), {
  executablePath: bravePath(),
  headless: true, viewport: { width: 900, height: 700 }, args: [`--disk-cache-dir=${path.join(root,'cache/vision')}`, '--no-first-run']
});
let visionJob;
try {
  await record('Actual Brave screenshot accepted for multimodal background generation', async () => {
    const page = await browser.newPage();
    await page.setContent(await readFile(path.join(root,'tests/fixtures/article.html'),'utf8'));
    const image = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    const job = await api.create({ model: config.model, title: 'Share test — screenshot', image,
      prompt: 'Synthetic image integration test. Read the main heading visible in this screenshot. Reply with that heading only. Do not use tools.' });
    visionJob = job;
    await api.generate(job);
    await writeFile(path.join(root,'private/vision-job.json'),JSON.stringify(job));
    console.log('Vision task acknowledged. The initiating browser will close now.');
  });
} finally { await browser.close(); }
if (visionJob) await record('Stored multimodal reply completes after the initiating browser closes', async () => {
  const deadline=Date.now()+180000;
  while(Date.now()<deadline){
    const result=await api.result(visionJob);
    if(result.state==='failed')throw new Error(result.error);
    if(result.state==='done'){
      const saved=await api.chat(visionJob.chatId),message=saved.chat.history.messages[visionJob.assistantId];
      assert.match(message.content,/Community Garden Notes/i);return;
    }
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  throw new Error('Timed out waiting for the stored vision response.');
});
let custom = [];
try {
  const data = await api.request('/api/v1/models/');
  custom = Array.isArray(data) ? data : data.items || data.data || [];
  console.log('Server-defined custom model entries:',custom.length);
} catch { console.log('Custom model management endpoint unavailable to this key.'); }
await writeFile(path.join(root,'test-results/real-api.json'),JSON.stringify({version:await api.version(),results,customModelCount:custom.length},null,2));
if(results.some(r=>!r.passed))process.exitCode=1;
