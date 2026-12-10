import { OpenWebUI } from './api/openwebui.js';
import { getSettings, buildPrompt, safeUrl } from './shared.js';
import { SUCCESS_DISPLAY_MS, successExpired } from './status.js';
import { attachmentBytes, validateAttachments, MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES } from './attachments.js';

const ACTIVE = new Set(['saving', 'submitting', 'generating']);
const inFlight = new Set();
let submissionLock = false;
let jobWrites = Promise.resolve();
function changeJob(callback) {
  const operation = jobWrites.then(callback);
  jobWrites = operation.catch(() => {});
  return operation;
}
async function initializeStorage() {
  await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  await chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  if (!(await chrome.storage.session.get('job')).job) await chrome.action.setBadgeText({ text: '' });
}
const ready = initializeStorage();
async function currentJob() { return (await chrome.storage.session.get('job')).job; }
function update(job, changes, replace = false) { return changeJob(async () => {
  const latest = await currentJob();
  if (!replace && (!latest || latest.id !== job.id)) return;
  Object.assign(job, changes);
  if (job.state === 'done' && !Number.isFinite(job.completedAt)) job.completedAt = Date.now();
  await chrome.storage.session.set({ job });
  const labels = { saving: '…', submitting: '…', generating: '…', done: '✓', failed: '!' };
  await chrome.action.setBadgeText({ text: labels[job.state] || '' });
  await chrome.action.setBadgeBackgroundColor({ color: job.state === 'failed' ? '#9e333d' : '#353535' });
  await chrome.action.setTitle({ title: job.state === 'done' ? 'Shared — response saved in Open WebUI' :
    job.state === 'failed' ? 'Share needs attention — open the popup' : 'Sharing to Open WebUI' });
  if (job.state === 'done') {
    const when = job.completedAt + SUCCESS_DISPLAY_MS;
    const alarm = await chrome.alarms.get('clear-success');
    // Status polling must not keep resetting an existing browser alarm.
    if (alarm?.scheduledTime !== when) await chrome.alarms.create('clear-success', { when });
  } else await chrome.alarms.clear('clear-success');
}); }
function clearJob(expectedId) { return changeJob(async () => {
  const latest = await currentJob();
  if (!latest || latest.id !== expectedId || ACTIVE.has(latest.state)) return;
  await chrome.storage.session.remove('job');
  await chrome.action.setBadgeText({ text: '' });
  await chrome.action.setTitle({ title: 'Share to Open WebUI' });
  await chrome.alarms.clear('clear-success');
}); }

async function capture(tabId, mode, settings, includeScreenshot = false) {
  if (['saving','submitting'].includes((await currentJob())?.state)) throw new Error('Wait until the current source and attachments are saved before refreshing capture.');
  const tab = await chrome.tabs.get(tabId);
  if (!/^https?:\/\//.test(tab.url || '')) throw new Error('Open a normal webpage first. Browser settings, extension pages and local files cannot be captured.');
  const screenshot = async () => {
    const [active] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
    if (active?.id !== tabId) throw new Error('The original tab is no longer active. Return to it before taking a screenshot.');
    const image = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
    if (image.length > 12000000) throw new Error('Screenshot exceeds 9 MB. Reduce the window size and try again.');
    return { title: tab.title?.slice(0, 300) || 'Screenshot', url: safeUrl(tab.url), kind: 'screenshot',
      scope: 'Current visible tab viewport only', markdown: '', image };
  };
  if (mode === 'screenshot') return screenshot();
  let result;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['capture.js'] });
    const [execution] = await chrome.scripting.executeScript({ target: { tabId }, func: requestedMode => {
      try { return { capture: globalThis.shareToOpenWebUICapture(requestedMode) }; }
      catch (error) { return { error: error.message }; }
    }, args: [mode] });
    if (execution?.result?.error) throw new Error(execution.result.error);
    result = execution?.result?.capture;
    if (!result) throw new Error('No content was returned. Try selecting text or taking a screenshot.');
  } catch (error) {
    if (mode === 'auto' && settings.autoScreenshot) return screenshot();
    throw error;
  }
  if (mode === 'auto' && result.suggestScreenshot && settings.autoScreenshot) return screenshot();
  if (includeScreenshot) {
    const image = await screenshot();
    return { ...result, image: image.image, scope: `${result.scope}; also includes the current visible-tab screenshot` };
  }
  return result;
}

