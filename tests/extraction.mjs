import { bravePath } from './browser-path.mjs';
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
for (const directory of ['temp', 'test-results', 'private/extraction-profile', 'cache/browser']) await mkdir(path.join(root, directory), { recursive: true });
process.env.TEMP = process.env.TMP = process.env.TMPDIR = path.join(root, 'temp');
await build({ entryPoints: [path.join(root, 'src/extractors/capture.js')], outfile: path.join(root, 'temp/capture.js'), bundle: true,
  format: 'iife', platform: 'browser', drop: ['console'], minify: true });
const browser = await chromium.launchPersistentContext(path.join(root, 'private/extraction-profile'), {
  executablePath: bravePath(),
  headless: true, viewport: { width: 1100, height: 850 },
  args: [`--disk-cache-dir=${path.join(root, 'cache/browser')}`, `--crash-dumps-dir=${path.join(root, 'temp/crashes')}`, '--no-first-run']
});
const page = await browser.newPage(), results = [];
try {
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/article') return route.fulfill({ contentType: 'text/html', body: await readFile(path.join(root, 'tests/fixtures/article.html')) });
    if (url.hostname === 'mail.google.com') return route.fulfill({ contentType: 'text/html', body: await readFile(path.join(root, 'tests/fixtures/gmail.html')) });
    return route.abort();
  });
  await page.goto('http://127.0.0.1:8789/article?token=SYNTHETIC_SECRET#private');
  await page.addScriptTag({ path: path.join(root, 'temp/capture.js') });
  const capture = await page.evaluate(() => shareToOpenWebUICapture('markdown'));
  assert.equal(capture.title, 'Community Garden Notes');
  for (const text of ['## Plan for the morning', 'Prepare beds', 'Plant herbs', 'watering', 'garden guide']) assert.ok(capture.markdown.includes(text), text);
  for (const text of ['UNRELATED_', 'HIDDEN_', 'SYNTHETIC_SECRET']) assert.ok(!capture.markdown.includes(text), text);
  assert.equal(capture.url, 'http://127.0.0.1:8789/article');
  results.push({ test: 'Generic Markdown, tables, code, links, UI/hidden removal, URL sanitization', passed: true });
  await page.evaluate(() => { const range = document.createRange(); range.selectNodeContents(document.querySelector('h1')); const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); });
  const selected = await page.evaluate(() => shareToOpenWebUICapture('auto'));
  assert.equal(selected.kind, 'selection'); assert.equal(selected.markdown, 'Community Garden Notes');
  results.push({ test: 'Selected text takes precedence in Auto', passed: true });
  await page.goto('https://mail.google.com/mail/u/0/#inbox/synthetic');
  await page.addScriptTag({ path: path.join(root, 'temp/capture.js') });
  const gmail = await page.evaluate(() => shareToOpenWebUICapture('auto'));
  for (const text of ['# Garden planning', 'Alex Example', 'sam@example.test', 'December 7', 'Earlier plan: bring gloves.', 'Unsent reply draft', 'I will bring a trowel']) assert.ok(gmail.markdown.includes(text), text);
  for (const text of ['INBOX_NAVIGATION', 'HIDDEN_', 'OTHER_THREAD_PRIVATE', 'MESSAGE_TOOLBAR', 'COLLAPSED_MESSAGE', 'UNRELATED_FLOATING_DRAFT']) assert.ok(!gmail.markdown.includes(text), text);
  assert.ok(gmail.markdown.indexOf('Can you help') < gmail.markdown.indexOf('Yes, I can help'));
  assert.ok(gmail.markdown.indexOf('Yes, I can help') < gmail.markdown.indexOf('Unsent reply draft'));
  results.push({ test: 'Gmail fixture subject, contacts, dates, visible ordered bodies/quotes, scoped draft', passed: true });
  await page.screenshot({ path: path.join(root, 'test-results/gmail-fixture.png') });
  await page.evaluate(() => document.querySelectorAll('h2').forEach(e => e.remove()));
  await assert.rejects(page.evaluate(() => shareToOpenWebUICapture('auto')), /Open a Gmail thread/);
  results.push({ test: 'Gmail inbox fails closed; no generic mailbox fallback', passed: true });
  console.log(JSON.stringify({ browser: await browser.browser().version(), results }, null, 2));
  await writeFile(path.join(root, 'test-results/extraction.json'), JSON.stringify({ browser: await browser.browser().version(), results }, null, 2));
} finally { await browser.close(); }
