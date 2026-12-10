import { createMarkdownContent } from 'defuddle/full';
import { cleanClone, displayed } from './dom.js';

function contact(element) {
  const email = element?.getAttribute('email') || element?.getAttribute('data-hovercard-id');
  const name = element?.getAttribute('name') || element?.textContent?.trim();
  return email ? (name && name !== email ? `${name} <${email}>` : email) : name || '';
}

function subjectHeading(root) {
  return [...root.querySelectorAll('h2.hP, h2[data-thread-perm-id]')].find(heading =>
    !heading.closest('.adn,[data-message-id],.a3s,[contenteditable="true"],[role="dialog"]'));
}
export function threadRoot() {
  const roots = [...document.querySelectorAll('[role="main"]')].filter(displayed);
  const root = roots.find(e => !e.closest('.a3s,[contenteditable="true"],[role="dialog"]') && subjectHeading(e));
  if (!root) throw new Error('Open a Gmail thread first. Inbox lists are not captured.');
  return root;
}

export function visibleBodies(root) {
  const seen = new Set();
  return [...root.querySelectorAll('.a3s')].filter(body => {
    const message = body.closest('.adn, [data-message-id]');
    if (!message || seen.has(message) || !displayed(body) || body.closest('[contenteditable="true"]')) return false;
    seen.add(message); return true;
  });
}

function threadControl(root, action) {
  return [...root.querySelectorAll('button,[role="button"]')].find(button => {
    // Never click controls embedded in a message, quote, draft or compose window.
    if (button.closest('.adn,[data-message-id],.a3s,[contenteditable="true"],[role="dialog"]') || !displayed(button) || button.disabled || button.getAttribute('aria-disabled') === 'true') return false;
    // Prefer the accessible name over a tooltip that might lag behind a toggle.
    const name = button.getAttribute('aria-label') || button.getAttribute('data-tooltip') || button.getAttribute('title') || '';
    return new RegExp(`^${action} all(?: messages)?(?:\\s*\\([^)]*\\))?$`, 'i').test(name.trim().replace(/\s+/g, ' '));
  });
}

export async function expandGmailThread() {
  if (location.hostname !== 'mail.google.com') throw new Error('Expand thread is available only in Gmail.');
  const root = threadRoot(), heading = subjectHeading(root);
  const href = location.href, subject = heading.textContent;
  const button = threadControl(root, 'Expand');
  const alreadyExpanded = !button && !!threadControl(root, 'Collapse');
  if (!button && !alreadyExpanded) {
    throw new Error('Gmail’s Expand all control was not found. Expand messages in Gmail, then refresh capture. The ; shortcut also works when Gmail keyboard shortcuts are enabled.');
  }
  let lastChange = Date.now();
  const observer = new MutationObserver(() => { lastChange = Date.now(); });
  observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
  const started = Date.now(), initialCount = visibleBodies(root).length;
  try {
    // Invoke Gmail's own display control once; never synthesize keystrokes into a draft.
    button?.click();
    while (Date.now() - started < 12000) {
      await new Promise(resolve => setTimeout(resolve, 150));
      if (!root.isConnected || location.href !== href || !heading.isConnected || heading.textContent !== subject) throw new Error('The Gmail thread changed during expansion. Reopen the share popup on the intended thread.');
      const count = visibleBodies(root).length;
      const containers = [...root.querySelectorAll('.adn,[data-message-id]')].filter(element =>
        displayed(element) && !element.parentElement?.closest('.adn,[data-message-id],.a3s,[contenteditable="true"]'));
      const allKnownVisible = count > 0 && count >= containers.length;
      const acknowledged = alreadyExpanded || !!threadControl(root, 'Collapse') || count > initialCount;
      if (acknowledged && allKnownVisible && Date.now() - started >= 750 && Date.now() - lastChange >= 600 && !root.querySelector('[aria-busy="true"]')) return { messageCount: count, alreadyExpanded };
    }
    throw new Error('Gmail did not finish expanding every loaded message. Check the thread, then refresh capture before sharing.');
  } finally { observer.disconnect(); }
}

export function gmailThread() {
  const root = threadRoot();
  const subject = subjectHeading(root)?.textContent?.trim() || 'Email thread';
  const bodies = visibleBodies(root);
  const sections = [], seen = new Set();
  for (const body of bodies) {
    const message = body.closest('.adn, [data-message-id]');
    if (!message || seen.has(message) || body.closest('[contenteditable="true"]')) continue;
    seen.add(message);
    const sender = contact(message.querySelector('.gD[email], [email].gD, .gD'));
    const recipients = [...message.querySelectorAll('.g2[email], .hb [email]')].map(contact).filter(Boolean);
    const timestamp = message.querySelector('.g3[title], .g3, time');
    const date = timestamp?.getAttribute('title') || timestamp?.getAttribute('datetime') || timestamp?.textContent?.trim();
    const clone = cleanClone(body);
    const markdown = createMarkdownContent(clone.innerHTML, location.href).trim();
    if (!markdown) continue;
    sections.push(`## Message ${sections.length + 1}\n\n` + [sender && `From: ${sender}`, recipients.length && `To/Cc (displayed): ${[...new Set(recipients)].join(', ')}`,
      date && `Date: ${date}`].filter(Boolean).join('\n') + `\n\n${markdown}`);
  }
  const messageCount = sections.length;
  // Only inline drafts within this active thread. Floating unrelated compose windows are excluded.
  for (const draft of [...root.querySelectorAll('[contenteditable="true"][role="textbox"]')].filter(displayed)) {
    if (draft.closest('[role="dialog"]')) continue;
    const clone = cleanClone(draft);
    const markdown = createMarkdownContent(clone.innerHTML, location.href).trim();
    if (markdown) sections.push(`## Unsent reply draft\n\n${markdown}`);
  }
  if (!sections.length) throw new Error('No expanded message bodies were found. Expand the thread, select text, or use Screenshot.');
  return { title: subject, markdown: `# ${subject}\n\n${sections.join('\n\n---\n\n')}`, kind: 'gmail', messageCount,
    scope: 'Displayed email thread: expanded messages, visible quotes, and inline unsent reply draft',
    warning: 'Collapsed messages, hidden quotes, attachments, and undisplayed recipient details are excluded. Use Expand thread to request expansion; nothing is sent until Share.' };
}