async function gmailFiles(selection, remaining) {
  const tab = await chrome.tabs.get(selection.tabId);
  if (new URL(tab.url || '').hostname !== 'mail.google.com') throw new Error('Return to the Gmail thread and refresh capture before sharing attachments.');
  const [execution] = await chrome.scripting.executeScript({ target: { tabId: selection.tabId }, func: async (scope, keys, limit) => {
    try {
      if (!globalThis.shareToOpenWebUIReadGmailAttachments) throw new Error('Refresh capture and choose the attachments again.');
      return { files: await globalThis.shareToOpenWebUIReadGmailAttachments(scope, keys, limit) };
    } catch (error) { return { error: error.message }; }
  }, args: [selection.scope, selection.keys, remaining] });
  if (execution?.result?.error) throw new Error(execution.result.error);
  if (!Array.isArray(execution?.result?.files)) throw new Error('Gmail attachments could not be read. Choose downloaded copies instead.');
  return execution.result.files;
}

async function deliver(job, settings, payload) {
  inFlight.add(job.id);
  try {
    const api = new OpenWebUI(settings);
    const models = await api.models();
    const selected = models.find(m => m.id === job.model);
    if (!selected) throw new Error('The configured model is unavailable. Refresh models or choose another model for this share.');
    let files = payload.files || [];
    if (payload.gmailAttachments?.keys.length) files = [...files, ...await gmailFiles(payload.gmailAttachments, MAX_ATTACHMENT_BYTES - validateAttachments(files))];
    validateAttachments(files);
    const hasImages = payload.capture.image || files.some(file => attachmentBytes(file).type.startsWith('image/'));
    if (hasImages && selected.vision === false) throw new Error('This model has vision disabled. Choose another model for this share.');
    if (files.some(file => !attachmentBytes(file).type.startsWith('image/')) && selected.fileContext === false) throw new Error('This model has file context disabled. Choose another model for this share.');
    const attached = [], deadline = Date.now() + 120000;
    for (const file of files) {
      const { type } = attachmentBytes(file);
      attached.push(type.startsWith('image/') ? { type: 'image', name: file.name, url: file.data } : await api.upload(file, deadline));
    }
    payload.capture.includedAttachments = files.map(file => file.name);
    const saved = await api.create({ model: job.model, prompt: buildPrompt(payload.capture, payload.instructions || settings.defaultPrompt),
      image: payload.capture.image, files: attached, title: `Shared: ${payload.capture.title}`.slice(0, 100) });
    // Drop the in-memory capture after it is saved server-side. Storage contains metadata only.
    payload.capture = null; payload.files = null; payload.gmailAttachments = null; files = null;
    await update(job, { ...saved, state: 'submitting' });
    await api.generate(job);
    await update(job, { state: 'generating' });
    if (settings.openAfterShare) {
      // Opening a convenience tab must not turn an accepted share into a failure.
      try { await chrome.tabs.create({ url: api.link(job.chatId) }); } catch { /* The saved conversation link remains available. */ }
    }
    await chrome.alarms.create('check-share', { delayInMinutes: 0.5, periodInMinutes: 0.5 });
    await checkJob();
  } catch (error) {
    await update(job, { state: 'failed', error: job.chatId ?
      `${error.message} The source was saved; open the conversation before retrying to avoid duplicates.` :
      `${error.message} If delivery was interrupted, check Open WebUI history before retrying.` });
  } finally { inFlight.delete(job.id); }
}

async function startShare(payload) {
  if (submissionLock) throw new Error('A share is already in progress. Wait for its status before sharing again.');
  submissionLock = true;
  try {
  const settings = await getSettings();
  const api = new OpenWebUI(settings);
  const existing = await checkJob();
  if (existing && ACTIVE.has(existing.state)) throw new Error('A share is already in progress. Wait for its status before sharing again.');
  if (!settings.model) throw new Error('Choose a default model in Settings.');
  const model = payload.model === undefined || payload.model === '' ? settings.model : payload.model;
  if (typeof model !== 'string' || !model.trim() || model.length > 512) throw new Error('Choose an available model for this share.');
  validateAttachments(payload.files || []);
  const gmail = payload.gmailAttachments;
  if (gmail && (!Number.isInteger(gmail.tabId) || typeof gmail.scope !== 'string' || gmail.scope.length > 100 || !Array.isArray(gmail.keys) || gmail.keys.some(key => typeof key !== 'string' || key.length > 100) || new Set(gmail.keys).size !== gmail.keys.length || gmail.keys.length + (payload.files || []).length > MAX_ATTACHMENTS)) throw new Error('Choose at most 5 attachments from the current Gmail thread.');
  if (!payload.capture || (!payload.capture.markdown?.trim() && !payload.capture.image)) throw new Error('Capture something before sharing.');
  if ((payload.capture.markdown?.length || 0) > 180000 || (payload.instructions?.length || 0) > 12000 || (payload.capture.image?.length || 0) > 12000000) throw new Error('Capture or instructions exceed the allowed size.');
  const job = { id: crypto.randomUUID(), state: 'saving', startedAt: Date.now(), serverUrl: api.base, model: model.trim() };
  await update(job, {}, true);
  void deliver(job, settings, payload);
  return job;
  } finally { submissionLock = false; }
}

