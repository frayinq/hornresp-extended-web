import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MENU} from '../web-menu.js';
const actions=items=>items.flatMap(i=>typeof i==='string'?[]:i.children?actions(i.children):[i.action]);
test('menu reorganization preserves every existing command exactly once',()=>{
 const all=MENU.flatMap(([,items])=>actions(items));
 assert.deepEqual(all.slice().sort(),[
 'new-record','open-project','collect-project','record-editor','undo','redo','copy-driver','paste-driver','copy-driver-to-db','paste-driver-from-db','find-record','sort-records','import-hr-record','import-hr-driver','import-room-gain','export-hr-record','export-hr-driver','export-akabak','set-theme','theme','graph-axes','signal','xmax-drive','about','shortcuts'
 ].sort());
 assert.deepEqual(MENU.map(([name])=>name),['File','Edit','Driver','View','Signal','Help']);
});
