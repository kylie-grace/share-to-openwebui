import { safeUrl } from '../shared.js';

export function displayed(element) {
  if (!element || element.closest('[hidden],[aria-hidden="true"]')) return false;
  const style = getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0;
}

export function cleanClone(element, { controls = true } = {}) {
  const clone = element.cloneNode(true);
  const originals = [element, ...element.querySelectorAll('*')];
  const copies = [clone, ...clone.querySelectorAll('*')];
  originals.forEach((original, i) => {
    if (i && !displayed(original)) copies[i]?.remove();
  });
  clone.querySelectorAll('script,style,noscript,template,iframe,object,embed,svg,canvas,input,textarea,select' +
    (controls ? ',button,[role="button"],nav,aside,[role="navigation"],[role="toolbar"],[role="dialog"],[aria-modal="true"],.cookie-banner,.advertisement,[data-ad]' : '')).forEach(e => e.remove());
  for (const element of [clone, ...clone.querySelectorAll('*')]) {
    for (const attr of [...element.attributes]) {
      if (/^on/i.test(attr.name) || ['srcdoc', 'action', 'formaction'].includes(attr.name)) element.removeAttribute(attr.name);
    }
    for (const name of ['href', 'src', 'poster']) {
      const value = element.getAttribute(name);
      if (value) {
        let cleaned = '';
        try { cleaned = safeUrl(new URL(value, location.href).href); } catch { /* Invalid page URL attribute. */ }
        if (cleaned) element.setAttribute(name, cleaned); else element.removeAttribute(name);
      }
    }
    element.removeAttribute('srcset');
  }
  return clone;
}

export function selectedText() {
  const active = document.activeElement;
  if (active && ['TEXTAREA', 'INPUT'].includes(active.tagName)) {
    if (active.tagName === 'INPUT' && !['text', 'search', 'email', 'url', 'tel'].includes(active.type)) return '';
    return active.value.slice(active.selectionStart || 0, active.selectionEnd || 0).trim();
  }
  return window.getSelection()?.toString().trim() || '';
}
