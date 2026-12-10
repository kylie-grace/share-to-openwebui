export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const types = {
  pdf:'application/pdf', txt:'text/plain', md:'text/markdown', csv:'text/csv', json:'application/json',
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', gif:'image/gif'
};
export const ATTACHMENT_ACCEPT = Object.keys(types).map(extension => `.${extension}`).join(',');
export function attachmentType(name) { return types[String(name).split('.').pop().toLowerCase()] || ''; }
export function attachmentBytes(file) {
  if (!file || typeof file.name !== 'string' || !file.name.trim() || file.name.length > 240 || /[\x00-\x1f\\/]/.test(file.name)) throw new Error('An attachment has an invalid filename.');
  const type = attachmentType(file.name);
  if (!type) throw new Error('Use PDF, Office documents, text/Markdown/CSV/JSON, or PNG/JPEG/WebP/GIF images.');
  if (typeof file.data !== 'string' || !/^data:[^;,]*;base64,[A-Za-z0-9+/]*={0,2}$/.test(file.data)) throw new Error('Attachment data could not be read. Choose the file again.');
  const encoded = file.data.slice(file.data.indexOf(',') + 1);
  if (encoded.length > Math.ceil(MAX_ATTACHMENT_BYTES / 3) * 4) throw new Error('Attachments exceed the 10 MB total limit.');
  let bytes;
  try { bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0)); } catch { throw new Error('Attachment data could not be decoded.'); }
  if (!bytes.length || bytes.length > MAX_ATTACHMENT_BYTES) throw new Error('Choose nonempty attachments totaling no more than 10 MB.');
  return { bytes, type };
}
export function validateAttachments(files = []) {
  if (!Array.isArray(files) || files.length > MAX_ATTACHMENTS) throw new Error('Choose at most 5 attachments.');
  let total = 0;
  for (const file of files) total += attachmentBytes(file).bytes.length;
  if (total > MAX_ATTACHMENT_BYTES) throw new Error('Attachments exceed the 10 MB total limit.');
  return total;
}
