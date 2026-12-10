import test from 'node:test';
import assert from 'node:assert/strict';
import { attachmentBytes, attachmentType, validateAttachments, MAX_ATTACHMENT_BYTES } from '../src/attachments.js';
const file={name:'synthetic-note.txt',data:'data:text/plain;base64,'+Buffer.from('Synthetic fixture only').toString('base64')};
test('attachment validation supports bounded documents/images and rejects unsafe or unsupported names/data',()=>{
 assert.equal(attachmentType('Notes.PDF'),'application/pdf');assert.equal(attachmentType('photo.jpeg'),'image/jpeg');
 assert.equal(attachmentBytes(file).bytes.length,22);assert.equal(validateAttachments([file]),22);
 for(const name of ['../note.txt','bad/name.txt','bad\\name.txt','bad\u0000name.txt','script.exe','active.svg','page.html'])assert.throws(()=>attachmentBytes({...file,name}));
 for(const data of ['','data:text/plain,not-base64','data:text/plain;base64,','data:text/plain;base64,%%%%'])assert.throws(()=>attachmentBytes({...file,data}));
 assert.throws(()=>validateAttachments(Array(6).fill(file)),/at most 5/);
 assert.throws(()=>attachmentBytes({...file,data:'data:text/plain;base64,'+'A'.repeat(Math.ceil(MAX_ATTACHMENT_BYTES/3)*4+4)}),/10 MB/);
});
