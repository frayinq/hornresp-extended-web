import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
test('all runtime module imports inherit the active build revision',async()=>{
  const root=new URL('../',import.meta.url);
  for(const file of (await readdir(root)).filter(name=>name.endsWith('.js'))){
    const source=await readFile(new URL(file,root),'utf8');
    assert.doesNotMatch(source,/^\s*import\s+[^;]*from\s+["']\.\//m,file);
    assert.doesNotMatch(source,/\.js\?v=[0-9a-f]{16}/,file);
  }
});
