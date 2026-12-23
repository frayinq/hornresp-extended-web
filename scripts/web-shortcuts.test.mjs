import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SHORTCUTS, SHORTCUT_STORAGE, readShortcutBindings, shortcutBinding} from '../web-shortcuts.js';

const keys = (key, rest={})=>shortcutBinding({key,...rest});
test('only browser-safe choices and existing app history combinations can be recorded',()=>{
  assert.equal(keys('y',{ctrlKey:true}),'Ctrl+Y');
  assert.equal(keys('Z',{ctrlKey:true,shiftKey:true}),'Ctrl+Shift+Z');
  assert.equal(keys('u'),'U');
  assert.equal(keys('G',{shiftKey:true}),'Shift+G');
  assert.equal(keys('4'),'4');
  for(const e of [{key:'l',ctrlKey:true},{key:'F1'},{key:'u',altKey:true},{key:'u',metaKey:true},{key:'u',repeat:true},{key:'u',isComposing:true},{key:'Escape'}])assert.equal(shortcutBinding(e),null);
});
test('shortcuts use a scoped storage key; corrupt or conflicting preferences are safe',()=>{
  assert.match(SHORTCUT_STORAGE,/^hornresp\.preview\.shortcuts\.v1$/);
  for(const invalid of ['not json','null','{"version":2}','{"version":1,"bindings":{"undo":"Ctrl+Y"}}']){
    assert.deepEqual(readShortcutBindings(invalid),DEFAULT_SHORTCUTS);
  }
  assert.deepEqual(readShortcutBindings('{"version":1,"bindings":{"undo":"U","redo":"Shift+R","other":"Q"}}'),{undo:'U',redo:'Shift+R'});
  assert.deepEqual(readShortcutBindings('{"version":1,"bindings":{"undo":"Ctrl+L","redo":"R"}}'),{undo:'Ctrl+Z',redo:'R'});
});
