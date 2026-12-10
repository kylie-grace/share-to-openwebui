import { OpenWebUI, serverUrl, originPattern } from './api/openwebui.js';
import { getSettings, validateSettings } from './shared.js';
const $ = id => document.getElementById(id);
let settings, connected = '', modelList = [];
let requestedOrigin = '';
let connecting = false;
function busy(value) {
  connecting = value;
  for (const id of ['server', 'key', 'connect', 'save', 'revoke']) $(id).disabled = value;
}
$('show-key').onclick = () => {
  const show = $('key').type === 'password'; $('key').type = show ? 'text' : 'password';
  $('show-key').textContent = show ? 'Hide' : 'Show';
  $('show-key').setAttribute('aria-label', show ? 'Hide API key' : 'Show API key');
  $('show-key').setAttribute('aria-pressed', String(show));
};
function status(text, failed = false) { $('status').hidden = false; $('status').className = failed ? 'error' : ''; $('status-text').textContent = text; }
function presetRow(preset = { name: '', prompt: '' }) {
  const row = document.createElement('div'); row.className = 'preset-row';
  const name = document.createElement('input'); name.value = preset.name; name.placeholder = 'Button label'; name.maxLength = 40; name.setAttribute('aria-label', 'Preset name');
  const prompt = document.createElement('textarea'); prompt.value = preset.prompt; prompt.placeholder = 'Instructions'; prompt.maxLength = 8000; prompt.setAttribute('aria-label', 'Preset instructions');
  const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', 'Remove preset'); remove.onclick = () => row.remove();
  row.append(name, prompt, remove); $('presets').append(row);
}
function modelOptions(models, selected) {
  $('model').replaceChildren(new Option('Choose a model', ''));
  for (const model of models) $('model').add(new Option(model.name + (model.vision === true ? ' · vision' : ''), model.id));
  if (selected && models.some(m => m.id === selected)) $('model').value = selected;
}
$('add-preset').onclick = () => { if ($('presets').children.length < 12) presetRow(); };
// Permission request happens directly in the click event, before any asynchronous work.
$('connect').onclick = async () => {
  if (connecting) return;
  try {
    const base = serverUrl($('server').value);
    const key = $('key').value.trim();
    if (!key) throw new Error('Enter a personal API key.');
    requestedOrigin = originPattern(base);
    const permission = chrome.permissions.request({ origins: [requestedOrigin] });
    busy(true); $('connection').textContent = 'Connecting…';
    const granted = await permission;
    if (!granted) throw new Error('Server permission was declined. Nothing was sent.');
    const api = new OpenWebUI({ serverUrl: base, apiKey: key });
    const [version, models] = await Promise.all([api.version(), api.models()]);
    modelList = models; modelOptions(models, $('model').value || settings.model);
    connected = JSON.stringify([base, key]);
    $('connection').textContent = `Open WebUI ${version} · ${models.length} models`;
    status('Connection verified. Choose your default model, then save.');
  } catch (e) {
    if (requestedOrigin && (!settings.serverUrl || requestedOrigin !== originPattern(settings.serverUrl))) {
      await chrome.permissions.remove({ origins: [requestedOrigin] });
    }
    connected = ''; $('connection').textContent = ''; status(e.message, true);
  }
  finally { busy(false); }
};
$('form').onsubmit = async event => {
  event.preventDefault();
  if (connecting) return;
  try {
    const next = validateSettings({ serverUrl: $('server').value, apiKey: $('key').value, model: $('model').value,
      defaultPrompt: $('default-prompt').value, openAfterShare: $('open-after').checked, autoScreenshot: $('auto-screenshot').checked,
      presets: [...$('presets').children].map(row => ({ name: row.querySelector('input').value.trim(), prompt: row.querySelector('textarea').value.trim() })) });
    if (connected !== JSON.stringify([next.serverUrl, next.apiKey])) throw new Error('Connect and refresh models before saving a changed server or key.');
    if (!modelList.some(m => m.id === next.model)) throw new Error('Choose an available model.');
    await chrome.storage.local.set({ settings: next }); settings = next;
    const permissions = await chrome.permissions.getAll();
    const unused = (permissions.origins || []).filter(origin => origin !== originPattern(next.serverUrl));
    if (unused.length) await chrome.permissions.remove({ origins: unused });
    status('Settings saved. Return to a page and click the toolbar button.');
  } catch (e) { status(e.message, true); }
};
$('revoke').onclick = async () => {
  if (connecting) return;
  await chrome.storage.local.remove('settings');
  const permissions = await chrome.permissions.getAll();
  if (permissions.origins?.length) await chrome.permissions.remove({ origins: permissions.origins });
  settings = await getSettings(); $('server').value = ''; $('key').value = ''; connected = ''; modelList = []; modelOptions([], '');
  status('Saved server, key, and site permission removed. Revoke the key in Open WebUI if it is no longer needed.');
};
async function initialize() {
  $('extension-version').textContent = `Share to Open WebUI ${chrome.runtime.getManifest().version}`;
  settings = await getSettings();
  $('server').value = settings.serverUrl; $('key').value = settings.apiKey; $('default-prompt').value = settings.defaultPrompt;
  $('open-after').checked = settings.openAfterShare; $('auto-screenshot').checked = settings.autoScreenshot;
  settings.presets.forEach(presetRow);
  if (settings.model) { modelList = [{ id: settings.model, name: settings.model }]; modelOptions(modelList, settings.model); connected = JSON.stringify([settings.serverUrl, settings.apiKey]); }
}
initialize().catch(() => status('Settings could not be loaded.', true));
