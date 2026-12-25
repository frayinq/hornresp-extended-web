import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MENU} from '../web-menu.js';
const actions=items=>items.flatMap(i=>typeof i==='string'?[]:i.children?actions(i.children):[i.action]);
test('command menus preserve all record and signal commands exactly once',()=>{
 const all=MENU.flatMap(([,items])=>actions(items));
 assert.deepEqual(all.slice().sort(),[
 'new-record','duplicate-record','open-project','recover-drafts','save-project','collect-project','record-editor','undo','redo','copy-driver','paste-driver','copy-driver-to-db','paste-driver-from-db','find-record','sort-records','import-hr-record','import-hr-driver','import-room-gain','import-rew-room-gain','export-hr-record','export-hr-driver','export-akabak','export-response-csv','export-response-zip','signal','xmax-drive','shortcuts','about'
 ].sort());
 assert.deepEqual(MENU.map(([name])=>name),['File','Edit','Driver','Signal','Help']);
});

test('Help offers the same keyboard shortcut action used by Settings',()=>{
 const entries=MENU.find(([name])=>name==='Help')[1];
 assert.equal(entries.find(item=>item.action==='shortcuts')?.label,'Keyboard shortcuts');
});

test("command labels are consistent and omit ellipses",()=>{
 const check=items=>{for(const item of items){if(typeof item==="string")continue;assert.doesNotMatch(item.label,/…|\.\.\./);if(item.children)check(item.children);}};
 for(const [,items] of MENU)check(items);
});
