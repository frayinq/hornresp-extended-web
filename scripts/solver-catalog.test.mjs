import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {bundleSha256,catalog} from '../solver-catalog.js';

test('early UI catalog is tied to the current solver bytes and contains expected templates',async()=>{
 const zip=await readFile(new URL('../solver.zip',import.meta.url));
 assert.equal(createHash('sha256').update(zip).digest('hex'),bundleSha256,
   'After updating solver.zip, run python scripts/generate-solver-catalog.py');
 assert.equal(catalog.schemaVersion,1);
 assert.equal(catalog.defaultId,'th');
 assert.ok(catalog.templates.some(t=>t.id==='th'));
 assert.ok(catalog.templates.some(t=>t.id==='bp6s'));
 assert.equal(new Set(catalog.templates.map(t=>t.id)).size,catalog.templates.length);
});
