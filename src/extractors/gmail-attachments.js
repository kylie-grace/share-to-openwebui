import { threadRoot, visibleBodies } from './gmail.js';
import { displayed } from './dom.js';
import { attachmentType, MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES } from '../attachments.js';

let snapshot;
function downloadInfo(card) {
  const value = card.getAttribute('download_url') || '';
  const separator = value.indexOf(':https://');
  let name = card.querySelector('.aV3')?.textContent?.trim() || '';
  let link = separator >= 0 ? value.slice(separator + 1) : card.querySelector('a[href]')?.href;
  if (!name && separator >= 0) name = value.slice(value.indexOf(':') + 1, separator);
  if (!name) return null;
  let url;
  try { url = new URL(link); } catch { return { name, reason: 'Choose a downloaded copy of this file.' }; }
  const accountPath = location.pathname.match(/^\/mail\/u\/[^/]+\//)?.[0];
  if (!accountPath || url.protocol !== 'https:' || url.hostname !== 'mail.google.com' || url.port || url.username || url.password || url.pathname !== accountPath || url.searchParams.get('view') !== 'att' || !url.searchParams.get('attid')) {
    return { name, reason: 'Drive links and previews need a downloaded copy.' };
  }
  url.searchParams.set('disp', 'safe'); url.hash = '';
  if (!attachmentType(name)) return { name, reason: 'This file format is not supported.' };
  return { name, url: url.href, type: attachmentType(name) };
}

export function gmailAttachments() {
  snapshot = null;
  if (location.hostname !== 'mail.google.com') return {};
  const root = threadRoot(), messages = visibleBodies(root).map(body => body.closest('.adn,[data-message-id]'));
  const cards = [];
  for (const [messageIndex, message] of messages.entries()) {
    for (const card of message.querySelectorAll('.aZo[download_url],.aQH .aZo')) {
      if (!displayed(card) || card.closest('.a3s,[contenteditable="true"],[role="dialog"]') || card.closest('.adn,[data-message-id]') !== message) continue;
      const info = downloadInfo(card); if (!info) continue;
      cards.push({ ...info, key: crypto.randomUUID(), element: card, message: messageIndex + 1 });
    }
  }
  const scope = crypto.randomUUID();
  snapshot = { scope, href: location.href, root, cards };
  return { attachmentScope: scope, attachments: cards.map(({ key, name, type, reason, message }) => ({ key, name, type, reason, message })) };
}

export async function readGmailAttachments(scope, keys, maxBytes = MAX_ATTACHMENT_BYTES) {
  if (!snapshot || snapshot.scope !== scope || snapshot.href !== location.href || !snapshot.root.isConnected) throw new Error('The Gmail attachment list changed. Refresh capture and choose the files again.');
  if (!Array.isArray(keys) || !keys.length || keys.length > MAX_ATTACHMENTS || new Set(keys).size !== keys.length || !Number.isInteger(maxBytes) || maxBytes <= 0 || maxBytes > MAX_ATTACHMENT_BYTES) throw new Error('Choose at most 5 attachments totaling no more than 10 MB.');
  const current = snapshot, files = [], deadline = Date.now() + 25000;
  let total = 0;
  const unchanged = () => current === snapshot && current.href === location.href && current.root.isConnected;
  for (const key of keys) {
    const card = current.cards.find(card => card.key === key);
    if (!unchanged() || !card?.url || !card.element.isConnected || !displayed(card.element) || downloadInfo(card.element)?.url !== card.url) throw new Error('An attachment is no longer available. Refresh capture and choose it again.');
    let response;
    try { response = await fetch(card.url, { credentials: 'include', redirect: 'follow', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(Math.max(1, deadline - Date.now())) }); }
    catch { throw new Error('Gmail blocked or timed out reading an attachment. Download that file in Gmail and choose its downloaded copy below.'); }
    const final = new URL(response.url);
    const allowed = final.protocol === 'https:' && !final.username && !final.password && !final.port &&
      (final.hostname === 'mail.google.com' || final.hostname === 'mail-attachment.googleusercontent.com' && final.pathname.startsWith('/attachment/'));
    if (!response.ok || !allowed || (response.headers.get('content-type') || '').toLowerCase().includes('text/html')) { await response.body?.cancel(); throw new Error('Gmail did not return the attachment file. Choose a downloaded copy instead.'); }
    if (Number(response.headers.get('content-length')) > maxBytes - total) { await response.body?.cancel(); throw new Error('Attachments exceed the 10 MB total limit.'); }
    const reader = response.body?.getReader(); if (!reader) throw new Error('Gmail returned an empty attachment.');
    const chunks = []; let length = 0;
    try {
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        length += value.length;
        if (total + length > maxBytes) { await reader.cancel(); throw new Error('Attachments exceed the 10 MB total limit.'); }
        chunks.push(value);
      }
    } catch (error) { throw new Error(error.message.includes('10 MB') ? error.message : 'The attachment download was interrupted. Choose a downloaded copy instead.'); }
    if (!length || !unchanged()) throw new Error('The Gmail thread changed or returned an empty file. Refresh capture before sharing.');
    const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('The attachment could not be read.')); reader.readAsDataURL(new Blob(chunks, { type: card.type })); });
    total += length; files.push({ name: card.name, data });
  }
  return files;
}
