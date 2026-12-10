import test from 'node:test';import assert from 'node:assert/strict';
import {projectLinks} from '../src/publication.js';
test('publication links remain absent until an approved HTTPS repository is configured',()=>{
 assert.equal(projectLinks(''),null);
 assert.deepEqual(projectLinks('https://github.com/example/share-to-openwebui/'),{repository:'https://github.com/example/share-to-openwebui',issues:'https://github.com/example/share-to-openwebui/issues',releases:'https://github.com/example/share-to-openwebui/releases'});
 for(const url of ['http://github.com/example/repo','https://user:secret@github.com/example/repo','https://example.test/repo','https://github.com/example/repo?token=private','https://github.com/example/repo#private'])assert.throws(()=>projectLinks(url));
});
