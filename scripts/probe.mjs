// Real-server probe. Private server configuration and key never enter source control.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { OpenWebUI } from '../src/api/openwebui.js';
const config = JSON.parse(await readFile(new URL('../private/server.json', import.meta.url)));
const key = (await readFile(new URL('../private/openwebui-api-key.txt', import.meta.url), 'utf8')).trim();
const api = new OpenWebUI({ ...config, apiKey: key });
const version = await api.version(), models = await api.models();
await writeFile(new URL('../private/models.json', import.meta.url), JSON.stringify(models, null, 2));
console.log('Authenticated; version:', version, '; available models:', models.length);
const model = process.env.TEST_MODEL || config.model || models[0]?.id;
if (!model) throw new Error('No models available.');
const job = await api.create({ model, title: 'Share integration test — synthetic',
  prompt: 'Synthetic extension integration test. Reply with exactly: SHARE_TEST_OK. Do not use any tools.' });
await writeFile(new URL('../private/probe-job.json', import.meta.url), JSON.stringify(job));
const tasks = await api.generate(job);
await writeFile(new URL('../private/probe-ack.json', import.meta.url), JSON.stringify({ ...job, tasks, version }));
console.log('Persistent chat created; server acknowledged background tasks:', tasks.length);
console.log('Client exiting now. Run node scripts/verify-probe.mjs in a separate process to verify persisted generation.');
