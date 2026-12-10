import { attachmentBytes } from '../attachments.js';

export function serverUrl(value) {
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error('Enter a complete HTTP or HTTPS server URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Use an HTTP or HTTPS URL without credentials, a query, or a fragment.');
  }
  return url.href.replace(/\/+$/, '');
}
export function originPattern(value) { return new URL(serverUrl(value)).origin + '/*'; }

export class OpenWebUI {
  constructor(settings) {
    this.base = serverUrl(settings.serverUrl);
    this.key = settings.apiKey?.trim();
    if (!this.key) throw new Error('Add your personal Open WebUI API key in Settings.');
  }

  async request(path, { method = 'GET', body, form, timeout = 20000 } = {}) {
    let response;
    try {
      response = await fetch(this.base + path, {
        method, headers: { Authorization: `Bearer ${this.key}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: form || (body ? JSON.stringify(body) : undefined),
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(timeout)
      });
    } catch {
      throw new Error('Server connection failed or timed out. Check the URL, network, certificate, and site permission.');
    }
    if (!response.ok) {
      // Server errors may echo confidential request data. Never surface their bodies.
      await response.body?.cancel();
      const help = { 401: 'Authentication failed. Check your API key.', 403: 'Access denied. Check API-key endpoint restrictions and model permissions.',
        400: 'The server rejected the request. Check the selected model, file type, and server upload settings.',
        415: 'This file type is not supported by the server.',
        404: 'Endpoint or model unavailable. Check the server URL and Open WebUI version.',
        413: 'Capture is too large for the server.', 429: 'Server rate limit reached. Try later.' };
      throw new Error(help[response.status] || `Open WebUI returned HTTP ${response.status}.`);
    }
    if (!(response.headers.get('content-type') || '').includes('application/json')) {
      await response.body?.cancel();
      throw new Error('The server did not return the required JSON background-task response. Check compatibility and authentication.');
    }
    try { return await response.json(); } catch { throw new Error('The server returned invalid JSON.'); }
  }

  async models() {
    const result = await this.request('/api/models');
    if (!Array.isArray(result.data)) throw new Error('The server returned an unexpected model list.');
    return result.data.filter(m => m && typeof m.id === 'string' && m.id.trim()).map(m => ({ id: m.id, name: typeof m.name === 'string' && m.name || m.id,
      vision: m.info?.meta?.capabilities?.vision ?? m.capabilities?.vision ?? null,
      fileContext: m.info?.meta?.capabilities?.file_context ?? m.capabilities?.file_context ?? null }));
  }

  async upload(file, deadline = Date.now() + 120000) {
    const { bytes, type } = attachmentBytes(file);
    const form = new FormData(); form.append('file', new Blob([bytes], { type }), file.name);
    const uploaded = await this.request('/api/v1/files/?process=true', { method: 'POST', form });
    if (typeof uploaded.id !== 'string' || !uploaded.id) throw new Error('The server did not return an uploaded file ID.');
    while (Date.now() < deadline) {
      const status = await this.request(`/api/v1/files/${encodeURIComponent(uploaded.id)}/process/status`);
      if (status.status === 'completed') return { type: 'file', id: uploaded.id, name: file.name, size: bytes.length,
        content_type: type, url: uploaded.id, status: 'uploaded', context: 'full', file: { id: uploaded.id, filename: file.name, meta: uploaded.meta || {} } };
      if (['failed','error','not_found'].includes(status.status)) throw new Error('Open WebUI could not process an attachment. Check the file format and server extraction settings. Uploaded files may remain in Open WebUI Files.');
      await new Promise(resolve => setTimeout(resolve, 750));
    }
    throw new Error('Attachment processing timed out. Check Open WebUI Files before retrying; no generation was started.');
  }

  async version() { return (await this.request('/api/version')).version; }
  async chat(id) { return this.request(`/api/v1/chats/${encodeURIComponent(id)}`); }
  link(id) { return `${this.base}/c/${encodeURIComponent(id)}`; }

  async create({ model, prompt, image, files = [], title }) {
    const uid = crypto.randomUUID(), aid = crypto.randomUUID(), timestamp = Math.floor(Date.now() / 1000);
    const user = { id: uid, parentId: null, childrenIds: [aid], role: 'user', content: prompt, timestamp, models: [model] };
    if (image || files.length) user.files = [...(image ? [{ type: 'image', url: image }] : []), ...files];
    const assistant = { id: aid, parentId: uid, childrenIds: [], role: 'assistant', content: '',
      model, modelName: model, modelIdx: 0, done: false, timestamp: timestamp + 1 };
    const result = await this.request('/api/v1/chats/new', { method: 'POST', body: { chat: {
      title: title || 'Shared content', models: [model], params: {},
      history: { currentId: aid, messages: { [uid]: user, [aid]: assistant } }, messages: [user, assistant],
      tags: [], timestamp: Date.now()
    } } });
    if (!result.id) throw new Error('Open WebUI did not return a persistent chat ID.');
    return { chatId: result.id, userId: uid, assistantId: aid, model };
  }

  async generate(job) {
    const stored = await this.chat(job.chatId);
    const user = stored.chat?.history?.messages?.[job.userId];
    if (!user) throw new Error('The saved user message could not be verified. Open the chat in Open WebUI.');
    const images = (user.files || []).filter(f => f.type === 'image').map(f => ({ type: 'image_url', image_url: { url: f.url } }));
    const result = await this.request('/api/chat/completions', { method: 'POST', body: {
      chat_id: job.chatId, id: job.assistantId, user_message: user, model: job.model, stream: true,
      messages: [{ role: 'user', content: images.length ? [{ type: 'text', text: user.content }, ...images] : user.content }],
      files: (user.files || []).filter(file => file.type === 'file'),
      // A routing UUID requests server-owned generation. No live socket/client is required.
      session_id: crypto.randomUUID(),
      background_tasks: { title_generation: true, tags_generation: false, follow_up_generation: false },
      features: { web_search: false, code_interpreter: false, image_generation: false, memory: false },
      // Explicit empty tools prevent implicit builtin/workspace tool resolution. Legacy mode
      // also retains the server's model knowledge retrieval without enabling action tools.
      tools: [], tool_ids: [], tool_servers: [], skill_ids: [], params: { function_calling: 'legacy' }
    } });
    const ids = [result.task_ids, result.run_ids, [result.task_id]].find(value =>
      Array.isArray(value) && value.length && value.every(id => typeof id === 'string' && id.trim())) || [];
    if (result.status !== true || !ids.length) {
      throw new Error('The server did not acknowledge background generation. The saved chat is available in Open WebUI.');
    }
    return ids;
  }

  async result(job) {
    const data = await this.chat(job.chatId);
    const message = data.chat?.history?.messages?.[job.assistantId];
    if (message?.error) return { state: 'failed', error: 'Generation failed on the server. Open the conversation for details.' };
    const content = typeof message?.content === 'string' ? message.content : '';
    const output = message?.output;
    if (message?.done && (content.trim() || Array.isArray(output) && output.length)) return { state: 'done' };
    if (message?.done) return { state: 'failed', error: 'The model returned an empty response. Open the conversation in Open WebUI.' };
    return { state: 'generating' };
  }
}
