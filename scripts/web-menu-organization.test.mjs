import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MENU} from '../web-menu.js';
const actions=items=>items.flatMap(i=>typeof i==='string'?[]:i.children?actions(i.children):[i.action]);
test('command menus preserve all top-level record commands exactly once without duplicating inline signal actions',()=>{
 const all=MENU.flatMap(([,items])=>actions(items));
 assert.deepEqual(all.slice().sort(),[
 'new-record','duplicate-record','open-project','recover-drafts','switch-workspace','save-project','collect-project','record-editor','undo','redo','paste-driver-from-db','room-library','import-hr-record','export-current-record','export-hr-record','export-akabak','export-response-csv','export-response-zip','shortcuts','about'
 ].sort());
 assert.deepEqual(MENU.map(([name])=>name),['File','Libraries','Edit','Help']);
});

test('Help offers the same keyboard shortcut action used by Settings',()=>{
 const entries=MENU.find(([name])=>name==='Help')[1];
 assert.equal(entries.find(item=>item.action==='shortcuts')?.label,'Keyboard shortcuts');
});

test("command labels are consistent and omit ellipses",()=>{
 const check=items=>{for(const item of items){if(typeof item==="string")continue;assert.doesNotMatch(item.label,/…|\.\.\./);if(item.children)check(item.children);}};
 for(const [,items] of MENU)check(items);
});

test('File separates record lifecycle, saving and transfer; import is a direct action',()=>{
 const file=MENU.find(([name])=>name==='File')[1];
 assert.deepEqual(file.map(item=>typeof item==='string'?item:item.action||item.label),[
  'new-record','open-project','duplicate-record','recover-drafts','switch-workspace','separator',
  'save-project','collect-project','separator','import-hr-record','Export'
 ]);
 assert.equal(file.at(-1).when,'hasRecord');
 assert.equal(file.at(-1).children[0].label,'Export current record');
 assert.equal(file.at(-1).children.find(x=>x.action==='export-hr-record').label,'Stock Hornresp record');
 assert.deepEqual(actions(file.at(-1).children),[
  'export-current-record','export-hr-record','export-akabak','export-response-csv','export-response-zip'
 ]);
});

test('Edit contains only active-record history',()=>{
 const edit=MENU.find(([name])=>name==='Edit')[1];
 assert.deepEqual(edit.map(item=>typeof item==='string'?item:item.action),[
  'undo','redo'
 ]);
 assert.equal(edit[0].when,'canUndo');
 assert.equal(edit[1].when,'canRedo');
});

test('Libraries groups the three libraries, with no standalone Driver menu',()=>{
 const libraries=MENU.find(([name])=>name==='Libraries')[1];
 assert.deepEqual(actions(libraries),['record-editor','paste-driver-from-db','room-library']);
 assert.equal(MENU.some(([name])=>name==='Driver'),false);
});
test('clipboard exchange lives inside Driver library and import does not apply to an active record',async()=>{
 const {readFile}=await import('node:fs/promises');
 const text=await readFile(new URL('../desktop-file-actions.js',import.meta.url),'utf8');
 assert.match(text,/s.button\("Copy selected"[\s\S]*?writeClipboard\(JSON.stringify\(checkedClipboard\(entry.driver\)/);
 assert.match(text,/s.button\("Import from clipboard"[\s\S]*?parseDriverClipboard\(await readClipboard\(\)\)[\s\S]*?openMetadataChild\(driver/);
 assert.match(text,/s.button\("Use selected",paste\)/);
});
