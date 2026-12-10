import { bravePath } from './browser-path.mjs';
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
const root = path.resolve(import.meta.dirname, '..');
process.env.TEMP = process.env.TMP = process.env.TMPDIR = path.join(root, 'temp');
for (const dir of ['temp','test-results','private/configuration-profile','cache/configuration']) await mkdir(path.join(root, dir), { recursive: true });
const extension = path.join(root, 'dist/share-to-openwebui');
const config = JSON.parse(await readFile(path.join(root, 'private/server.json')));
const key = (await readFile(path.join(root, 'private/openwebui-api-key.txt'), 'utf8')).trim();
const server = http.createServer(async (req, res) => {
  const name = req.url?.startsWith('/gmail') ? 'gmail' : 'article';
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(await readFile(path.join(root, `tests/fixtures/${name}.html`)));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const fixtureUrl = `http://127.0.0.1:${server.address().port}/article?token=SYNTHETIC_SECRET`;
const context = await chromium.launchPersistentContext(path.join(root, 'private/configuration-profile'), {
  executablePath: bravePath(), ignoreDefaultArgs: ['--disable-extensions'],
  headless: process.env.BRAVE_HEADLESS === '1', viewport: { width: 1100, height: 850 },
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, `--disk-cache-dir=${path.join(root, 'cache/configuration')}`,
    `--crash-dumps-dir=${path.join(root, 'temp/crashes')}`, '--no-first-run', '--no-default-browser-check']
});
const results = [];
let worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 15000 });
const id = new URL(worker.url()).host;
console.log('Brave extension loaded:', id, '; browser:', context.browser().version());
await writeFile(path.join(root, 'private/browser-test.json'), JSON.stringify({ id, fixtureUrl }));
try {
  const manager = await context.newPage(); await manager.goto('brave://extensions/');
  console.log('Extension manager:', (await manager.locator('body').innerText()).slice(0, 500));
  await manager.screenshot({ path: path.join(root, 'test-results/brave-installed.png') });
  results.push({ test: 'Actual Brave loads the unpacked MV3 extension', passed: true });
  await manager.close();
  const options = await context.newPage(); await options.goto(`chrome-extension://${id}/options.html`);
  await options.locator('#server').fill(config.serverUrl); await options.locator('#key').fill(key);
  await options.locator('#connect').click();
  // Stop here initially to inspect the real native permission workflow.
  console.log('Settings connection:', await options.locator('#connection').textContent());
  console.log('Waiting for native permission approval in the isolated profile.');
  await options.waitForFunction(() => document.querySelector('#connection').textContent.includes('models'), null, { timeout: 180000 });
  await options.locator('#model').selectOption(config.model);
  await options.locator('#default-prompt').fill('Synthetic test: summarize the garden plan in two sentences. Do not use tools.');
  await options.locator('button[type=submit]').click();
  await options.waitForFunction(() => document.querySelector('#status-text').textContent.startsWith('Settings saved'));
  results.push({ test: 'Settings UI authentication, dynamic models, exact configured server permission, saved model', passed: true });
  await options.screenshot({ path: path.join(root, 'test-results/brave-options.png'), mask: [options.locator('#key')] });
  const permissions = await worker.evaluate(() => chrome.permissions.getAll());
  console.log('Granted host permissions:', permissions.origins?.length || 0);
  assert.equal(permissions.origins?.length, 1);
  await options.close();
  const page = await context.newPage(); await page.goto(fixtureUrl); await page.bringToFront();
  await worker.evaluate(() => chrome.action.openPopup());
  await new Promise(resolve => setTimeout(resolve, 1000));
  console.log('Open pages:', context.pages().map(p => p.url()));
  console.log('Active-tab capture access:', await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    try { await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>document.title}); return true; } catch { return false; }
  }));
  await writeFile(path.join(root, 'test-results/brave-initial.json'), JSON.stringify({ browser: context.browser().version(), results }, null, 2));
  console.log('Initial browser setup complete.');
} catch (error) {
  console.log('Browser test stopped:', String(error.message).replaceAll(key, '[REDACTED]'));
  await writeFile(path.join(root, 'test-results/brave-initial.json'), JSON.stringify({ results, stopped: String(error.message).replaceAll(key, '[REDACTED]') }, null, 2));
  process.exitCode = 1;
} finally {
  if (process.env.KEEP_BRAVE_OPEN === '1') {
    console.log('Keeping isolated browser available for inspection.');
    await new Promise(resolve => process.once('SIGINT', resolve));
  }
  await context.close(); server.close();
}
