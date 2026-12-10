import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
const projects = ['cpdown','defuddle','obsidian-clipper','readability','page-assist','inboxsdk','open-webui'];
const data = projects.map(name => ({ name, commit: execFileSync('git', ['-C', `upstream/${name}`, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() }));
await writeFile('docs/upstream-revisions.json', JSON.stringify({ reviewed: '2026-12-08', projects: data }, null, 2) + '\n');
