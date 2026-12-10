import Defuddle from 'defuddle/full';
import { cleanClone, selectedText } from './dom.js';
import { gmailThread, expandGmailThread } from './gmail.js';
import { gmailAttachments, readGmailAttachments } from './gmail-attachments.js';
import { safeUrl } from '../shared.js';

function generic() {
  const clone = cleanClone(document.documentElement);
  const doc = document.implementation.createHTMLDocument(document.title);
  doc.documentElement.replaceWith(clone);
  // Never use parseAsync(): the extension has no network extraction fallback.
  const result = new Defuddle(doc, { url: safeUrl(location.href), markdown: true, useAsync: false, debug: false }).parse();
  if (result.content?.trim()) return { title: result.title || document.title, markdown: result.content.trim(),
    kind: 'markdown', scope: 'Main document content, including content outside the current viewport' };
  const root = document.querySelector('main,article,[role="main"]') || document.body;
  const text = cleanClone(root).textContent?.trim();
  if (!text) throw new Error('No usable text found. Try Selection or Screenshot.');
  return { title: document.title, markdown: text, kind: 'text', scope: 'Displayed DOM text; may extend beyond the viewport',
    warning: 'Structured extraction was unavailable. Review the text fallback before sharing.' };
}

export function capture(mode) {
  const url = safeUrl(location.href);
  const selection = selectedText();
  let result;
  if (mode === 'selection' || (mode === 'auto' && selection.length > 0)) {
    if (!selection) throw new Error('Select some text in the page first.');
    result = { title: document.title, markdown: selection, kind: 'selection', scope: 'Selected text only' };
  } else if (location.hostname === 'mail.google.com') {
    // Never fall back to a whole inbox if the app extractor cannot identify a thread.
    result = gmailThread();
  } else result = generic();
  if (location.hostname === 'mail.google.com') {
    try { Object.assign(result, gmailAttachments()); } catch { /* Selection can be used outside a thread. */ }
  }
  if (result.markdown.length > 180000) throw new Error('Capture exceeds 180,000 characters. Select a smaller portion of the page.');
  if (result.markdown.trim().length < 60 && mode === 'auto') result.suggestScreenshot = true;
  return { ...result, title: result.title?.slice(0, 300) || 'Shared page', url };
}

// The injected bundle has no listener and performs no capture until explicitly called.
globalThis.shareToOpenWebUICapture = capture;
globalThis.shareToOpenWebUIExpandGmailThread = expandGmailThread;
globalThis.shareToOpenWebUIReadGmailAttachments = readGmailAttachments;
