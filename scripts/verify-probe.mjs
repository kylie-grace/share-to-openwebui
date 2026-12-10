import { readFile, writeFile } from 'node:fs/promises';
import { OpenWebUI } from '../src/api/openwebui.js';
const config = JSON.parse(await readFile(new URL('../private/server.json', import.meta.url)));
const key = (await readFile(new URL('../private/openwebui-api-key.txt', import.meta.url), 'utf8')).trim();
const job = JSON.parse(await readFile(new URL('../private/probe-job.json', import.meta.url)));
const api = new OpenWebUI({ ...config, apiKey: key });
const result = await api.result(job);
const chat = await api.chat(job.chatId);
const user = chat.chat.history.messages[job.userId], assistant = chat.chat.history.messages[job.assistantId];
const valid = user?.childrenIds.includes(job.assistantId) && assistant?.parentId === job.userId;
const report = { ...result, messageTreeValid: valid, assistantCharacters: assistant?.content?.length || 0,
  syntheticReplyPresent: assistant?.content?.includes('SHARE_TEST_OK') || false, titleGenerated: chat.chat.title !== 'Share integration test — synthetic' };
await writeFile(new URL('../private/probe-result.json', import.meta.url), JSON.stringify(report, null, 2));
console.log(report);
if (result.state !== 'done' || !valid) process.exitCode = 1;
