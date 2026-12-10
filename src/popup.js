import { getSettings, message, safeUrl } from './shared.js';
import { attachmentType, validateAttachments, ATTACHMENT_ACCEPT, MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES } from './attachments.js';
const $ = id => document.getElementById(id);
let settings, tab, captured, captureVersion = 0, pending = false, capturing = false, expanding = false, localError = '', lastJob;
let models, loadingModels = false, modelError = '', localFiles = [], readingFiles = false, fileReadVersion = 0, sending = false, deferredCapture = false;
const sourceBusy = () => sending || ['saving','submitting'].includes(lastJob?.state);
const isGmail = () => safeUrl(tab?.url || '') && new URL(tab.url).hostname === 'mail.google.com';
const modelId = () => $('model-mode').value === 'other' ? $('share-model').value : settings?.model;
const selectedGmailKeys = () => [...$('gmail-attachments').querySelectorAll('input:checked')].map(input => input.value);
$('settings').onclick = () => chrome.runtime.openOptionsPage();
$('setup-open').onclick = () => chrome.runtime.openOptionsPage();
function render() {
  const blocked = pending || sending || capturing || expanding || readingFiles;
  const choosing = $('model-mode').value === 'other';
  $('share').disabled = blocked || !captured || !settings?.serverUrl || !modelId() || choosing && (loadingModels || !!modelError);
  $('gmail-tools').hidden = !isGmail() || !['auto','markdown'].includes($('mode').value);
  $('expand-thread').disabled = blocked;
  $('expand-thread').textContent = expanding ? 'Expanding…' : 'Expand thread';
  $('mode').disabled = sourceBusy() || expanding || readingFiles; $('recapture').disabled = sourceBusy() || expanding || readingFiles;
  $('model-mode').disabled = pending; $('share-model').disabled = loadingModels || pending;
  $('other-model').hidden = !choosing;
  $('model-message').textContent = loadingModels ? 'Loading your server’s models…' : modelError || 'This choice does not change your saved default.';
  const screenshotMode = $('mode').value === 'screenshot';
  $('screenshot-option').hidden = screenshotMode; $('screenshot-help').hidden = screenshotMode;
  $('include-screenshot').disabled = pending || expanding || readingFiles;
  $('attachment-option').hidden = !isGmail();
  $('include-attachments').disabled = pending || expanding || capturing;
  $('attachment-panel').hidden = !$('include-attachments').checked;
  $('choose-files').disabled = blocked;
  for (const input of $('gmail-attachments').querySelectorAll('input')) input.disabled = blocked || input.dataset.unavailable === 'true';
  for (const button of $('local-files').querySelectorAll('button')) button.disabled = pending;
  $('share-label').textContent = readingFiles ? 'Reading files…' : pending ? 'Sharing…' : 'Share to Open WebUI';
  $('model-label').textContent = modelId() ? `Direct to your server · ${modelId()}` : 'Choose your server and model in Settings.';
  const text = { saving: 'Sending capture and selected files… You can close this popup.', submitting: 'Source saved. Starting generation…',
    generating: 'Shared. Open WebUI is generating in the background.', done: 'Response saved in your Open WebUI chat history.', failed: lastJob?.error || 'Share needs attention.' };
  $('status').hidden = !localError && !lastJob;
  $('status').className = localError || lastJob?.state === 'failed' ? 'error' : '';
  $('status-text').textContent = localError || lastJob?.connectionWarning || text[lastJob?.state] || '';
  $('conversation').hidden = !!localError || !lastJob?.chatId;
  if (lastJob?.chatId) $('conversation').href = `${lastJob.serverUrl}/c/${encodeURIComponent(lastJob.chatId)}`;
  else $('conversation').removeAttribute('href');
  $('dismiss').hidden = !localError && (!lastJob || pending);
}
function error(text) { localError = text; render(); }
function renderJob(job) { lastJob = job; pending = ['saving', 'submitting', 'generating'].includes(job?.state); render(); }
function renderAttachmentList() {
  $('gmail-attachments').replaceChildren();
  for (const file of captured?.attachments || []) {
    const label = document.createElement('label'); label.className = 'attachment-choice';
    const input = document.createElement('input'); input.type = 'checkbox'; input.value = file.key; input.dataset.unavailable = String(!!file.reason); input.disabled = !!file.reason;
    input.setAttribute('aria-label', `Include ${file.name}`);
    input.onchange = () => {
      if (selectedGmailKeys().length + localFiles.length > MAX_ATTACHMENTS) { input.checked = false; error('Choose at most 5 attachments.'); }
    };
    const caption = document.createElement('span'); caption.textContent = file.name;
    const detail = document.createElement('small'); detail.textContent = file.reason || `Message ${file.message}`; caption.append(detail);
    label.append(input, caption); $('gmail-attachments').append(label);
  }
  $('attachment-empty').hidden = !!captured?.attachments?.length;
}
function renderLocalFiles() {
  $('local-files').replaceChildren();
  localFiles.forEach((file, index) => {
    const row = document.createElement('div'); row.className = 'local-file';
    const name = document.createElement('span'); name.textContent = file.name;
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', `Remove ${file.name}`);
    remove.onclick = () => { localFiles.splice(index, 1); renderLocalFiles(); render(); };
    row.append(name, remove); $('local-files').append(row);
  });
}
async function recapture() {
  const version = ++captureVersion;
  captured = null; capturing = true; localError = ''; $('preview').textContent = 'Capturing…'; renderAttachmentList();
  $('image').hidden = true; $('image').removeAttribute('src'); $('warning').hidden = true; render();
  try {
    const result = await message('CAPTURE', { tabId: tab?.id, mode: $('mode').value, includeScreenshot: $('include-screenshot').checked && $('mode').value !== 'screenshot' });
    if (version !== captureVersion) return;
    captured = result.capture; $('page-title').textContent = captured.title;
    $('preview').textContent = captured.markdown || 'Screenshot of the current visible tab. Review the image below.';
    $('preview-label').textContent = captured.image ? captured.markdown ? 'Preview · text + screenshot' : 'Preview · screenshot' : `Preview · ${captured.markdown.length.toLocaleString()} characters`;
    if (captured.image) { $('image').src = captured.image; $('image').hidden = false; }
    if (captured.kind === 'gmail') $('thread-note').textContent = captured.messageCount ? `${captured.messageCount} expanded message${captured.messageCount === 1 ? '' : 's'}` : 'Displayed messages only';
    const note = captured.kind === 'gmail' ? '' : captured.suggestScreenshot ? 'Little text found. Try Screenshot for this page.' : captured.warning || '';
    $('warning').textContent = note; $('warning').title = captured.scope || ''; $('warning').hidden = !note;
    renderAttachmentList();
  } catch (e) { if (version === captureVersion) { $('preview').textContent = ''; error(e.message); } }
  finally { if (version === captureVersion) { capturing = false; render(); } }
}
async function loadModels() {
  if (models || loadingModels) return;
  loadingModels = true; modelError = ''; render();
  try {
    const result = await message('MODELS'); models = result.models;
    $('share-model').replaceChildren(new Option('Choose a model', ''));
    for (const model of models) $('share-model').add(new Option(model.name + (model.vision === true ? ' · vision' : ''), model.id));
    if (models.some(model => model.id === settings.model)) $('share-model').value = settings.model;
    if (!models.length) modelError = 'This server returned no available models.';
  } catch (e) { modelError = e.message; }
  finally { loadingModels = false; render(); }
}
$('toggle-options').onclick = () => {
  const open = $('share-options').hidden; $('share-options').hidden = !open; $('toggle-options').setAttribute('aria-expanded', String(open));
  if (open) $('share-options').scrollIntoView({ block: 'nearest' });
};
$('model-mode').onchange = () => { if ($('model-mode').value === 'other') void loadModels(); render(); };
$('share-model').onchange = () => { localError = ''; render(); };
$('include-screenshot').onchange = recapture;
$('include-attachments').onchange = () => {
  if (!$('include-attachments').checked) { fileReadVersion++; readingFiles = false; localFiles = []; $('file-input').value = ''; renderLocalFiles(); renderAttachmentList(); }
  render();
  if ($('include-attachments').checked) $('attachment-panel').scrollIntoView({ block: 'nearest' });
};
$('choose-files').onclick = () => $('file-input').click();
$('file-input').accept = ATTACHMENT_ACCEPT;
$('file-input').onchange = async () => {
  const version = ++fileReadVersion, chosen = [...$('file-input').files];
  readingFiles = true; localError = ''; render();
  try {
    if (chosen.length + localFiles.length + selectedGmailKeys().length > MAX_ATTACHMENTS) throw new Error('Choose at most 5 attachments.');
    if (chosen.some(file => !attachmentType(file.name))) throw new Error('Choose supported documents or images.');
    if (chosen.reduce((size, file) => size + file.size, validateAttachments(localFiles)) > MAX_ATTACHMENT_BYTES) throw new Error('Attachments exceed the 10 MB total limit.');
    const files = await Promise.all(chosen.map(file => new Promise((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve({ name: file.name, data: reader.result }); reader.onerror = () => reject(new Error('A selected file could not be read.'));
      reader.readAsDataURL(file);
    })));
    validateAttachments([...localFiles, ...files]);
    if (version === fileReadVersion) { localFiles.push(...files); renderLocalFiles(); }
  } catch (e) { if (version === fileReadVersion) error(e.message); }
  finally { if (version === fileReadVersion) { readingFiles = false; $('file-input').value = ''; render(); } }
};
$('mode').onchange = recapture; $('recapture').onclick = recapture;
$('expand-thread').onclick = async () => {
  if (expanding || capturing || pending || readingFiles) return;
  expanding = true; localError = ''; captured = null; $('preview').textContent = 'Expanding the displayed Gmail thread…'; renderAttachmentList(); render();
  try { await message('EXPAND_GMAIL', { tabId: tab.id }); $('mode').value = 'markdown'; await recapture(); }
  catch (e) { $('preview').textContent = ''; error(e.message); }
  finally { expanding = false; render(); }
};
$('dismiss').onclick = async () => {
  if (localError) { localError = ''; render(); return; }
  try { await message('DISMISS'); renderJob(null); } catch (e) { error(e.message); }
};
$('instructions').oninput = () => { for (const button of $('presets').children) button.setAttribute('aria-pressed', 'false'); };
$('share').onclick = async () => {
  if ($('share').disabled) return;
  sending = true; pending = true; localError = ''; render();
  try {
    const keys = $('include-attachments').checked ? selectedGmailKeys() : [];
    const { job } = await message('SHARE', { capture: captured, instructions: $('instructions').value,
      model: $('model-mode').value === 'other' ? modelId() : undefined,
      files: $('include-attachments').checked ? localFiles : [],
      gmailAttachments: keys.length ? { tabId: tab.id, scope: captured.attachmentScope, keys } : undefined });
    captured = null; localFiles = []; $('include-attachments').checked = false; $('include-screenshot').checked = false;
    renderLocalFiles(); renderAttachmentList(); $('preview').textContent = ''; $('image').removeAttribute('src'); $('image').hidden = true;
    $('preview-panel').open = false; renderJob(job);
  } catch (e) { pending = false; error(e.message); }
  finally { sending = false; render(); }
};
async function initialize() {
  settings = await getSettings(); $('instructions').value = settings.defaultPrompt;
  const configured = !!(settings.serverUrl && settings.apiKey && settings.model);
  $('setup').hidden = configured; $('capture-controls').hidden = !configured;
  document.querySelector('.share-dock').hidden = !configured;
  if (!configured) return; // First-run help must not extract the page before connection setup.
  $('model-mode').options[0].textContent = settings.model ? `Default · ${settings.model}` : 'Default model';
  for (const preset of settings.presets) {
    const button = document.createElement('button'); button.textContent = preset.name; button.title = preset.prompt; button.setAttribute('aria-pressed', 'false');
    button.onclick = () => { $('instructions').value = preset.prompt; for (const item of $('presets').children) item.setAttribute('aria-pressed', String(item === button)); };
    $('presets').append(button);
  }
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  $('page-title').textContent = tab?.title || 'Current tab';
  $('page-host').textContent = safeUrl(tab?.url || '') ? new URL(tab.url).hostname : 'Restricted browser page';
  const { job } = await message('STATUS'); renderJob(job);
  if (sourceBusy()) { deferredCapture = true; $('preview').textContent = 'Capture waits until the current share is saved.'; }
  else await recapture();
  setInterval(async () => { try {
    const { job } = await message('STATUS'); renderJob(job);
    // Reopening while files are still being read must not invalidate their DOM snapshot.
    if (deferredCapture && !sourceBusy()) { deferredCapture = false; await recapture(); }
  } catch { /* Worker may be waking up. */ } }, 2000);
}
initialize().catch(e => error(e.message));