async function checkJob() {
  await ready;
  const job = await currentJob();
  if (!job || !ACTIVE.has(job.state)) {
    await chrome.alarms.clear('check-share');
    if (successExpired(job)) { await clearJob(job.id); return currentJob(); }
    if (job?.state === 'done') await update(job, {}); // Restores expiry after worker restart, including older status records.
    return job;
  }
  if (job.state !== 'generating') {
    if (!inFlight.has(job.id)) await update(job, { state: 'failed', error: 'Delivery was interrupted before confirmation. Check Open WebUI history before retrying.' });
    return job;
  }
  const settings = await getSettings();
  if (settings.serverUrl !== job.serverUrl) {
    await update(job, { state: 'failed', error: 'Server settings changed. Generation may continue on the previous server; open the saved conversation to check.' });
    await chrome.alarms.clear('check-share');
    return job;
  }
  try {
    const result = await new OpenWebUI(settings).result(job);
    await update(job, { ...result, connectionWarning: '' });
    if (!ACTIVE.has(job.state)) await chrome.alarms.clear('check-share');
  } catch {
    // Poll failures never restart inference. Server generation is independent.
    await update(job, { connectionWarning: 'Status unavailable. Generation may still be running on the server.' });
  }
  if (ACTIVE.has(job.state) && Date.now() - job.startedAt > 30 * 60 * 1000) {
    await update(job, { state: 'failed', error: 'No completion confirmed after 30 minutes. Open the saved chat to check its status.' });
    await chrome.alarms.clear('check-share');
  }
  return job;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // Only our own extension UI can submit jobs or read settings/status.
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(''))) return false;
  (async () => {
    await ready;
    switch (request.type) {
      case 'CAPTURE': return { capture: await capture(request.tabId, request.mode, await getSettings(), request.includeScreenshot === true) };
      case 'MODELS': return { models: await new OpenWebUI(await getSettings()).models() };
      case 'EXPAND_GMAIL': {
        const tab = await chrome.tabs.get(request.tabId);
        if (new URL(tab.url || '').hostname !== 'mail.google.com') throw new Error('Open a Gmail thread first.');
        await chrome.scripting.executeScript({ target: { tabId: request.tabId }, files: ['capture.js'] });
        const [execution] = await chrome.scripting.executeScript({ target: { tabId: request.tabId }, func: async () => {
          try { return { result: await globalThis.shareToOpenWebUIExpandGmailThread() }; } catch (error) { return { error: error.message }; }
        } });
        if (execution?.result?.error) throw new Error(execution.result.error);
        if (!execution?.result?.result) throw new Error('Gmail expansion could not be confirmed. Refresh capture before sharing.');
        return { expansion: execution.result.result };
      }
      case 'SHARE': return { job: await startShare(request) };
      case 'STATUS': return { job: await checkJob() };
      case 'DISMISS': {
        const job = await currentJob();
        if (job && ACTIVE.has(job.state)) throw new Error('Wait for the active share to finish.');
        if (job) await clearJob(job.id);
        return {};
      }
      default: throw new Error('Unknown extension action.');
    }
  })().then(data => sendResponse({ ok: true, ...data }), error => sendResponse({ ok: false, error: error.message || 'Extension action failed.' }));
  return true;
});
chrome.alarms.onAlarm.addListener(alarm => { if (['check-share','clear-success'].includes(alarm.name)) void checkJob(); });
void ready.then(checkJob); // Reconcile overdue success when the service worker wakes.
chrome.runtime.onInstalled.addListener(async () => {
  await ready;
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({ id: 'share-selection', title: 'Share selection to Open WebUI', contexts: ['selection'], documentUrlPatterns: ['http://*/*', 'https://*/*'] });
  chrome.contextMenus.create({ id: 'share-page', title: 'Share page to Open WebUI', contexts: ['page'], documentUrlPatterns: ['http://*/*', 'https://*/*'] });
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    const settings = await getSettings();
    const selected = info.menuItemId === 'share-selection' && info.selectionText;
    const content = selected ? { title: tab.title?.slice(0, 300), url: safeUrl(info.frameUrl || tab.url), kind: 'selection',
      scope: 'Context-menu selected text only', markdown: info.selectionText } : await capture(tab.id, 'auto', settings);
    await startShare({ capture: content, instructions: settings.defaultPrompt });
  } catch (error) {
    const active = await currentJob();
    if (!active || !ACTIVE.has(active.state)) await update({ id: crypto.randomUUID(), state: 'failed', startedAt: Date.now(), error: error.message }, {}, true);
  }
});
